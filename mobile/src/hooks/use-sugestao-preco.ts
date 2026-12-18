import { useEffect, useRef, useState } from 'react';

import { sugerirPreco, type SugestaoPreco } from '@/services/sugestao-preco';
import type { Local } from '@/utils/pontos';

// Estado do bloco de sugestão na tela "Oferecer carona" (T26)
export type EstadoSugestao =
  | { tipo: 'inativa' }
  | { tipo: 'calculando' }
  | { tipo: 'pronta'; sugestao: SugestaoPreco }
  // Rede, 5xx, timeout, veículo não encontrado: a tela publica sem sugestão (RN12)
  | { tipo: 'falha' };

export const ESPERA_SUGESTAO_MS = 500;

interface Entrada {
  idVeiculo: string | null;
  // Muda quando o motorista cadastra o consumo e volta: a sugestão é pedida de novo
  consumoKml: number | null;
  origem: Local | null;
  destino: Local | null;
}

// A combinação que define a sugestão: o veículo e as coordenadas (a descrição do local não muda
// a rota, então editar o texto não consulta de novo)
function chaveDaEntrada({ idVeiculo, consumoKml, origem, destino }: Entrada): string | null {
  if (!idVeiculo || !origem || !destino) {
    return null;
  }
  return [
    idVeiculo,
    consumoKml ?? 'sem-consumo',
    origem.latitude,
    origem.longitude,
    destino.latitude,
    destino.longitude,
  ].join('|');
}

// Consulta a sugestao-preco quando veículo, origem ou destino mudam, depois de 500 ms sem mudança.
// Uma resposta só vale para a combinação que a pediu: se o motorista trocou o destino no meio do
// caminho, a resposta antiga é descartada. `aoReceber` roda quando chega uma sugestão válida.
export function useSugestaoPreco(
  entrada: Entrada,
  aoReceber?: (sugestao: SugestaoPreco) => void,
): EstadoSugestao {
  const chave = chaveDaEntrada(entrada);
  const [resultado, setResultado] = useState<{ chave: string; estado: EstadoSugestao } | null>(
    null,
  );
  const ultimaChave = useRef<string | null>(null);
  const aoReceberRef = useRef(aoReceber);
  const entradaRef = useRef(entrada);

  useEffect(() => {
    aoReceberRef.current = aoReceber;
    entradaRef.current = entrada;
  });

  useEffect(() => {
    ultimaChave.current = chave;
    if (chave === null) {
      return undefined;
    }
    const temporizador = setTimeout(() => {
      const { idVeiculo, origem, destino } = entradaRef.current;
      if (!idVeiculo || !origem || !destino) {
        return;
      }
      const consultar = async () => {
        let estado: EstadoSugestao;
        try {
          estado = { tipo: 'pronta', sugestao: await sugerirPreco({ idVeiculo, origem, destino }) };
        } catch {
          estado = { tipo: 'falha' };
        }
        // Resposta de uma combinação que já mudou: descartada
        if (ultimaChave.current !== chave) {
          return;
        }
        setResultado({ chave, estado });
        if (estado.tipo === 'pronta') {
          aoReceberRef.current?.(estado.sugestao);
        }
      };
      void consultar();
    }, ESPERA_SUGESTAO_MS);
    return () => clearTimeout(temporizador);
  }, [chave]);

  if (chave === null) {
    return { tipo: 'inativa' };
  }
  // Enquanto espera os 500 ms ou a resposta, a combinação atual ainda não tem resultado
  return resultado?.chave === chave ? resultado.estado : { tipo: 'calculando' };
}
