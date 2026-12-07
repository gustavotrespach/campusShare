// publicar-carona com fetch falso (Auth, RPC publicar_carona e ORS), pelo código real de
// dependencias.ts, supabase-rest.ts e rota.ts.
import { assertEquals } from 'jsr:@std/assert@1.0.19';

import { URL_ORS_DIRECOES } from '../_shared/rota.ts';
import { fetchPorRotas, requisicaoJson, type Rota } from '../_shared/teste-fetch.ts';

import { criarDependencias } from './dependencias.ts';
import { criarHandler } from './handler.ts';

const JWT = 'jwt-do-motorista';
const ID_USUARIO = 'a0000000-0000-0000-0000-00000000000a';
const ID_VEICULO = 'a1000000-0000-0000-0000-000000000001';
const ID_CARONA = 'd2000000-0000-0000-0000-000000000003';

const CORPO = {
  id_veiculo: ID_VEICULO,
  origem: 'Centro, Torres - RS',
  origem_lat: -29.3353,
  origem_lng: -49.7268,
  destino: 'ULBRA Torres - RS',
  destino_lat: -29.329,
  destino_lng: -49.7365,
  data_hora_partida: '2030-12-10T22:00:00.000Z',
  vagas_ofertadas: 3,
  custo_total: 24.5,
  tolerancia_min: 10,
  somente_mulheres: false,
};

function rotasPadrao(): Record<string, Rota> {
  return {
    'auth/v1/user': (c) =>
      c.cabecalhos.get('authorization') === `Bearer ${JWT}`
        ? Response.json({ id: ID_USUARIO, email: 'm@rede.ulbra.br', user_metadata: {} })
        : Response.json({ code: 401, msg: 'invalid JWT' }, { status: 401 }),
    'rpc/publicar_carona': () => Response.json(ID_CARONA),
    'openrouteservice': () => Response.json({ routes: [{ summary: { distance: 1234.5 } }] }),
  };
}

function cenario(trocas: Partial<Record<string, Rota>> = {}) {
  const logs: string[] = [];
  const { buscar, chamou } = fetchPorRotas({ ...rotasPadrao(), ...trocas } as Record<string, Rota>);
  const handler = criarHandler(
    criarDependencias({
      supabase: { url: 'http://kong:8000', chaveServico: 'chave-servico', fetch: buscar },
      rota: {
        chave: 'chave-ors',
        fetch: buscar,
        url: URL_ORS_DIRECOES,
        timeoutMs: 30,
        log: () => {},
      },
      log: (evento, dados) => logs.push(JSON.stringify({ evento, ...dados })),
      origensCors: [],
    }),
  );
  return { handler, chamou, logs };
}

const pedir = (corpo: unknown, jwt: string | null = JWT) =>
  requisicaoJson('http://localhost/publicar-carona', corpo, jwt);

Deno.test('ok: distância recalculada no servidor e motorista do JWT na publicar_carona → 201', async () => {
  const { handler, chamou } = cenario();
  const resposta = await handler(pedir(CORPO));

  assertEquals(resposta.status, 201);
  assertEquals(await resposta.json(), { data: { id_carona: ID_CARONA } });
  assertEquals(chamou('rpc/publicar_carona')[0].corpo, {
    p_id_motorista: ID_USUARIO,
    p_id_veiculo: ID_VEICULO,
    p_origem: 'Centro, Torres - RS',
    p_origem_lat: -29.3353,
    p_origem_lng: -49.7268,
    p_destino: 'ULBRA Torres - RS',
    p_destino_lat: -29.329,
    p_destino_lng: -49.7365,
    p_data_hora_partida: '2030-12-10T22:00:00.000Z',
    p_vagas_ofertadas: 3,
    p_custo_total: 24.5,
    p_tolerancia_min: 10,
    p_somente_mulheres: false,
    p_distancia_km: 1.23,
  });
  // A chamada vai com a service_role
  assertEquals(
    chamou('rpc/publicar_carona')[0].cabecalhos.get('authorization'),
    'Bearer chave-servico',
  );
});

Deno.test('rota indisponível: publica sem distância (sem teto)', async () => {
  const { handler, chamou } = cenario({
    'openrouteservice': () => {
      throw new TypeError('error sending request');
    },
  });
  const resposta = await handler(pedir(CORPO));

  assertEquals(resposta.status, 201);
  assertEquals(
    (chamou('rpc/publicar_carona')[0].corpo as Record<string, unknown>).p_distancia_km,
    null,
  );
});

Deno.test('teto estourado: 422 PRECO_ACIMA_DO_TETO com a frase do hint', async () => {
  const { handler } = cenario({
    'rpc/publicar_carona': () =>
      Response.json({
        code: 'PT422',
        details: null,
        hint: 'O valor máximo para esta viagem é R$ 48,00.',
        message: 'PRECO_ACIMA_DO_TETO',
      }, { status: 422 }),
  });
  const resposta = await handler(pedir({ ...CORPO, custo_total: 60 }));

  assertEquals(resposta.status, 422);
  assertEquals((await resposta.json()).error, {
    code: 'PRECO_ACIMA_DO_TETO',
    message: 'O valor máximo para esta viagem é R$ 48,00.',
    details: {},
  });
});

Deno.test('outros erros da função SQL seguem como estão (ex.: VAGAS_ACIMA_DO_LIMITE)', async () => {
  const { handler } = cenario({
    'rpc/publicar_carona': () =>
      Response.json({
        code: 'PT422',
        details: null,
        hint: 'Este veículo comporta no máximo 4 vagas para passageiros.',
        message: 'VAGAS_ACIMA_DO_LIMITE',
      }, { status: 422 }),
  });
  const resposta = await handler(pedir({ ...CORPO, vagas_ofertadas: 9 }));

  assertEquals(resposta.status, 422);
  assertEquals((await resposta.json()).error.code, 'VAGAS_ACIMA_DO_LIMITE');
});

Deno.test('corpo inválido: 400 PAYLOAD_INVALIDO, sem chamar o ORS nem o banco', async () => {
  const { handler, chamou } = cenario();
  for (
    const corpo of [
      { ...CORPO, data_hora_partida: 'amanhã' },
      { ...CORPO, vagas_ofertadas: 2.5 },
      { ...CORPO, id_motorista: ID_USUARIO },
      { ...CORPO, custo_total: '24,50' },
    ]
  ) {
    const resposta = await handler(pedir(corpo));
    assertEquals(resposta.status, 400);
    assertEquals((await resposta.json()).error.code, 'PAYLOAD_INVALIDO');
  }
  assertEquals(chamou('openrouteservice').length, 0);
  assertEquals(chamou('rpc/publicar_carona').length, 0);
});

Deno.test('sem JWT: 401 sem chamar nada', async () => {
  const { handler, chamou } = cenario();
  const resposta = await handler(pedir(CORPO, null));

  assertEquals(resposta.status, 401);
  assertEquals((await resposta.json()).error.code, 'NAO_AUTENTICADO');
  assertEquals(chamou('').length, 0);
});
