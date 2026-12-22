// calcularDistanciaKm com fetch falso: sucesso, timeout, 401, resposta sem rota, sem chave e rede.
// Confere também o formato da requisição ao OpenRouteService e que a chave nunca vai para o log.
import { assertEquals, assertFalse } from 'jsr:@std/assert@1.0.19';

import { calcularDistanciaKm, URL_ORS_DIRECOES } from './rota.ts';

const CHAVE = 'chave-ors-falsa-nao-pode-vazar';
const ORIGEM = { lat: -29.3353, lng: -49.7268 };
const DESTINO = { lat: -29.329, lng: -49.7365 };

interface Chamada {
  url: string;
  metodo: string;
  cabecalhos: Headers;
  corpo: unknown;
}

function cenario(responder: (sinal: AbortSignal | null) => Response | Promise<Response>) {
  const chamadas: Chamada[] = [];
  const logs: string[] = [];
  const fetchFalso = async (entrada: RequestInfo | URL, init?: RequestInit) => {
    chamadas.push({
      url: String(entrada),
      metodo: init?.method ?? 'GET',
      cabecalhos: new Headers(init?.headers),
      corpo: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    });
    return await responder(init?.signal ?? null);
  };
  const config = {
    chave: CHAVE,
    fetch: fetchFalso,
    timeoutMs: 30,
    log: (evento: string, dados: Record<string, string | number | boolean>) =>
      logs.push(JSON.stringify({ evento, ...dados })),
  };
  return { config, chamadas, logs };
}

const ROTA = { routes: [{ summary: { distance: 12345.678, duration: 900 } }] };

Deno.test('sucesso: POST driving-car com [lng, lat], chave crua no Authorization, km com 2 casas', async () => {
  const { config, chamadas } = cenario(() => Response.json(ROTA));

  assertEquals(await calcularDistanciaKm(ORIGEM, DESTINO, config), 12.35);
  assertEquals(chamadas.length, 1);
  assertEquals(chamadas[0].url, URL_ORS_DIRECOES);
  assertEquals(chamadas[0].metodo, 'POST');
  assertEquals(chamadas[0].cabecalhos.get('authorization'), CHAVE);
  assertEquals(chamadas[0].corpo, { coordinates: [[-49.7268, -29.3353], [-49.7365, -29.329]] });
});

Deno.test('timeout de 8 s (aqui 30 ms): null e log "timeout"', async () => {
  const { config, logs } = cenario(
    (sinal) =>
      new Promise((_resolver, rejeitar) => {
        sinal?.addEventListener('abort', () => rejeitar(sinal.reason));
      }),
  );

  assertEquals(await calcularDistanciaKm(ORIGEM, DESTINO, config), null);
  assertEquals(JSON.parse(logs[0]).motivo, 'timeout');
});

Deno.test('401 (chave inválida): null, log com o status e sem a chave', async () => {
  const { config, logs } = cenario(() =>
    Response.json({ error: 'Access to this API has been disallowed' }, { status: 401 })
  );

  assertEquals(await calcularDistanciaKm(ORIGEM, DESTINO, config), null);
  assertEquals(JSON.parse(logs[0]), { evento: 'rota_indisponivel', motivo: 'http', status: 401 });
  assertFalse(logs.join('').includes(CHAVE));
});

Deno.test('404 sem rota entre os pontos (código 2009): null', async () => {
  const { config, logs } = cenario(() =>
    Response.json({ error: { code: 2009, message: 'Route could not be found' } }, { status: 404 })
  );

  assertEquals(await calcularDistanciaKm(ORIGEM, DESTINO, config), null);
  assertEquals(JSON.parse(logs[0]).status, 404);
});

Deno.test('200 sem rota no corpo (routes vazio ou sem distância): null', async () => {
  for (const corpo of [{ routes: [] }, { routes: [{ summary: {} }] }, {}]) {
    const { config, logs } = cenario(() => Response.json(corpo));
    assertEquals(await calcularDistanciaKm(ORIGEM, DESTINO, config), null);
    assertEquals(JSON.parse(logs[0]).motivo, 'sem_rota');
  }
});

Deno.test('sem chave: null, sem chamar o ORS', async () => {
  const { config, chamadas, logs } = cenario(() => Response.json(ROTA));

  assertEquals(await calcularDistanciaKm(ORIGEM, DESTINO, { ...config, chave: '' }), null);
  assertEquals(chamadas.length, 0);
  assertEquals(JSON.parse(logs[0]).motivo, 'sem_chave');
});

Deno.test('falha de rede: null, nunca lança', async () => {
  const { config, logs } = cenario(() => {
    throw new TypeError('error sending request');
  });

  assertEquals(await calcularDistanciaKm(ORIGEM, DESTINO, config), null);
  assertEquals(JSON.parse(logs[0]).motivo, 'rede');
});

Deno.test('200 com corpo HTML (endereço descontinuado): null, motivo "resposta_invalida"', async () => {
  const { config, logs } = cenario(() =>
    new Response('<!doctype html><html><title>Deprecated HeiGIT API URL</title></html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html' },
    })
  );

  assertEquals(await calcularDistanciaKm(ORIGEM, DESTINO, config), null);
  assertEquals(JSON.parse(logs[0]), { evento: 'rota_indisponivel', motivo: 'resposta_invalida' });
});
