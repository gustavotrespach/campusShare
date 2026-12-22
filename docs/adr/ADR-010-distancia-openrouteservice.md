# ADR-010: Distância pelo OpenRouteService

## Status
Aceito — complementa o ADR-007 (troca a fonte da distância; a fórmula e o teto continuam)

## Data
2026-12-07

## Contexto
O custo estimado (RN09) e o teto de preço (RN10, ADR-007) dependem da distância da rota de carro
entre origem e destino. O ADR-007 previa a Directions API do Google Maps, que exige uma conta de
faturamento no Google Cloud (cartão cadastrado), fora do orçamento zero do projeto. Por isso a T26
ficou fora da entrega de 26/11.

## Decisão
A distância vem do **OpenRouteService** (HeiGIT), no plano gratuito, perfil `driving-car`
(decisão do Gustavo, 07/12/2026).

- Quem chama é o backend: o módulo `supabase/functions/_shared/rota.ts`, usado pelas Edge Functions
  `sugestao-preco` (sugestão na tela) e `publicar-carona` (recalcula no servidor antes de gravar e
  aplicar o teto). O app nunca envia a distância.
- Requisição: `POST https://api.heigit.org/openrouteservice/v2/directions/driving-car` com
  `{"coordinates": [[lng, lat], [lng, lat]]}` e a chave crua no header `Authorization`; distância em
  metros em `routes[0].summary.distance`, arredondada para km com 2 casas.
- Segredo: `OPENROUTESERVICE_API_KEY` (`supabase secrets set`, cadastrado pelo Gustavo).
- Timeout de 8 s. Qualquer falha (rede, timeout, status ≠ 2xx, resposta sem rota, chave ausente)
  vira "sem distância": a sugestão responde `ROTA_INDISPONIVEL` e a carona é publicada sem
  `custo_estimado` e, portanto, sem teto (fallback, RN12). A falha nunca impede a publicação.

- Endereço: a base atual da API é `api.heigit.org/openrouteservice`. O endereço antigo
  (`api.openrouteservice.org`) foi **descontinuado**: testado com chave real em 07/12/2026, ele
  responde uma página HTML "Deprecated HeiGIT API URL" em vez de JSON (o `rota.ts` trata isso como
  "sem rota"). Torres → Porto Alegre pela base atual: 192.919,9 m.

## Alternativas consideradas
- **Directions API (Google)** — exige faturamento no Google Cloud; fora do orçamento zero.
- **Distância em linha reta × fator (ex.: 1,3)** — sem serviço externo, mas o teto ficaria impreciso
  em trajetos com desvios (litoral, serra) e seria contestável pelo motorista.
- **OSRM público (`router.project-osrm.org`)** — sem chave, mas o servidor de demonstração não tem
  garantia de uso nem limite publicado; impróprio mesmo para um MVP.

## Consequências
- Positivo: rota de carro real, sem custo e sem cartão; o teto passa a valer (RN10).
- Positivo: a chave fica só no servidor; trocar de provedor muda só o `rota.ts`.
- Negativo: depende de um serviço externo com cota diária do plano gratuito; ao estourar (ou se o
  serviço cair), a carona sai sem teto até a cota voltar.
- Negativo: o plano público traça rota de carro só até 6.000 km (a função SQL recusa distâncias
  maiores como inválidas).
