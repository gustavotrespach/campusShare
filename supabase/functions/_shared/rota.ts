// Distância de carro entre dois pontos pelo OpenRouteService (ADR-010): base do custo estimado
// (RN09) e do teto (RN10). Qualquer falha devolve null e a carona segue sem teto (fallback, RN12):
// este módulo nunca lança erro.
//
// Formato conferido na documentação oficial (giscience.github.io/openrouteservice) e no cliente
// oficial openrouteservice-py: POST .../v2/directions/driving-car com {"coordinates": [[lng, lat],
// [lng, lat]]} (ordem GeoJSON), chave crua no header Authorization (sem "Bearer"), distância em
// metros em routes[0].summary.distance; rota de carro até 6.000 km no plano público.
// Endereço: a base atual é api.heigit.org/openrouteservice. O antigo, api.openrouteservice.org, foi
// descontinuado e responde uma página HTML ("Deprecated HeiGIT API URL") em vez de JSON (testado
// com chave real em 07/12/2026); se isso voltar a acontecer, o JSON inválido vira "sem rota".

export interface Ponto {
  lat: number;
  lng: number;
}

export type LogRota = (evento: string, dados: Record<string, string | number | boolean>) => void;

export interface ConfigRota {
  // OPENROUTESERVICE_API_KEY; vazia = sem rota (o log diz "sem_chave")
  chave: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
  url?: string;
  log?: LogRota;
}

export const URL_ORS_DIRECOES = 'https://api.heigit.org/openrouteservice/v2/directions/driving-car';
export const TIMEOUT_ROTA_MS = 8000;

// Só o motivo e o status: nunca a chave nem as coordenadas
const logPadrao: LogRota = (evento, dados) => {
  console.log(JSON.stringify({ modulo: 'rota', evento, ...dados }));
};

type Registro = Record<string, unknown>;

function ehRegistro(valor: unknown): valor is Registro {
  return typeof valor === 'object' && valor !== null;
}

function metrosDaResposta(corpo: unknown): number | null {
  const rotas = ehRegistro(corpo) ? corpo.routes : null;
  const primeira: unknown = Array.isArray(rotas) ? rotas[0] : null;
  const resumo = ehRegistro(primeira) ? primeira.summary : null;
  const distancia = ehRegistro(resumo) ? resumo.distance : null;
  return typeof distancia === 'number' && Number.isFinite(distancia) && distancia > 0
    ? distancia
    : null;
}

// Quilômetros com 2 casas, ou null se a rota não estiver disponível
export async function calcularDistanciaKm(
  origem: Ponto,
  destino: Ponto,
  config: ConfigRota,
): Promise<number | null> {
  const log = config.log ?? logPadrao;
  if (!config.chave) {
    log('rota_indisponivel', { motivo: 'sem_chave' });
    return null;
  }
  const buscar = config.fetch ?? fetch;
  let resposta: Response;
  try {
    resposta = await buscar(config.url ?? URL_ORS_DIRECOES, {
      method: 'POST',
      headers: {
        Authorization: config.chave,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ coordinates: [[origem.lng, origem.lat], [destino.lng, destino.lat]] }),
      signal: AbortSignal.timeout(config.timeoutMs ?? TIMEOUT_ROTA_MS),
    });
  } catch (erro) {
    const timeout = erro instanceof DOMException &&
      (erro.name === 'TimeoutError' || erro.name === 'AbortError');
    log('rota_indisponivel', { motivo: timeout ? 'timeout' : 'rede' });
    return null;
  }
  if (!resposta.ok) {
    // 400/404 (sem rota entre os pontos, ex.: código 2009), 401/403 (chave), 429 (cota), 5xx
    await resposta.body?.cancel();
    log('rota_indisponivel', { motivo: 'http', status: resposta.status });
    return null;
  }
  let corpo: unknown;
  try {
    corpo = await resposta.json();
  } catch {
    log('rota_indisponivel', { motivo: 'resposta_invalida' });
    return null;
  }
  const metros = metrosDaResposta(corpo);
  if (metros === null) {
    log('rota_indisponivel', { motivo: 'sem_rota' });
    return null;
  }
  return Math.round(metros / 10) / 100;
}
