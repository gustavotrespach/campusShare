// Textos da sugestão de preço na tela "Oferecer carona" (T26). Só exibição: a distância e o custo
// vêm do backend, e o teto é aplicado por ele na publicação (ADR-007, ADR-005).
import { formatarReais } from './dinheiro';

export const AJUDA_RATEIO =
  'O valor é dividido entre você e os passageiros; o valor por passageiro aparece no detalhe da carona depois de publicar.';

// "192,9 km" (1 casa, milhar com ponto)
export function formatarDistancia(km: number): string {
  const [inteiro, decimal] = km.toFixed(1).split('.');
  return `${(inteiro ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${decimal ?? '0'} km`;
}

// Texto do campo de valor a partir dos centavos: "89,90" (o rótulo do campo já diz R$)
export function textoDoValor(centavos: number): string {
  return formatarReais(centavos).replace(/^R\$\s/, '');
}

// Leitor de tela: "192,9 quilômetros"
export function distanciaFalada(km: number): string {
  return formatarDistancia(km).replace(/ km$/, ' quilômetros');
}

// Leitor de tela: "89 reais e 90 centavos", "1 real", "50 centavos"
export function reaisFalados(centavos: number): string {
  const reais = Math.floor(centavos / 100);
  const resto = Math.round(centavos % 100);
  const partes: string[] = [];
  if (reais > 0) {
    partes.push(reais === 1 ? '1 real' : `${reais} reais`);
  }
  if (resto > 0 || reais === 0) {
    partes.push(resto === 1 ? '1 centavo' : `${resto} centavos`);
  }
  return partes.join(' e ');
}

// "Distância: 192,9 km · Custo estimado: R$ 89,90"
export function textoSugestao(distanciaKm: number | null, custoCentavos: number | null): string {
  const partes: string[] = [];
  if (distanciaKm !== null) {
    partes.push(`Distância: ${formatarDistancia(distanciaKm)}`);
  }
  if (custoCentavos !== null) {
    partes.push(`Custo estimado: ${formatarReais(custoCentavos)}`);
  }
  return partes.join(' · ');
}

// "Distância 192,9 quilômetros, custo estimado 89 reais e 90 centavos"
export function rotuloSugestao(distanciaKm: number | null, custoCentavos: number | null): string {
  const partes: string[] = [];
  if (distanciaKm !== null) {
    partes.push(`Distância ${distanciaFalada(distanciaKm)}`);
  }
  if (custoCentavos !== null) {
    partes.push(`custo estimado ${reaisFalados(custoCentavos)}`);
  }
  return partes.join(', ');
}

// Ajuda do campo de valor: o máximo (quando há custo estimado) e a explicação do rateio
export function ajudaDoCusto(maximoCentavos: number | null): string {
  return maximoCentavos === null
    ? AJUDA_RATEIO
    : `Máximo para esta viagem: ${formatarReais(maximoCentavos)}. ${AJUDA_RATEIO}`;
}

export const TEXTO_CALCULANDO = 'Calculando a distância…';
export const TEXTO_SEM_CONSUMO =
  'Cadastre o consumo do carro (km/l) para ver a sugestão e o valor máximo.';
export const TEXTO_SEM_ROTA =
  'Não foi possível calcular a rota agora. Você pode publicar com o valor que achar justo.';
