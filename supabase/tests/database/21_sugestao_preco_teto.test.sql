-- T26 — RN09 e RN10: calcular_custo_estimado ((distância ÷ consumo) × preço do litro mais recente,
-- nulo sem distância ou sem consumo) e o teto na publicar_carona (igual ao teto passa, acima →
-- PRECO_ACIMA_DO_TETO com o valor no hint; sem distância ou sem consumo publica sem teto). Acesso:
-- só a service_role executa as duas.
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

-- ------------------------------------------------------------
-- Dados de teste (como postgres)
-- A = a0...0a: veículo a1 com consumo 12,5 km/l e veículo a2 sem consumo
-- Preço do litro mais recente: R$ 6,00 (100 km ÷ 12,5 km/l = 8 l → R$ 48,00)
-- ------------------------------------------------------------

insert into public.instituicao (nome, dominio_email) values ('Instituição de Teste', 'teste.edu.br');

insert into auth.users (id, email, raw_user_meta_data)
values ('a0000000-0000-0000-0000-00000000000a', 'motorista.a@teste.edu.br', '{"nome_completo": "Motorista A"}');

insert into public.veiculo (id_veiculo, id_motorista, modelo, placa, cor, qtd_lugares, consumo_kml)
values
  ('a1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000a', 'Onix', 'AAA1A11', 'Prata', 5, 12.5),
  ('a2000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-00000000000a', 'Gol', 'AAA2A22', 'Branco', 5, null);

-- Um preço antigo e o mais recente: vale o mais recente (mesma ordem da reservar_vaga)
insert into public.parametro_custo (preco_litro, percentual_taxa, atualizado_em)
values (9.99, 0.1000, now() + interval '1 hour'), (6.00, 0.1000, now() + interval '2 hours');

create function public.teste_publicar(
  p_custo_total numeric,
  p_distancia_km numeric,
  p_id_veiculo uuid default 'a1000000-0000-0000-0000-000000000001',
  p_origem text default 'Centro, Torres'
) returns uuid
language sql
as $$
  select public.publicar_carona(
    'a0000000-0000-0000-0000-00000000000a', p_id_veiculo, p_origem, -29.335, -49.727,
    'ULBRA Torres', -29.330, -49.740, now() + interval '1 day', 3, p_custo_total, 10, false,
    p_distancia_km
  );
$$;
grant execute on function public.teste_publicar to service_role, authenticated, anon;

-- "message | hint" do erro, para conferir a frase que o app mostra
create function pg_temp.erro_ao_publicar(p_custo numeric, p_distancia numeric)
returns text
language plpgsql
as $$
declare
  v_mensagem text;
  v_hint text;
begin
  perform public.teste_publicar(p_custo, p_distancia);
  return 'sem erro';
exception when others then
  get stacked diagnostics v_mensagem = message_text, v_hint = pg_exception_hint;
  return v_mensagem || ' | ' || v_hint;
end;
$$;

-- ------------------------------------------------------------
-- calcular_custo_estimado (RN09)
-- ------------------------------------------------------------

select is(
  public.calcular_custo_estimado('a1000000-0000-0000-0000-000000000001', 100),
  48.00::numeric,
  '100 km ÷ 12,5 km/l × R$ 6,00 (preço mais recente) = R$ 48,00'
);
select is(
  public.calcular_custo_estimado('a1000000-0000-0000-0000-000000000001', 33.33),
  16.00::numeric,
  'arredonda para 2 casas (33,33 km → 2,6664 l → R$ 15,9984 → R$ 16,00)'
);
select is(
  public.calcular_custo_estimado('a2000000-0000-0000-0000-000000000002', 100),
  null::numeric,
  'veículo sem consumo_kml → nulo (sem teto)'
);
select is(
  public.calcular_custo_estimado('a1000000-0000-0000-0000-000000000001', null),
  null::numeric,
  'sem distância → nulo (sem teto)'
);
select is(
  public.calcular_custo_estimado('f1000000-0000-0000-0000-000000000009', 100),
  null::numeric,
  'veículo inexistente → nulo'
);
select is(
  public.calcular_custo_estimado('a1000000-0000-0000-0000-000000000001', 0.01),
  null::numeric,
  'custo que arredonda para R$ 0,00 → nulo (a coluna exige custo_estimado > 0)'
);
select ok(
  (select prosecdef and proconfig @> array['search_path=""'] from pg_proc
   where oid = 'public.calcular_custo_estimado(uuid, numeric)'::regprocedure),
  'calcular_custo_estimado é SECURITY DEFINER com search_path vazio'
);

-- ------------------------------------------------------------
-- Teto na publicar_carona (RN10), como a Edge Function (service_role)
-- ------------------------------------------------------------

set local role service_role;

select lives_ok(
  $$select public.teste_publicar(48.00, 100, p_origem => 'Igual ao teto')$$,
  'custo igual ao teto é publicado'
);
select lives_ok(
  $$select public.teste_publicar(30.00, 100, p_origem => 'Abaixo do teto')$$,
  'custo abaixo do teto é publicado (o motorista pode reduzir)'
);
select throws_ok(
  $$select public.teste_publicar(48.01, 100)$$,
  'PT422', 'PRECO_ACIMA_DO_TETO', 'um centavo acima do teto é recusado'
);
select lives_ok(
  $$select public.teste_publicar(500.00, null, p_origem => 'Sem distância')$$,
  'sem distância (rota indisponível) publica sem teto'
);
select lives_ok(
  $$select public.teste_publicar(500.00, 100, p_id_veiculo => 'a2000000-0000-0000-0000-000000000002', p_origem => 'Sem consumo')$$,
  'veículo sem consumo publica sem teto, mesmo com a distância'
);
select throws_ok(
  $$select public.teste_publicar(20.00, 0)$$,
  'PT400', 'DADOS_INVALIDOS', 'distância zero é recusada'
);
select throws_ok(
  $$select public.teste_publicar(20.00, 6000.01)$$,
  'PT400', 'DADOS_INVALIDOS', 'distância acima de 6.000 km (limite do ORS) é recusada'
);
reset role;

select results_eq(
  $$select origem::text, distancia_km, custo_estimado, custo_total from public.carona
    where id_motorista = 'a0000000-0000-0000-0000-00000000000a' order by origem$$,
  $$values
    ('Abaixo do teto', 100.00::numeric, 48.00::numeric, 30.00::numeric),
    ('Igual ao teto', 100.00::numeric, 48.00::numeric, 48.00::numeric),
    ('Sem consumo', 100.00::numeric, null::numeric, 500.00::numeric),
    ('Sem distância', null::numeric, null::numeric, 500.00::numeric)$$,
  'grava distancia_km e custo_estimado; sem distância ou consumo, custo_estimado fica nulo'
);
select is(
  pg_temp.erro_ao_publicar(48.01, 100),
  'PRECO_ACIMA_DO_TETO | O valor máximo para esta viagem é R$ 48,00.',
  'o hint traz o teto com vírgula decimal'
);
select is(
  pg_temp.erro_ao_publicar(1600.00, 3125.5),
  'PRECO_ACIMA_DO_TETO | O valor máximo para esta viagem é R$ 1500,24.',
  'teto acima de mil reais: R$ 1500,24 (3.125,5 km ÷ 12,5 × 6,00)'
);
select is(
  pg_temp.erro_ao_publicar(20.00, 0),
  'DADOS_INVALIDOS | A distância da viagem é inválida.',
  'distância inválida tem frase própria'
);

-- ------------------------------------------------------------
-- Acesso: só a service_role executa as duas funções
-- ------------------------------------------------------------

select ok(
  has_function_privilege('service_role', 'public.calcular_custo_estimado(uuid, numeric)', 'execute')
    and not has_function_privilege('authenticated', 'public.calcular_custo_estimado(uuid, numeric)', 'execute')
    and not has_function_privilege('anon', 'public.calcular_custo_estimado(uuid, numeric)', 'execute')
    and not has_function_privilege('public', 'public.calcular_custo_estimado(uuid, numeric)', 'execute'),
  'calcular_custo_estimado: só service_role executa'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
select throws_ok(
  $$select public.calcular_custo_estimado('a1000000-0000-0000-0000-000000000001', 100)$$,
  '42501', null, 'authenticated não executa calcular_custo_estimado'
);
select throws_ok(
  $$select public.teste_publicar(48.00, 100)$$,
  '42501', null, 'authenticated não executa publicar_carona'
);
reset role;

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok(
  $$select public.teste_publicar(48.00, 100)$$,
  '42501', null, 'anon não executa publicar_carona'
);
reset role;

select * from finish();
rollback;
