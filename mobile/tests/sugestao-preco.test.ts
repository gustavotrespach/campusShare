// T26 — sugestão de preço: o service (cliente Supabase real com fetch simulado, Edge Function
// sugestao-preco) e os textos do bloco na tela "Oferecer carona".
import { resposta, SESSAO } from './apoio/supabase-falso';

import {
  ajudaDoCusto,
  AJUDA_RATEIO,
  formatarDistancia,
  reaisFalados,
  rotuloSugestao,
  textoDoValor,
  textoSugestao,
} from '@/utils/sugestao-preco';

type ServicoSugestao = typeof import('@/services/sugestao-preco');
type ServicoAuth = typeof import('@/services/auth');

const mockSecureStore = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (chave: string) => mockSecureStore.get(chave) ?? null),
  setItemAsync: jest.fn(async (chave: string, valor: string) => {
    mockSecureStore.set(chave, valor);
  }),
  deleteItemAsync: jest.fn(async (chave: string) => {
    mockSecureStore.delete(chave);
  }),
}));

const mockFetch = jest.fn();

const ID_VEICULO = 'f1000000-0000-0000-0000-000000000001';
const PEDIDO = {
  idVeiculo: ID_VEICULO,
  origem: { latitude: -29.33530001, longitude: -49.7268 },
  destino: { latitude: -30.0346, longitude: -51.2177 },
};

function respostaFuncao(status: number, corpo: unknown) {
  const base = resposta(status, corpo);
  return {
    ...base,
    headers: {
      get: (nome: string) =>
        nome.toLowerCase() === 'content-type' ? 'application/json' : base.headers.get(nome),
    },
  };
}

function carregar(): { sugestao: ServicoSugestao; auth: ServicoAuth } {
  let modulos: { sugestao: ServicoSugestao; auth: ServicoAuth } | undefined;
  jest.isolateModules(() => {
    modulos = {
      sugestao: require('@/services/sugestao-preco') as ServicoSugestao,
      auth: require('@/services/auth') as ServicoAuth,
    };
  });
  return modulos as { sugestao: ServicoSugestao; auth: ServicoAuth };
}

async function logado(): Promise<ServicoSugestao> {
  const { sugestao, auth } = carregar();
  mockFetch.mockResolvedValueOnce(resposta(200, SESSAO));
  await auth.entrar('mariana.souza@rede.ulbra.br', 'Senha123!');
  mockFetch.mockReset();
  return sugestao;
}

function chamada(): { url: string; metodo: string; corpo: Record<string, unknown> } {
  const [url, opcoes] = mockFetch.mock.calls[0] as [string, { method?: string; body?: string }];
  return {
    url: decodeURIComponent(url),
    metodo: opcoes.method ?? 'GET',
    corpo: opcoes.body ? (JSON.parse(opcoes.body) as Record<string, unknown>) : {},
  };
}

beforeAll(() => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_teste';
  globalThis.fetch = mockFetch as unknown as typeof fetch;
});

beforeEach(() => {
  mockSecureStore.clear();
  mockFetch.mockReset();
});

describe('sugerirPreco (Edge Function sugestao-preco)', () => {
  it('manda o veículo e as coordenadas com os nomes do contrato e converte o custo para centavos', async () => {
    const sugestao = await logado();
    mockFetch.mockResolvedValue(
      respostaFuncao(200, { data: { distancia_km: 192.92, custo_estimado: 97.08, motivo: null } }),
    );

    await expect(sugestao.sugerirPreco(PEDIDO)).resolves.toEqual({
      distanciaKm: 192.92,
      custoEstimadoCentavos: 9708,
      motivo: null,
    });
    const { url, metodo, corpo } = chamada();
    expect(url).toBe('http://127.0.0.1:54321/functions/v1/sugestao-preco');
    expect(metodo).toBe('POST');
    expect(corpo).toEqual({
      id_veiculo: ID_VEICULO,
      origem_lat: -29.3353,
      origem_lng: -49.7268,
      destino_lat: -30.0346,
      destino_lng: -51.2177,
    });
  });

  it('centavos inteiros mesmo com o float do JSON (4,35 → 435)', async () => {
    const sugestao = await logado();
    mockFetch.mockResolvedValue(
      respostaFuncao(200, { data: { distancia_km: 8.65, custo_estimado: 4.35, motivo: null } }),
    );

    expect((await sugestao.sugerirPreco(PEDIDO)).custoEstimadoCentavos).toBe(435);
  });

  it.each([
    ['SEM_CONSUMO', 30.5],
    ['ROTA_INDISPONIVEL', null],
  ])('%s: sem custo, com o motivo', async (motivo, distancia) => {
    const sugestao = await logado();
    mockFetch.mockResolvedValue(
      respostaFuncao(200, { data: { distancia_km: distancia, custo_estimado: null, motivo } }),
    );

    await expect(sugestao.sugerirPreco(PEDIDO)).resolves.toEqual({
      distanciaKm: distancia,
      custoEstimadoCentavos: null,
      motivo,
    });
  });

  it.each([
    ['sem data', { distancia_km: 1, custo_estimado: 1, motivo: null }],
    ['custo como texto', { data: { distancia_km: 1, custo_estimado: '97,08', motivo: null } }],
    ['motivo desconhecido', { data: { distancia_km: 1, custo_estimado: null, motivo: 'OUTRO' } }],
    ['distância negativa', { data: { distancia_km: -3, custo_estimado: null, motivo: null } }],
    ['sem o campo motivo', { data: { distancia_km: 1, custo_estimado: 1 } }],
  ])('resposta fora do formato (%s) vira erro inesperado', async (_nome, corpo) => {
    const sugestao = await logado();
    mockFetch.mockResolvedValue(respostaFuncao(200, corpo));

    await expect(sugestao.sugerirPreco(PEDIDO)).rejects.toMatchObject({
      code: 'ERRO_INESPERADO',
    });
  });

  it('veículo de outro usuário chega como o erro da função', async () => {
    const sugestao = await logado();
    mockFetch.mockResolvedValue(
      respostaFuncao(404, {
        error: {
          code: 'VEICULO_NAO_ENCONTRADO',
          message: 'Veículo não encontrado. Escolha um dos seus veículos.',
          details: {},
        },
      }),
    );

    await expect(sugestao.sugerirPreco(PEDIDO)).rejects.toMatchObject({
      status: 404,
      code: 'VEICULO_NAO_ENCONTRADO',
    });
  });
});

describe('textos da sugestão de preço', () => {
  it('distância com 1 casa e vírgula', () => {
    expect(formatarDistancia(192.92)).toBe('192,9 km');
    expect(formatarDistancia(1234.56)).toBe('1.234,6 km');
    expect(formatarDistancia(0.4)).toBe('0,4 km');
  });

  it('valor do campo sem o "R$"', () => {
    expect(textoDoValor(8990)).toBe('89,90');
    expect(textoDoValor(123456)).toBe('1.234,56');
  });

  it('linha do bloco e frase do leitor de tela', () => {
    expect(textoSugestao(192.92, 8990)).toBe('Distância: 192,9 km · Custo estimado: R$ 89,90');
    expect(rotuloSugestao(192.92, 8990)).toBe(
      'Distância 192,9 quilômetros, custo estimado 89 reais e 90 centavos',
    );
  });

  it('reais por extenso para o leitor de tela', () => {
    expect(reaisFalados(8990)).toBe('89 reais e 90 centavos');
    expect(reaisFalados(100)).toBe('1 real');
    expect(reaisFalados(50)).toBe('50 centavos');
    expect(reaisFalados(201)).toBe('2 reais e 1 centavo');
  });

  it('ajuda do campo: o máximo, quando há, e a explicação do rateio', () => {
    expect(ajudaDoCusto(null)).toBe(AJUDA_RATEIO);
    expect(ajudaDoCusto(8990)).toBe(`Máximo para esta viagem: R$ 89,90. ${AJUDA_RATEIO}`);
  });
});
