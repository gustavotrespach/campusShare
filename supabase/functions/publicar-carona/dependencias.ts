// Liga o handler aos serviços reais: Supabase (Auth e RPC com service_role) e OpenRouteService.
// Separado do handler para os testes trocarem só o fetch.
import { calcularDistanciaKm, type ConfigRota } from '../_shared/rota.ts';
import { chamarRpc, type ConfigSupabase, usuarioDoToken } from '../_shared/supabase-rest.ts';

import type { Dependencias, Log } from './handler.ts';

export const logPadrao: Log = (evento, dados) => {
  console.log(JSON.stringify({ funcao: 'publicar-carona', evento, ...dados }));
};

export function criarDependencias(config: {
  supabase: ConfigSupabase;
  rota: ConfigRota;
  log?: Log;
  origensCors?: string[];
}): Dependencias {
  return {
    usuarioDoToken: (token) => usuarioDoToken(config.supabase, token),
    calcularDistanciaKm: (origem, destino) => calcularDistanciaKm(origem, destino, config.rota),
    publicarCarona: async (carona) => {
      const id = await chamarRpc(config.supabase, 'publicar_carona', {
        p_id_motorista: carona.idMotorista,
        p_id_veiculo: carona.idVeiculo,
        p_origem: carona.origem,
        p_origem_lat: carona.origemLat,
        p_origem_lng: carona.origemLng,
        p_destino: carona.destino,
        p_destino_lat: carona.destinoLat,
        p_destino_lng: carona.destinoLng,
        p_data_hora_partida: carona.dataHoraPartida,
        p_vagas_ofertadas: carona.vagasOfertadas,
        p_custo_total: carona.custoTotal,
        p_tolerancia_min: carona.toleranciaMin,
        p_somente_mulheres: carona.somenteMulheres,
        p_distancia_km: carona.distanciaKm,
      });
      if (typeof id !== 'string') {
        throw new Error('publicar_carona devolveu um formato inesperado');
      }
      return id;
    },
    log: config.log ?? logPadrao,
    origensCors: config.origensCors,
  };
}
