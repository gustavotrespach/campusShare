import { criarDependencias } from './dependencias.ts';
import { criarHandler } from './handler.ts';

// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são injetadas pelo runtime das Edge Functions.
// OPENROUTESERVICE_API_KEY: chave do OpenRouteService (supabase/functions/.env no local,
// `supabase secrets set` no remoto). Sem ela, a sugestão sai sem distância (ROTA_INDISPONIVEL).
const handler = criarHandler(
  criarDependencias({
    supabase: {
      url: Deno.env.get('SUPABASE_URL') ?? '',
      chaveServico: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    },
    rota: { chave: Deno.env.get('OPENROUTESERVICE_API_KEY') ?? '' },
  }),
);

Deno.serve(handler);
