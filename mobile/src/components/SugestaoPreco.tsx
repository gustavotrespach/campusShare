import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import type { EstadoSugestao } from '@/hooks/use-sugestao-preco';
import { tema } from '@/tema';
import { formatarReais } from '@/utils/dinheiro';
import {
  formatarDistancia,
  rotuloSugestao,
  TEXTO_CALCULANDO,
  TEXTO_SEM_CONSUMO,
  TEXTO_SEM_ROTA,
  textoSugestao,
} from '@/utils/sugestao-preco';

import { Aviso } from './Aviso';
import { Botao } from './Botao';

interface Props {
  estado: EstadoSugestao;
  // Mostra "Usar R$ X" só quando o campo ainda não tem esse valor
  valorJaUsado: boolean;
  aoUsar: (centavos: number) => void;
  aoCadastrarConsumo: () => void;
}

const { cores } = tema;
const TAMANHO_ICONE = 18;

// Bloco acima do campo de valor (T26): distância e custo estimado vindos do backend. Nunca impede a
// publicação: sem rota ou sem consumo, a carona sai sem teto (RN12).
export function SugestaoPreco({ estado, valorJaUsado, aoUsar, aoCadastrarConsumo }: Props) {
  if (estado.tipo === 'inativa') {
    return null;
  }

  if (estado.tipo === 'calculando') {
    return (
      <Text style={estilos.discreto} accessibilityLiveRegion="polite">
        {TEXTO_CALCULANDO}
      </Text>
    );
  }

  if (estado.tipo === 'falha' || estado.sugestao.motivo === 'ROTA_INDISPONIVEL') {
    return <Aviso tipo="info" mensagem={TEXTO_SEM_ROTA} />;
  }

  const { distanciaKm, custoEstimadoCentavos, motivo } = estado.sugestao;

  if (motivo === 'SEM_CONSUMO' || custoEstimadoCentavos === null) {
    return (
      <View style={estilos.bloco}>
        {distanciaKm !== null ? (
          <Text style={estilos.discreto}>Distância: {formatarDistancia(distanciaKm)}</Text>
        ) : null}
        {motivo === 'SEM_CONSUMO' ? (
          <Aviso
            tipo="info"
            mensagem={TEXTO_SEM_CONSUMO}
            acao={{ titulo: 'Cadastrar o consumo', onPress: aoCadastrarConsumo }}
          />
        ) : null}
      </View>
    );
  }

  return (
    <View style={[estilos.bloco, estilos.caixa]}>
      <View
        style={estilos.linha}
        accessible
        accessibilityLabel={rotuloSugestao(distanciaKm, custoEstimadoCentavos)}
      >
        <Ionicons name="navigate-outline" size={TAMANHO_ICONE} color={cores.primaria} />
        <Text style={estilos.texto}>{textoSugestao(distanciaKm, custoEstimadoCentavos)}</Text>
      </View>
      {valorJaUsado ? null : (
        <Botao
          titulo={`Usar ${formatarReais(custoEstimadoCentavos)}`}
          variante="texto"
          icone="arrow-down-outline"
          onPress={() => aoUsar(custoEstimadoCentavos)}
          estilo={estilos.usar}
        />
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  bloco: { gap: tema.espaco.x2 },
  caixa: {
    backgroundColor: cores.primariaClara,
    borderRadius: tema.raio.medio,
    padding: tema.espaco.x3,
  },
  linha: { flexDirection: 'row', alignItems: 'center', gap: tema.espaco.x2 },
  texto: { ...tema.tipografia.apoio, ...tema.numerico, color: cores.texto, flex: 1 },
  discreto: { ...tema.tipografia.legenda, color: cores.textoSecundario },
  usar: { alignSelf: 'flex-start' },
});
