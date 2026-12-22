// Liga o handler aos serviços reais: Supabase (Auth, tabela veiculo e RPC com service_role) e
// OpenRouteService. Separado do handler para os testes trocarem só o fetch.
import { calcularDistanciaKm, type ConfigRota } from '../_shared/rota.ts';
import {
  chamarRpc,
  type ConfigSupabase,
  consultarTabela,
  usuarioDoToken,
} from '../_shared/supabase-rest.ts';

import type { Dependencias, Log } from './handler.ts';

// Valores em reais (numeric) chegam como número pelo PostgREST
function numeroOuNulo(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null;
}

export const logPadrao: Log = (evento, dados) => {
  console.log(JSON.stringify({ funcao: 'sugestao-preco', evento, ...dados }));
};

export function criarDependencias(config: {
  supabase: ConfigSupabase;
  rota: ConfigRota;
  log?: Log;
  origensCors?: string[];
}): Dependencias {
  return {
    usuarioDoToken: (token) => usuarioDoToken(config.supabase, token),
    veiculoDoMotorista: async (idVeiculo, idMotorista) => {
      const linhas = await consultarTabela(
        config.supabase,
        `veiculo?select=consumo_kml&id_veiculo=eq.${encodeURIComponent(idVeiculo)}` +
          `&id_motorista=eq.${encodeURIComponent(idMotorista)}`,
      );
      const linha: unknown = Array.isArray(linhas) ? linhas[0] : null;
      if (typeof linha !== 'object' || linha === null) {
        return null;
      }
      return { consumoKml: numeroOuNulo((linha as Record<string, unknown>).consumo_kml) };
    },
    calcularDistanciaKm: (origem, destino) => calcularDistanciaKm(origem, destino, config.rota),
    calcularCustoEstimado: async (idVeiculo, distanciaKm) =>
      numeroOuNulo(
        await chamarRpc(config.supabase, 'calcular_custo_estimado', {
          p_id_veiculo: idVeiculo,
          p_distancia_km: distanciaKm,
        }),
      ),
    log: config.log ?? logPadrao,
    origensCors: config.origensCors,
  };
}
