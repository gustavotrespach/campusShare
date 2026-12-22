// Cliente Supabase real (auth-js + postgrest-js) com SecureStore em memória e fetch simulado.
import { resposta, SESSAO } from './apoio/supabase-falso';

type ServicoCaronas = typeof import('@/services/caronas');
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

const ID_CARONA = 'd2000000-0000-0000-0000-000000000003';

const NOVA_CARONA = {
  idVeiculo: 'f1000000-0000-0000-0000-000000000001',
  origem: { descricao: '  Rodoviária de Torres - RS ', latitude: -29.3385, longitude: -49.7355 },
  // Coordenadas do GPS com muitas casas: a coluna guarda 6
  destino: { descricao: 'ULBRA Torres - RS', latitude: -29.329000123, longitude: -49.73650049 },
  partida: new Date('2026-10-21T02:30:00Z'),
  vagas: 3,
  custoTotalCentavos: 2450,
  toleranciaMin: 10,
  somenteMulheres: false,
};

// Linhas no formato real das RPCs locais (numeric vem como número em reais)
const LINHA_BUSCA = {
  id_carona: ID_CARONA,
  origem: 'Rodoviária de Torres - RS',
  origem_lat: -29.3385,
  origem_lng: -49.7355,
  destino: 'ULBRA Torres - RS',
  destino_lat: -29.329,
  destino_lng: -49.7365,
  data_hora_partida: '2026-10-18T15:30:00+00:00',
  vagas_disponiveis: 4,
  tolerancia_min: 15,
  somente_mulheres: false,
  distancia_km: 0.9,
  valor_por_passageiro: 8.33,
  nome_motorista: 'Marina',
  modelo: 'Chevrolet Onix',
  cor: 'Prata',
};

const LINHA_DETALHE = {
  ...LINHA_BUSCA,
  vagas_ofertadas: 4,
  status: 'ABERTA',
  custo_total: 25,
  valor_por_passageiro: 5,
  nome_motorista: 'Marina Motorista',
  placa: 'RST2E34',
  sou_motorista: false,
};

function carregar(): { caronas: ServicoCaronas; auth: ServicoAuth } {
  let modulos: { caronas: ServicoCaronas; auth: ServicoAuth } | undefined;
  jest.isolateModules(() => {
    modulos = {
      caronas: require('@/services/caronas') as ServicoCaronas,
      auth: require('@/services/auth') as ServicoAuth,
    };
  });
  return modulos as { caronas: ServicoCaronas; auth: ServicoAuth };
}

async function logado(): Promise<ServicoCaronas> {
  const { caronas, auth } = carregar();
  mockFetch.mockResolvedValueOnce(resposta(200, SESSAO));
  await auth.entrar('mariana.souza@rede.ulbra.br', 'Senha123!');
  mockFetch.mockReset();
  return caronas;
}

function chamada(indice = 0): { url: string; metodo: string; corpo: Record<string, unknown> } {
  const [url, opcoes] = mockFetch.mock.calls[indice] as [
    string,
    { method?: string; body?: string },
  ];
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

// Resposta de Edge Function: o supabase-js lê o content-type para decidir como ler o corpo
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

function erroDaFuncao(status: number, code: string, message: string) {
  return respostaFuncao(status, { error: { code, message, details: {} } });
}

describe('publicarCarona (Edge Function publicar-carona, T26)', () => {
  it('chama a publicar-carona com o contrato, custo em reais e sem motorista nem distância', async () => {
    const caronas = await logado();
    mockFetch.mockResolvedValue(respostaFuncao(201, { data: { id_carona: ID_CARONA } }));

    await expect(caronas.publicarCarona(NOVA_CARONA)).resolves.toBe(ID_CARONA);

    const { url, metodo, corpo } = chamada();
    expect(metodo).toBe('POST');
    expect(url).toBe('http://127.0.0.1:54321/functions/v1/publicar-carona');
    expect(corpo).toEqual({
      id_veiculo: 'f1000000-0000-0000-0000-000000000001',
      origem: 'Rodoviária de Torres - RS',
      origem_lat: -29.3385,
      origem_lng: -49.7355,
      destino: 'ULBRA Torres - RS',
      destino_lat: -29.329,
      destino_lng: -49.7365,
      data_hora_partida: '2026-10-21T02:30:00.000Z',
      vagas_ofertadas: 3,
      custo_total: 24.5,
      tolerancia_min: 10,
      somente_mulheres: false,
    });
    // O motorista vem do JWT e a distância é calculada no servidor
    expect(corpo).not.toHaveProperty('id_motorista');
    expect(corpo).not.toHaveProperty('distancia_km');
  });

  it.each([
    [422, 'VAGAS_ACIMA_DO_LIMITE', 'Este veículo comporta no máximo 4 vagas para passageiros.'],
    [400, 'PARTIDA_NO_PASSADO', 'Escolha uma data e hora de partida no futuro.'],
    [422, 'SEM_VEICULO', 'Cadastre um veículo antes de oferecer uma carona.'],
    [422, 'PRECO_ACIMA_DO_TETO', 'O valor máximo para esta viagem é R$ 48,00.'],
  ])('HTTP %i %s chega com a frase do backend', async (status, codigo, frase) => {
    const caronas = await logado();
    mockFetch.mockResolvedValue(erroDaFuncao(status, codigo, frase));

    await expect(caronas.publicarCarona(NOVA_CARONA)).rejects.toMatchObject({
      status,
      code: codigo,
      message: frase,
    });
  });

  it('resposta fora do contrato (sem id_carona) vira erro inesperado', async () => {
    const caronas = await logado();
    mockFetch.mockResolvedValue(respostaFuncao(201, { data: {} }));

    await expect(caronas.publicarCarona(NOVA_CARONA)).rejects.toMatchObject({
      code: 'ERRO_INESPERADO',
    });
  });
});

describe('buscarCaronas', () => {
  it('envia o ponto e o filtro e converte o valor por passageiro para centavos', async () => {
    const caronas = await logado();
    mockFetch.mockResolvedValue(resposta(200, [LINHA_BUSCA]));

    const lista = await caronas.buscarCaronas({
      latitude: -29.33530001,
      longitude: -49.7268,
      somenteMulheres: true,
    });

    const { url, corpo } = chamada();
    expect(url).toContain('/rest/v1/rpc/buscar_caronas');
    expect(corpo).toEqual({
      p_lat: -29.3353,
      p_lng: -49.7268,
      p_somente_mulheres: true,
      p_pagina: 1,
    });
    expect(lista).toHaveLength(1);
    expect(lista[0].valorPorPassageiroCentavos).toBe(833);
    expect(lista[0]).not.toHaveProperty('valor_por_passageiro');
  });

  it('traz a nota do motorista (T43): média com 1 casa, ou null sem avaliações', async () => {
    const caronas = await logado();
    mockFetch.mockResolvedValue(
      resposta(200, [
        { ...LINHA_BUSCA, media_motorista: 4.3, total_avaliacoes_motorista: 3 },
        {
          ...LINHA_BUSCA,
          id_carona: 'outra',
          media_motorista: null,
          total_avaliacoes_motorista: 0,
        },
      ]),
    );

    const lista = await caronas.buscarCaronas({
      latitude: -29.3353,
      longitude: -49.7268,
      somenteMulheres: false,
    });

    expect(
      lista.map((carona) => [carona.media_motorista, carona.total_avaliacoes_motorista]),
    ).toEqual([
      [4.3, 3],
      [null, 0],
    ]);
  });

  it('erro de validação do backend chega como AppError', async () => {
    const caronas = await logado();
    mockFetch.mockResolvedValue(
      resposta(400, {
        code: 'PT400',
        details: null,
        hint: 'O raio da busca deve ser de 1 a 50 km.',
        message: 'DADOS_INVALIDOS',
      }),
    );

    await expect(
      caronas.buscarCaronas({ latitude: 0, longitude: 0, somenteMulheres: false }),
    ).rejects.toMatchObject({ status: 400, code: 'DADOS_INVALIDOS' });
  });
});

describe('detalharCarona', () => {
  it('converte valor e custo total para centavos e mantém placa e nome completo', async () => {
    const caronas = await logado();
    mockFetch.mockResolvedValue(resposta(200, [LINHA_DETALHE]));

    const detalhe = await caronas.detalharCarona(ID_CARONA);

    expect(chamada().corpo).toEqual({ p_id_carona: ID_CARONA });
    expect(detalhe).toMatchObject({
      valorPorPassageiroCentavos: 500,
      custoTotalCentavos: 2500,
      placa: 'RST2E34',
      nome_motorista: 'Marina Motorista',
      sou_motorista: false,
    });
  });

  it('CARONA_NAO_ENCONTRADA (404) chega com a frase do hint', async () => {
    const caronas = await logado();
    mockFetch.mockResolvedValue(
      resposta(404, {
        code: 'PT404',
        details: null,
        hint: 'Carona não encontrada ou não está mais disponível.',
        message: 'CARONA_NAO_ENCONTRADA',
      }),
    );

    await expect(caronas.detalharCarona(ID_CARONA)).rejects.toMatchObject({
      status: 404,
      code: 'CARONA_NAO_ENCONTRADA',
      message: 'Carona não encontrada ou não está mais disponível.',
    });
  });

  it('resposta vazia também vira CARONA_NAO_ENCONTRADA', async () => {
    const caronas = await logado();
    mockFetch.mockResolvedValue(resposta(200, []));

    await expect(caronas.detalharCarona(ID_CARONA)).rejects.toMatchObject({
      code: 'CARONA_NAO_ENCONTRADA',
    });
  });
});

describe('cancelarCarona (T28)', () => {
  it('chama a RPC só com o id da carona e devolve quantas reservas cancelou', async () => {
    const caronas = await logado();
    mockFetch.mockResolvedValue(resposta(200, 2));

    await expect(caronas.cancelarCarona(ID_CARONA)).resolves.toBe(2);

    expect(chamada().url).toContain('/rest/v1/rpc/cancelar_carona');
    expect(chamada().corpo).toEqual({ p_id_carona: ID_CARONA });
  });

  it('carona encerrada chega com a frase do hint', async () => {
    const caronas = await logado();
    mockFetch.mockResolvedValue(
      resposta(409, {
        code: 'PT409',
        details: null,
        hint: 'Esta carona já partiu ou foi encerrada; não dá mais para cancelar.',
        message: 'CANCELAMENTO_ENCERRADO',
      }),
    );

    await expect(caronas.cancelarCarona(ID_CARONA)).rejects.toMatchObject({
      status: 409,
      code: 'CANCELAMENTO_ENCERRADO',
      message: 'Esta carona já partiu ou foi encerrada; não dá mais para cancelar.',
    });
  });
});

describe('listarMinhasCaronas (T28)', () => {
  const futura = (horas: number) => new Date(Date.now() + horas * 3_600_000).toISOString();
  const linha = (id: string, partida: string, status: string) => ({
    id_carona: id,
    origem: 'Centro, Torres - RS',
    destino: 'ULBRA Torres - RS',
    data_hora_partida: partida,
    vagas_disponiveis: 2,
    vagas_ofertadas: 3,
    status,
  });

  it('lê a tabela carona só com as colunas da tela e põe as em andamento primeiro', async () => {
    const caronas = await logado();
    mockFetch.mockResolvedValue(
      resposta(200, [
        linha('passada', futura(-48), 'CONCLUIDA'),
        linha('cancelada', futura(-1), 'CANCELADA'),
        linha('amanha', futura(24), 'ABERTA'),
        linha('cancelada-futura', futura(30), 'CANCELADA'),
        linha('hoje', futura(3), 'LOTADA'),
      ]),
    );

    const lista = await caronas.listarMinhasCaronas();

    const { url, metodo } = chamada();
    expect(metodo).toBe('GET');
    expect(url).toContain('/rest/v1/carona?');
    expect(url).toContain(
      'select=id_carona,origem,destino,data_hora_partida,vagas_disponiveis,vagas_ofertadas,status',
    );
    // Sem filtro de motorista no app: a RLS limita às caronas do usuário
    expect(url).not.toContain('id_motorista');
    expect(lista.map((carona) => carona.id_carona)).toEqual([
      'hoje',
      'amanha',
      'cancelada-futura',
      'cancelada',
      'passada',
    ]);
  });

  it('erro do banco chega como AppError', async () => {
    const caronas = await logado();
    mockFetch.mockResolvedValue(
      resposta(403, { code: '42501', details: null, hint: null, message: 'permission denied' }),
    );

    await expect(caronas.listarMinhasCaronas()).rejects.toMatchObject({
      status: 403,
      code: 'PERMISSAO_NEGADA',
    });
  });
});

describe('concluirCarona (T30)', () => {
  it('chama a RPC só com o id da carona e devolve as reservas confirmadas', async () => {
    const caronas = await logado();
    mockFetch.mockResolvedValue(resposta(200, 3));

    await expect(caronas.concluirCarona(ID_CARONA)).resolves.toBe(3);

    expect(chamada().url).toContain('/rest/v1/rpc/concluir_carona');
    expect(chamada().corpo).toEqual({ p_id_carona: ID_CARONA });
  });

  it('prazo encerrado chega com a frase do hint', async () => {
    const caronas = await logado();
    mockFetch.mockResolvedValue(
      resposta(409, {
        code: 'PT409',
        details: null,
        hint: 'O prazo para concluir esta carona era de 1 dia depois da partida. Ela é concluída automaticamente.',
        message: 'CONCLUSAO_ENCERRADA',
      }),
    );

    await expect(caronas.concluirCarona(ID_CARONA)).rejects.toMatchObject({
      code: 'CONCLUSAO_ENCERRADA',
      message:
        'O prazo para concluir esta carona era de 1 dia depois da partida. Ela é concluída automaticamente.',
    });
  });
});

describe('detalharCarona: reputação do motorista (T30)', () => {
  it('média e total chegam; média null (sem avaliações) continua null', async () => {
    const caronas = await logado();
    mockFetch.mockResolvedValueOnce(
      resposta(200, [{ ...LINHA_DETALHE, media_motorista: 4.3, total_avaliacoes_motorista: 12 }]),
    );
    await expect(caronas.detalharCarona(ID_CARONA)).resolves.toMatchObject({
      media_motorista: 4.3,
      total_avaliacoes_motorista: 12,
    });

    mockFetch.mockResolvedValueOnce(
      resposta(200, [{ ...LINHA_DETALHE, media_motorista: null, total_avaliacoes_motorista: 0 }]),
    );
    await expect(caronas.detalharCarona(ID_CARONA)).resolves.toMatchObject({
      media_motorista: null,
      total_avaliacoes_motorista: 0,
    });
  });
});
