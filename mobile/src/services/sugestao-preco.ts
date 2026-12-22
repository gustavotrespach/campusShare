import { reaisParaCentavos } from '@/utils/dinheiro';
import { arredondarCoordenada, type Local } from '@/utils/pontos';

import { AppError, CODIGO_ERRO_INESPERADO } from './erros';
import { invocarFuncao } from './funcoes';

// Sugestão de preço da tela "Oferecer carona" (T26): distância da rota e custo estimado calculados
// no servidor (Edge Function sugestao-preco, OpenRouteService; ADR-010). Só informa: o teto que
// vale é o da publicação (publicar_carona). Dinheiro em centavos a partir daqui.
export type MotivoSemCusto = 'SEM_CONSUMO' | 'ROTA_INDISPONIVEL';

export interface SugestaoPreco {
  distanciaKm: number | null;
  custoEstimadoCentavos: number | null;
  motivo: MotivoSemCusto | null;
}

export interface PedidoSugestao {
  idVeiculo: string;
  origem: Pick<Local, 'latitude' | 'longitude'>;
  destino: Pick<Local, 'latitude' | 'longitude'>;
}

const RESPOSTA_INESPERADA = new AppError(
  500,
  CODIGO_ERRO_INESPERADO,
  'Algo deu errado. Tente novamente em instantes.',
);

type Registro = Record<string, unknown>;

function ehRegistro(valor: unknown): valor is Registro {
  return typeof valor === 'object' && valor !== null;
}

function numeroPositivoOuNulo(valor: unknown): number | null | undefined {
  if (valor === null) {
    return null;
  }
  return typeof valor === 'number' && Number.isFinite(valor) && valor > 0 ? valor : undefined;
}

function lerMotivo(valor: unknown): MotivoSemCusto | null | undefined {
  if (valor === null || valor === 'SEM_CONSUMO' || valor === 'ROTA_INDISPONIVEL') {
    return valor;
  }
  return undefined;
}

// Resposta 200: { data: { distancia_km, custo_estimado (reais), motivo } }, conferida campo a campo
function lerSugestao(corpo: unknown): SugestaoPreco {
  const dados = ehRegistro(corpo) && ehRegistro(corpo.data) ? corpo.data : null;
  if (!dados) {
    throw RESPOSTA_INESPERADA;
  }
  const distanciaKm = numeroPositivoOuNulo(dados.distancia_km);
  const custoReais = numeroPositivoOuNulo(dados.custo_estimado);
  const motivo = lerMotivo(dados.motivo);
  if (distanciaKm === undefined || custoReais === undefined || motivo === undefined) {
    throw RESPOSTA_INESPERADA;
  }
  return {
    distanciaKm,
    custoEstimadoCentavos: custoReais === null ? null : reaisParaCentavos(custoReais),
    motivo,
  };
}

// O motorista é o usuário do JWT (a Edge Function confere que o veículo é dele)
export async function sugerirPreco(pedido: PedidoSugestao): Promise<SugestaoPreco> {
  const corpo = await invocarFuncao<unknown>('sugestao-preco', {
    method: 'POST',
    body: {
      id_veiculo: pedido.idVeiculo,
      origem_lat: arredondarCoordenada(pedido.origem.latitude),
      origem_lng: arredondarCoordenada(pedido.origem.longitude),
      destino_lat: arredondarCoordenada(pedido.destino.latitude),
      destino_lng: arredondarCoordenada(pedido.destino.longitude),
    },
  });
  return lerSugestao(corpo);
}
