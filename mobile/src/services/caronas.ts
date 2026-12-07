import type { Database } from '@/types/database';
import { centavosParaReais, reaisParaCentavos } from '@/utils/dinheiro';
import { ordenarMinhasCaronas } from '@/utils/cancelamento';
import { paraIsoUtc } from '@/utils/data-hora';
import { arredondarCoordenada, type Local } from '@/utils/pontos';

import { AppError, CODIGO_ERRO_INESPERADO, normalizarErro } from './erros';
import { invocarFuncao } from './funcoes';
import { obterSupabase } from './supabase';

type Funcoes = Database['public']['Functions'];
type LinhaBusca = Funcoes['buscar_caronas']['Returns'][number];
type LinhaDetalhe = Funcoes['detalhar_carona']['Returns'][number];
type LinhaCarona = Database['public']['Tables']['carona']['Row'];

// Dinheiro no app em centavos: a conversão de/para reais (decimal do banco) fica só aqui.
// media_motorista (T43) e foto_motorista (T44): os tipos gerados dizem number/string, mas vêm null
// para motorista sem avaliações ou sem foto.
export type CaronaResumo = Omit<
  LinhaBusca,
  'valor_por_passageiro' | 'media_motorista' | 'foto_motorista'
> & {
  valorPorPassageiroCentavos: number;
  media_motorista: number | null;
  foto_motorista: string | null;
};

// media_motorista: os tipos gerados dizem number, mas vem null para motorista sem avaliações (T30)
export type CaronaDetalhe = Omit<
  LinhaDetalhe,
  'valor_por_passageiro' | 'custo_total' | 'media_motorista' | 'foto_motorista'
> & {
  valorPorPassageiroCentavos: number;
  custoTotalCentavos: number;
  media_motorista: number | null;
  foto_motorista: string | null;
};

// O que a tela de publicar entrega. Não existe id_motorista: o motorista é o auth.uid() da
// sessão, decidido pela publicar_carona (docs/API.md → "caronas").
// "Minhas caronas" (T28): só as colunas que a tela usa
export type MinhaCarona = Pick<
  LinhaCarona,
  | 'id_carona'
  | 'origem'
  | 'destino'
  | 'data_hora_partida'
  | 'vagas_disponiveis'
  | 'vagas_ofertadas'
  | 'status'
>;

export interface NovaCarona {
  idVeiculo: string;
  origem: Local;
  destino: Local;
  partida: Date;
  vagas: number;
  custoTotalCentavos: number;
  toleranciaMin: number;
  somenteMulheres: boolean;
}

export interface FiltrosBusca {
  latitude: number;
  longitude: number;
  somenteMulheres: boolean;
  pagina?: number;
}

const RESPOSTA_INESPERADA = new AppError(
  500,
  CODIGO_ERRO_INESPERADO,
  'Algo deu errado. Tente novamente em instantes.',
);

const CARONA_NAO_ENCONTRADA = new AppError(
  404,
  'CARONA_NAO_ENCONTRADA',
  'Carona não encontrada ou não está mais disponível.',
);

// Publica pela Edge Function publicar-carona (T26): o motorista vem do JWT, a distância é calculada
// no servidor (OpenRouteService) e o teto (RN10) é aplicado pela publicar_carona. Corpo montado
// campo a campo: nada além do contrato chega ao backend. Os erros chegam com o código e a frase do
// backend (ex.: PRECO_ACIMA_DO_TETO com "O valor máximo para esta viagem é R$ 48,00.").
export async function publicarCarona(carona: NovaCarona): Promise<string> {
  const resposta = await invocarFuncao<unknown>('publicar-carona', {
    method: 'POST',
    body: {
      id_veiculo: carona.idVeiculo,
      origem: carona.origem.descricao.trim(),
      origem_lat: arredondarCoordenada(carona.origem.latitude),
      origem_lng: arredondarCoordenada(carona.origem.longitude),
      destino: carona.destino.descricao.trim(),
      destino_lat: arredondarCoordenada(carona.destino.latitude),
      destino_lng: arredondarCoordenada(carona.destino.longitude),
      data_hora_partida: paraIsoUtc(carona.partida),
      vagas_ofertadas: carona.vagas,
      custo_total: centavosParaReais(carona.custoTotalCentavos),
      tolerancia_min: carona.toleranciaMin,
      somente_mulheres: carona.somenteMulheres,
    },
  });
  // Resposta 201: { data: { id_carona } }
  const dados =
    typeof resposta === 'object' && resposta !== null && 'data' in resposta ? resposta.data : null;
  const idCarona =
    typeof dados === 'object' && dados !== null && 'id_carona' in dados ? dados.id_carona : null;
  if (typeof idCarona !== 'string' || idCarona.length === 0) {
    throw RESPOSTA_INESPERADA;
  }
  return idCarona;
}

// RN08, RN14 e RN18 são aplicadas pela buscar_caronas; o app só mostra o que vier.
export async function buscarCaronas(filtros: FiltrosBusca): Promise<CaronaResumo[]> {
  try {
    const { data, error } = await obterSupabase().rpc('buscar_caronas', {
      p_lat: arredondarCoordenada(filtros.latitude),
      p_lng: arredondarCoordenada(filtros.longitude),
      p_somente_mulheres: filtros.somenteMulheres,
      p_pagina: filtros.pagina ?? 1,
    });
    if (error) {
      throw error;
    }
    return data.map(({ valor_por_passageiro, media_motorista, foto_motorista, ...linha }) => {
      const media: number | null = media_motorista ?? null;
      const foto: string | null = foto_motorista ?? null;
      return {
        ...linha,
        media_motorista: media,
        foto_motorista: foto,
        valorPorPassageiroCentavos: reaisParaCentavos(valor_por_passageiro),
      };
    });
  } catch (erro) {
    throw normalizarErro(erro);
  }
}

export async function detalharCarona(idCarona: string): Promise<CaronaDetalhe> {
  try {
    const { data, error } = await obterSupabase().rpc('detalhar_carona', {
      p_id_carona: idCarona,
    });
    if (error) {
      throw error;
    }
    const linha = data[0];
    if (!linha) {
      throw CARONA_NAO_ENCONTRADA;
    }
    const { valor_por_passageiro, custo_total, media_motorista, foto_motorista, ...resto } = linha;
    const media: number | null = media_motorista ?? null;
    const foto: string | null = foto_motorista ?? null;
    return {
      ...resto,
      media_motorista: media,
      foto_motorista: foto,
      valorPorPassageiroCentavos: reaisParaCentavos(valor_por_passageiro),
      custoTotalCentavos: reaisParaCentavos(custo_total),
    };
  } catch (erro) {
    throw normalizarErro(erro);
  }
}

// A RLS da tabela carona já limita às caronas do motorista logado (a busca esconde as próprias, RN14)
export async function listarMinhasCaronas(): Promise<MinhaCarona[]> {
  try {
    const { data, error } = await obterSupabase()
      .from('carona')
      .select(
        'id_carona, origem, destino, data_hora_partida, vagas_disponiveis, vagas_ofertadas, status',
      )
      .order('data_hora_partida', { ascending: true });
    if (error) {
      throw error;
    }
    return ordenarMinhasCaronas(data);
  } catch (erro) {
    throw normalizarErro(erro);
  }
}

// RN07: o motorista cancela a própria carona antes da partida; devolve quantas reservas caíram
export async function cancelarCarona(idCarona: string): Promise<number> {
  try {
    const { data, error } = await obterSupabase().rpc('cancelar_carona', {
      p_id_carona: idCarona,
    });
    if (error) {
      throw error;
    }
    return data;
  } catch (erro) {
    throw normalizarErro(erro);
  }
}

// RN07: quem decide se ainda dá para concluir (partida, prazo de 1 dia) é a concluir_carona; o erro
// chega com o hint. Devolve quantas reservas confirmadas a carona tinha.
export async function concluirCarona(idCarona: string): Promise<number> {
  try {
    const { data, error } = await obterSupabase().rpc('concluir_carona', {
      p_id_carona: idCarona,
    });
    if (error) {
      throw error;
    }
    return data;
  } catch (erro) {
    throw normalizarErro(erro);
  }
}
