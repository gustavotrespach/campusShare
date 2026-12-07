// sugestao-preco com fetch falso (Auth, tabela veiculo, RPC calcular_custo_estimado e ORS), pelo
// código real de dependencias.ts, supabase-rest.ts e rota.ts.
import { assertEquals } from 'jsr:@std/assert@1.0.19';

import { URL_ORS_DIRECOES } from '../_shared/rota.ts';
import { fetchPorRotas, requisicaoJson, type Rota } from '../_shared/teste-fetch.ts';

import { criarDependencias } from './dependencias.ts';
import { criarHandler } from './handler.ts';

const JWT = 'jwt-do-motorista';
const ID_USUARIO = 'a0000000-0000-0000-0000-00000000000a';
const ID_VEICULO = 'a1000000-0000-0000-0000-000000000001';

const CORPO = {
  id_veiculo: ID_VEICULO,
  origem_lat: -29.3353,
  origem_lng: -49.7268,
  destino_lat: -29.329,
  destino_lng: -49.7365,
};

function rotasPadrao(): Record<string, Rota> {
  return {
    'auth/v1/user': (c) =>
      c.cabecalhos.get('authorization') === `Bearer ${JWT}`
        ? Response.json({ id: ID_USUARIO, email: 'm@rede.ulbra.br', user_metadata: {} })
        : Response.json({ code: 401, msg: 'invalid JWT' }, { status: 401 }),
    'rest/v1/veiculo': () => Response.json([{ consumo_kml: 12.5 }]),
    'rpc/calcular_custo_estimado': () => Response.json(48),
    'openrouteservice': () => Response.json({ routes: [{ summary: { distance: 100000 } }] }),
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
  requisicaoJson('http://localhost/sugestao-preco', corpo, jwt);

Deno.test('ok: distância da rota e custo estimado, sem motivo', async () => {
  const { handler, chamou } = cenario();
  const resposta = await handler(pedir(CORPO));

  assertEquals(resposta.status, 200);
  assertEquals(await resposta.json(), {
    data: { distancia_km: 100, custo_estimado: 48, motivo: null },
  });
  // O veículo é filtrado pelo dono do JWT
  const consulta = decodeURIComponent(chamou('rest/v1/veiculo')[0].url);
  assertEquals(consulta.includes(`id_veiculo=eq.${ID_VEICULO}`), true);
  assertEquals(consulta.includes(`id_motorista=eq.${ID_USUARIO}`), true);
  assertEquals(chamou('rpc/calcular_custo_estimado')[0].corpo, {
    p_id_veiculo: ID_VEICULO,
    p_distancia_km: 100,
  });
});

Deno.test('veículo sem consumo: distância, sem custo, motivo SEM_CONSUMO', async () => {
  const { handler, chamou } = cenario({
    'rest/v1/veiculo': () => Response.json([{ consumo_kml: null }]),
  });
  const resposta = await handler(pedir(CORPO));

  assertEquals(await resposta.json(), {
    data: { distancia_km: 100, custo_estimado: null, motivo: 'SEM_CONSUMO' },
  });
  assertEquals(chamou('rpc/calcular_custo_estimado').length, 0);
});

Deno.test('rota indisponível (ORS fora): sem distância nem custo, motivo ROTA_INDISPONIVEL', async () => {
  const { handler, chamou } = cenario({
    'openrouteservice': () => Response.json({ error: 'quota' }, { status: 429 }),
  });
  const resposta = await handler(pedir(CORPO));

  assertEquals(resposta.status, 200);
  assertEquals(await resposta.json(), {
    data: { distancia_km: null, custo_estimado: null, motivo: 'ROTA_INDISPONIVEL' },
  });
  assertEquals(chamou('rpc/calcular_custo_estimado').length, 0);
});

Deno.test('veículo de outro usuário (ou inexistente): 404 VEICULO_NAO_ENCONTRADO, sem chamar o ORS', async () => {
  const { handler, chamou } = cenario({ 'rest/v1/veiculo': () => Response.json([]) });
  const resposta = await handler(pedir(CORPO));

  assertEquals(resposta.status, 404);
  assertEquals((await resposta.json()).error.code, 'VEICULO_NAO_ENCONTRADO');
  assertEquals(chamou('openrouteservice').length, 0);
});

Deno.test('corpo inválido: 400 PAYLOAD_INVALIDO com os campos', async () => {
  const { handler, chamou } = cenario();
  for (
    const corpo of [
      { ...CORPO, origem_lat: 91 },
      { ...CORPO, id_veiculo: 'não é uuid' },
      { ...CORPO, extra: true },
      { id_veiculo: ID_VEICULO },
    ]
  ) {
    const resposta = await handler(pedir(corpo));
    assertEquals(resposta.status, 400);
    assertEquals((await resposta.json()).error.code, 'PAYLOAD_INVALIDO');
  }
  assertEquals(chamou('rest/v1/veiculo').length, 0);
});

Deno.test('sem JWT: 401 sem chamar nada', async () => {
  const { handler, chamou } = cenario();
  const resposta = await handler(pedir(CORPO, null));

  assertEquals(resposta.status, 401);
  assertEquals((await resposta.json()).error.code, 'NAO_AUTENTICADO');
  assertEquals(chamou('').length, 0);
});
