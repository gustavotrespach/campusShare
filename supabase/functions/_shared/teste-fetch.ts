// Apoio dos testes das Edge Functions: um fetch falso que responde por sufixo da URL e guarda as
// chamadas. Sem rede e sem permissões (o CI roda `deno test` puro).
export interface Chamada {
  url: string;
  metodo: string;
  cabecalhos: Headers;
  corpo: unknown;
}

export type Rota = (chamada: Chamada, sinal: AbortSignal | null) => Response | Promise<Response>;

export function fetchPorRotas(rotas: Record<string, Rota>) {
  const chamadas: Chamada[] = [];
  const buscar = async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = String(entrada);
    const chamada: Chamada = {
      url,
      metodo: init?.method ?? 'GET',
      cabecalhos: new Headers(init?.headers),
      corpo: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    };
    chamadas.push(chamada);
    const chave = Object.keys(rotas).find((trecho) => url.includes(trecho));
    const rota = chave ? rotas[chave] : undefined;
    if (!rota) {
      throw new Error(`rota não simulada: ${url}`);
    }
    return await rota(chamada, init?.signal ?? null);
  };
  const chamou = (trecho: string) => chamadas.filter((c) => c.url.includes(trecho));
  return { buscar, chamadas, chamou };
}

export function requisicaoJson(
  url: string,
  corpo: unknown,
  jwt: string | null,
  metodo = 'POST',
): Request {
  const cabecalhos: Record<string, string> = { 'Content-Type': 'application/json' };
  if (jwt) {
    cabecalhos.Authorization = `Bearer ${jwt}`;
  }
  return new Request(url, {
    method: metodo,
    headers: cabecalhos,
    body: metodo === 'POST' ? JSON.stringify(corpo) : undefined,
  });
}
