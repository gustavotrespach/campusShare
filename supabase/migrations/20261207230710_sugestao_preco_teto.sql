-- T26 (parte backend) — Distância real, custo estimado e teto (RN09, RN10; ADR-007 e ADR-010).
-- • calcular_custo_estimado: RN09, (distância ÷ consumo) × preço do litro mais recente.
-- • publicar_carona: nova versão (a de 20261016182850 não é editada) que recebe o motorista (do JWT
--   validado na Edge Function publicar-carona) e a distância da rota (OpenRouteService), grava
--   distancia_km e custo_estimado e recusa custo_total acima do custo estimado
--   (PRECO_ACIMA_DO_TETO). Sem distância ou sem consumo, publica sem teto (fallback, RN12).
--   EXECUTE só para service_role: o app passa a publicar pela Edge Function.
-- A tabela carona não muda: as colunas e a constraint carona_custo_total_teto já existem.

-- ============================================================
-- calcular_custo_estimado (RN09)
-- ============================================================

-- Nulo quando não há distância, o veículo não tem consumo_kml (ou não existe) ou não há preço do
-- litro: sem custo estimado não há teto. Um valor que arredonda para 0,00 (rota de metros) também
-- vira nulo, porque a coluna exige custo_estimado > 0.
create function public.calcular_custo_estimado(p_id_veiculo uuid, p_distancia_km numeric)
returns numeric
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_consumo_kml numeric;
  v_preco_litro numeric;
  v_custo numeric;
begin
  if p_distancia_km is null or p_distancia_km <= 0 then
    return null;
  end if;

  select v.consumo_kml into v_consumo_kml
  from public.veiculo v
  where v.id_veiculo = p_id_veiculo;

  if v_consumo_kml is null then
    return null;
  end if;

  -- O preço do litro mais recente, na mesma ordem da reservar_vaga
  select pc.preco_litro into v_preco_litro
  from public.parametro_custo pc
  order by pc.atualizado_em desc, pc.id_parametro desc
  limit 1;

  if v_preco_litro is null then
    return null;
  end if;

  v_custo := round((p_distancia_km / v_consumo_kml) * v_preco_litro, 2);
  return nullif(v_custo, 0);
end;
$$;

revoke execute on function public.calcular_custo_estimado(uuid, numeric)
  from public, anon, authenticated;
grant execute on function public.calcular_custo_estimado(uuid, numeric) to service_role;

-- ============================================================
-- publicar_carona (nova versão: motorista e distância; teto)
-- ============================================================

drop function public.publicar_carona(
  uuid, text, numeric, numeric, text, numeric, numeric, timestamptz, int, numeric, int, boolean
);

create function public.publicar_carona(
  p_id_motorista uuid,
  p_id_veiculo uuid,
  p_origem text,
  p_origem_lat numeric,
  p_origem_lng numeric,
  p_destino text,
  p_destino_lat numeric,
  p_destino_lng numeric,
  p_data_hora_partida timestamptz,
  p_vagas_ofertadas int,
  p_custo_total numeric,
  p_tolerancia_min int,
  p_somente_mulheres boolean default false,
  p_distancia_km numeric default null
)
returns uuid
language plpgsql
-- SECURITY DEFINER e EXECUTE só para service_role: quem chama é a Edge Function publicar-carona,
-- que valida o JWT e passa o motorista (como o passageiro na reservar_vaga). Por ignorar a RLS, a
-- função filtra o veículo pelo dono explicitamente.
security definer
set search_path = ''
as $$
declare
  v_id_motorista uuid := p_id_motorista;
  v_qtd_lugares smallint;
  v_origem text := trim(p_origem);
  v_destino text := trim(p_destino);
  v_id_carona uuid;
  v_distancia_km numeric;
  v_custo_estimado numeric;
begin
  if v_id_motorista is null then
    raise exception 'NAO_AUTENTICADO'
      using errcode = 'PT401', hint = 'Sua sessão expirou. Entre novamente.';
  end if;

  -- RN04
  if not exists (select 1 from public.veiculo v where v.id_motorista = v_id_motorista) then
    raise exception 'SEM_VEICULO'
      using errcode = 'PT422', hint = 'Cadastre um veículo antes de oferecer uma carona.';
  end if;

  -- Veículo inexistente e veículo de outro motorista têm a mesma resposta: não revela veículos alheios
  select v.qtd_lugares
  into v_qtd_lugares
  from public.veiculo v
  where v.id_veiculo = p_id_veiculo
    and v.id_motorista = v_id_motorista;

  if v_qtd_lugares is null then
    raise exception 'VEICULO_NAO_ENCONTRADO'
      using errcode = 'PT404', hint = 'Veículo não encontrado. Escolha um dos seus veículos.';
  end if;

  -- RN05: o motorista ocupa um dos lugares
  if p_vagas_ofertadas is null or p_vagas_ofertadas < 1 then
    raise exception 'DADOS_INVALIDOS'
      using errcode = 'PT400', hint = 'Ofereça pelo menos 1 vaga.';
  end if;
  if p_vagas_ofertadas > v_qtd_lugares - 1 then
    raise exception 'VAGAS_ACIMA_DO_LIMITE'
      using errcode = 'PT422',
        hint = format(
          'Este veículo comporta no máximo %s vagas para passageiros.', v_qtd_lugares - 1
        );
  end if;

  -- RN06
  if p_data_hora_partida is null then
    raise exception 'DADOS_INVALIDOS'
      using errcode = 'PT400', hint = 'Informe a data e a hora de partida.';
  end if;
  if p_data_hora_partida <= now() then
    raise exception 'PARTIDA_NO_PASSADO'
      using errcode = 'PT400', hint = 'Escolha uma data e hora de partida no futuro.';
  end if;

  -- Faixas das colunas de carona (schema_inicial), com frase para cada campo
  if v_origem is null or v_origem = '' or length(v_origem) > 200 then
    raise exception 'DADOS_INVALIDOS'
      using errcode = 'PT400', hint = 'Informe a origem, com até 200 caracteres.';
  end if;
  if v_destino is null or v_destino = '' or length(v_destino) > 200 then
    raise exception 'DADOS_INVALIDOS'
      using errcode = 'PT400', hint = 'Informe o destino, com até 200 caracteres.';
  end if;
  if p_origem_lat is null or p_origem_lng is null
    or p_origem_lat not between -90 and 90 or p_origem_lng not between -180 and 180 then
    raise exception 'DADOS_INVALIDOS'
      using errcode = 'PT400', hint = 'A localização da origem é inválida. Escolha o local de novo.';
  end if;
  if p_destino_lat is null or p_destino_lng is null
    or p_destino_lat not between -90 and 90 or p_destino_lng not between -180 and 180 then
    raise exception 'DADOS_INVALIDOS'
      using errcode = 'PT400', hint = 'A localização do destino é inválida. Escolha o local de novo.';
  end if;
  -- custo_total é decimal(10,2): mais de 2 casas seria arredondado sem aviso, e acima do limite
  -- da coluna daria erro técnico. O teto (RN10) vem depois, com o custo estimado.
  if p_custo_total is null or p_custo_total <= 0 or p_custo_total >= 100000000
    or p_custo_total <> round(p_custo_total, 2) then
    raise exception 'DADOS_INVALIDOS'
      using errcode = 'PT400', hint = 'Informe um valor maior que zero, com até 2 casas decimais.';
  end if;
  -- US07
  if p_tolerancia_min is null or p_tolerancia_min not between 0 and 30 then
    raise exception 'DADOS_INVALIDOS'
      using errcode = 'PT400', hint = 'A tolerância deve ser de 0 a 30 minutos.';
  end if;

  -- Distância da rota (OpenRouteService, calculada pela Edge Function; ADR-010). Nula quando a
  -- rota não está disponível: a carona sai sem custo estimado e sem teto (fallback, RN12).
  -- distancia_km é decimal(6,2) e o ORS não traça rota de carro acima de 6.000 km.
  if p_distancia_km is not null then
    v_distancia_km := round(p_distancia_km, 2);
    if v_distancia_km <= 0 or v_distancia_km > 6000 then
      raise exception 'DADOS_INVALIDOS'
        using errcode = 'PT400', hint = 'A distância da viagem é inválida.';
    end if;
  end if;

  -- RN09 e RN10: sem distância ou sem consumo do veículo, custo_estimado fica nulo (sem teto)
  v_custo_estimado := public.calcular_custo_estimado(p_id_veiculo, v_distancia_km);
  if v_custo_estimado is not null and p_custo_total > v_custo_estimado then
    raise exception 'PRECO_ACIMA_DO_TETO'
      using errcode = 'PT422',
        hint = 'O valor máximo para esta viagem é R$ '
          || replace(to_char(v_custo_estimado, 'FM999999990.00'), '.', ',') || '.';
  end if;

  -- RN11: vagas_ofertadas fica fixa (base do rateio); vagas_disponiveis diminui a cada reserva.
  insert into public.carona (
    id_motorista, id_veiculo, origem, origem_lat, origem_lng, destino, destino_lat, destino_lng,
    data_hora_partida, vagas_ofertadas, vagas_disponiveis, custo_total, tolerancia_min,
    somente_mulheres, status, distancia_km, custo_estimado
  )
  values (
    v_id_motorista, p_id_veiculo, v_origem, p_origem_lat, p_origem_lng, v_destino,
    p_destino_lat, p_destino_lng, p_data_hora_partida, p_vagas_ofertadas, p_vagas_ofertadas,
    p_custo_total, p_tolerancia_min,
    -- null explícito vale como "não": a SPEC não restringe quem publica (RN18 é na reserva)
    coalesce(p_somente_mulheres, false), 'ABERTA', v_distancia_km, v_custo_estimado
  )
  returning id_carona into v_id_carona;

  return v_id_carona;
end;
$$;

revoke execute on function public.publicar_carona(
  uuid, uuid, text, numeric, numeric, text, numeric, numeric, timestamptz, int, numeric, int, boolean,
  numeric
) from public, anon, authenticated;

grant execute on function public.publicar_carona(
  uuid, uuid, text, numeric, numeric, text, numeric, numeric, timestamptz, int, numeric, int, boolean,
  numeric
) to service_role;
