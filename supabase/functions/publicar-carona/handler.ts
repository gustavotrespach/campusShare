// POST /functions/v1/publicar-carona — único caminho do app para publicar carona (US03, T26).
// 1) motorista do JWT validado (nunca do corpo);
// 2) distância da rota recalculada aqui pelo OpenRouteService (nunca confia num valor do app);
// 3) publicar_carona com a service_role: valida RN04–RN06, grava distancia_km e custo_estimado e
//    recusa custo acima do teto (PRECO_ACIMA_DO_TETO, RN10). Sem rota, publica sem teto (RN12).
// Os erros da função SQL seguem para o app como estão (status do errcode, código e hint).
import { tokenDaRequisicao } from '../_shared/autenticacao.ts';
import { AppError } from '../_shared/erros.ts';
import { comTratamentoDeErros } from '../_shared/resposta.ts';
import type { Ponto } from '../_shared/rota.ts';
import type { UsuarioAutenticado } from '../_shared/supabase-rest.ts';
import { validarCorpo, z } from '../_shared/validacao.ts';

export type Log = (evento: string, dados: Record<string, string | number | boolean>) => void;

export interface NovaCarona {
  idMotorista: string;
  idVeiculo: string;
  origem: string;
  origemLat: number;
  origemLng: number;
  destino: string;
  destinoLat: number;
  destinoLng: number;
  dataHoraPartida: string;
  vagasOfertadas: number;
  custoTotal: number;
  toleranciaMin: number;
  somenteMulheres: boolean;
  distanciaKm: number | null;
}

export interface Dependencias {
  usuarioDoToken: (token: string) => Promise<UsuarioAutenticado>;
  calcularDistanciaKm: (origem: Ponto, destino: Ponto) => Promise<number | null>;
  publicarCarona: (carona: NovaCarona) => Promise<string>;
  log: Log;
  origensCors?: string[];
}

// Só tipos aqui: faixas e regras (vagas, partida no futuro, textos, coordenadas, custo, tolerância)
// ficam na publicar_carona, que responde com o código e a frase de cada campo (docs/API.md).
// z.guid() aceita os ids fixos do seed.sql, como na reservar-vaga.
const esquemaCorpo = z.strictObject({
  id_veiculo: z.guid(),
  origem: z.string(),
  origem_lat: z.number(),
  origem_lng: z.number(),
  destino: z.string(),
  destino_lat: z.number(),
  destino_lng: z.number(),
  data_hora_partida: z.iso.datetime({ offset: true }),
  vagas_ofertadas: z.int(),
  custo_total: z.number(),
  tolerancia_min: z.int(),
  somente_mulheres: z.boolean().optional(),
});

export function criarHandler(deps: Dependencias): (req: Request) => Promise<Response> {
  return comTratamentoDeErros(async (req: Request): Promise<Response> => {
    if (req.method !== 'POST') {
      throw new AppError(405, 'METODO_NAO_PERMITIDO', 'Use POST para publicar a carona.');
    }
    const usuario = await deps.usuarioDoToken(
      tokenDaRequisicao(req, 'Entre na sua conta para oferecer uma carona.'),
    );
    const corpo = await validarCorpo(req, esquemaCorpo);

    const distanciaKm = await deps.calcularDistanciaKm(
      { lat: corpo.origem_lat, lng: corpo.origem_lng },
      { lat: corpo.destino_lat, lng: corpo.destino_lng },
    );

    const idCarona = await deps.publicarCarona({
      idMotorista: usuario.id,
      idVeiculo: corpo.id_veiculo,
      origem: corpo.origem,
      origemLat: corpo.origem_lat,
      origemLng: corpo.origem_lng,
      destino: corpo.destino,
      destinoLat: corpo.destino_lat,
      destinoLng: corpo.destino_lng,
      dataHoraPartida: corpo.data_hora_partida,
      vagasOfertadas: corpo.vagas_ofertadas,
      custoTotal: corpo.custo_total,
      toleranciaMin: corpo.tolerancia_min,
      somenteMulheres: corpo.somente_mulheres ?? false,
      distanciaKm,
    });

    deps.log('carona_publicada', { id_carona: idCarona, com_teto: distanciaKm !== null });
    return Response.json({ data: { id_carona: idCarona } }, { status: 201 });
  }, deps.origensCors);
}
