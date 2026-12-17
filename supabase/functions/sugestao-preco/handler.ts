// POST /functions/v1/sugestao-preco — distância da rota e custo estimado para a tela "Oferecer
// carona" (RN09, T26). Só sugere: o teto vale na publicação (publicar-carona). O veículo tem que ser
// do usuário do JWT. Sem rota ou sem consumo do veículo, devolve o motivo e nenhum custo.
import { tokenDaRequisicao } from '../_shared/autenticacao.ts';
import { AppError } from '../_shared/erros.ts';
import { comTratamentoDeErros } from '../_shared/resposta.ts';
import type { Ponto } from '../_shared/rota.ts';
import type { UsuarioAutenticado } from '../_shared/supabase-rest.ts';
import { validarCorpo, z } from '../_shared/validacao.ts';

export type MotivoSemCusto = 'SEM_CONSUMO' | 'ROTA_INDISPONIVEL';

export type Log = (evento: string, dados: Record<string, string | number | boolean>) => void;

export interface Dependencias {
  usuarioDoToken: (token: string) => Promise<UsuarioAutenticado>;
  // null: o veículo não existe ou é de outro motorista; consumoKml null: sem consumo cadastrado
  veiculoDoMotorista: (
    idVeiculo: string,
    idMotorista: string,
  ) => Promise<{ consumoKml: number | null } | null>;
  calcularDistanciaKm: (origem: Ponto, destino: Ponto) => Promise<number | null>;
  calcularCustoEstimado: (idVeiculo: string, distanciaKm: number) => Promise<number | null>;
  log: Log;
  origensCors?: string[];
}

const latitude = z.number().min(-90).max(90);
const longitude = z.number().min(-180).max(180);

// z.guid() aceita os ids fixos do seed.sql (sem os bits de versão da RFC 9562), como na reservar-vaga
const esquemaCorpo = z.strictObject({
  id_veiculo: z.guid(),
  origem_lat: latitude,
  origem_lng: longitude,
  destino_lat: latitude,
  destino_lng: longitude,
});

const VEICULO_NAO_ENCONTRADO = new AppError(
  404,
  'VEICULO_NAO_ENCONTRADO',
  'Veículo não encontrado. Escolha um dos seus veículos.',
);

export function criarHandler(deps: Dependencias): (req: Request) => Promise<Response> {
  return comTratamentoDeErros(async (req: Request): Promise<Response> => {
    if (req.method !== 'POST') {
      throw new AppError(405, 'METODO_NAO_PERMITIDO', 'Use POST para calcular a sugestão.');
    }
    const usuario = await deps.usuarioDoToken(
      tokenDaRequisicao(req, 'Entre na sua conta para ver a sugestão de preço.'),
    );
    const corpo = await validarCorpo(req, esquemaCorpo);

    const veiculo = await deps.veiculoDoMotorista(corpo.id_veiculo, usuario.id);
    if (!veiculo) {
      throw VEICULO_NAO_ENCONTRADO;
    }

    // A distância sai mesmo sem consumo: a tela pode mostrar o trajeto
    const distanciaKm = await deps.calcularDistanciaKm(
      { lat: corpo.origem_lat, lng: corpo.origem_lng },
      { lat: corpo.destino_lat, lng: corpo.destino_lng },
    );

    let custoEstimado: number | null = null;
    let motivo: MotivoSemCusto | null = null;
    if (veiculo.consumoKml === null) {
      motivo = 'SEM_CONSUMO';
    } else if (distanciaKm === null) {
      motivo = 'ROTA_INDISPONIVEL';
    } else {
      custoEstimado = await deps.calcularCustoEstimado(corpo.id_veiculo, distanciaKm);
    }

    deps.log('sugestao_calculada', {
      id_veiculo: corpo.id_veiculo,
      com_distancia: distanciaKm !== null,
      com_custo: custoEstimado !== null,
      motivo: motivo ?? 'nenhum',
    });

    return Response.json({
      data: { distancia_km: distanciaKm, custo_estimado: custoEstimado, motivo },
    });
  }, deps.origensCors);
}
