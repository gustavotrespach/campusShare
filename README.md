# CampusShare

App de caronas universitárias para Android e iOS. Só alunos com e-mail institucional verificado entram, e o valor da viagem é rateado e pago dentro do app, sem acerto em dinheiro entre motorista e passageiro.

> Projeto da disciplina **Projeto de Desenvolvimento de Negócios** — ADS · ULBRA Campus Torres · 2026/2
> Squad: Ryan Lopes · Kauã Aguiar · Gustavo Trespach

## Funcionalidades do MVP

- Cadastro restrito ao domínio `@rede.ulbra.br`, com confirmação por e-mail
- Login com Supabase Auth (sessão JWT)
- Cadastro de veículo e publicação de carona com horário exato de partida
- Sugestão de preço pela distância da rota (OpenRouteService) e o consumo do carro, com teto: o valor nunca passa do custo estimado
- Busca de caronas por proximidade, com filtro "somente mulheres"
- Reserva de vaga com cálculo automático do rateio
- Pagamento via Pix (sandbox Mercado Pago)
- Notificação de reserva e de cancelamento (dentro do app: sininho no Início; push é o próximo passo)
- Avaliação mútua após a viagem

## Stack

React Native + Expo (TypeScript) · Supabase (Auth, PostgreSQL + RLS, funções SQL/RPC, Edge Functions em Deno/TypeScript, pg_cron) · Expo EAS Build

Não há servidor próprio (Node.js/Express): o backend é o projeto Supabase — ver [ADR-009](docs/adr/ADR-009-backend-supabase.md).

## Como instalar a demo

A demo da AP2 usa o **Supabase remoto** e não precisa do computador de ninguém ligado. Roteiro da apresentação em [`docs/DEMO.md`](docs/DEMO.md).

### iPhone — Expo Go + EAS Update

Sem conta Apple Developer não há build instalável de iOS: o app abre dentro do **Expo Go**.

1. Instale o **Expo Go** pela App Store (versão do **SDK 58**; o app foi migrado do SDK 57 na T34, versão 1.1.0).
2. Abra o update publicado no canal `preview`:
   - pela página do update no expo.dev → botão **Preview** → leia o QR com a câmera:
     [update de 25/11 (SDK 58, versão 1.2.0, T29 notificações)](https://expo.dev/accounts/trespaco/projects/campusshare/updates/10a6add2-5627-46b1-aada-c521dc81f3eb);
   - ou abra no iPhone o link `exp://u.expo.dev/248fc581-4de3-436c-a33e-749b0be9f49b/group/10a6add2-5627-46b1-aada-c521dc81f3eb`
     ([QR do mesmo link](https://qr.expo.dev/eas-update?slug=exp&projectId=248fc581-4de3-436c-a33e-749b0be9f49b&groupId=10a6add2-5627-46b1-aada-c521dc81f3eb)).
3. Depois da primeira vez, o app aparece na lista de recentes do Expo Go.

Cada `eas update` gera um grupo novo: depois de publicar de novo, use o link do update mais recente em [Updates](https://expo.dev/accounts/trespaco/projects/campusshare/updates).

### Android — APK

1. No celular, baixe o APK atual, da release **v1.2.0** (SDK 58, com a foto de perfil, link permanente):
   <https://github.com/gustavotrespach/campusShare/releases/download/v1.2.0/CampusShare-1.2.0.apk>
   ([página da release](https://github.com/gustavotrespach/campusShare/releases/tag/v1.2.0)).
2. Permita a instalação de apps de fonte desconhecida quando o Android pedir. Quem tem a 1.0.0 ou a 1.1.0 pode instalar a 1.2.0 por cima (mesma assinatura, `versionCode` maior).
3. O APK é do canal `preview`: ao abrir, ele baixa o update mais recente desse canal para o `runtimeVersion` dele (1.2.0).

A release **v1.1.0** (SDK 58) é a anterior, **sem a foto de perfil**: o APK dela tem `runtimeVersion` 1.1.0 e
fica no último update desse runtime (T43, nova tela inicial), porque a foto usa módulos nativos que ele não
tem: <https://github.com/gustavotrespach/campusShare/releases/download/v1.1.0/CampusShare-1.1.0.apk>.

A release **v1.0.0** (SDK 57) é a versão entregue na TD de deploy e continua disponível sem mudança:
<https://github.com/gustavotrespach/campusShare/releases/download/v1.0.0/CampusShare-1.0.0.apk>. Ela tem `runtimeVersion` 1.0.0 e não recebe os updates do SDK 58.

Links, variáveis e checklist da publicação: [`docs/DEPLOY.md`](docs/DEPLOY.md).

### Publicar de novo (Gustavo)

```bash
cd mobile
npx eas-cli update --channel preview --environment preview --message "<o que mudou>"   # iPhone e APK
npx eas-cli build --platform android --profile preview                               # só com dependência nativa nova, plugin do app.json ou nova version
```

Ao trocar de SDK, suba a `version` no `mobile/app.json` (e o `android.versionCode`) **antes** do `eas update`: o `runtimeVersion` segue a `version`, e é isso que impede um update de SDK novo de chegar a um APK antigo.

O app da demo aponta para o remoto pelas variáveis `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` do ambiente `preview` do EAS (`npx eas-cli env:list --environment preview`). O `mobile/.env` local é ignorado pelo `eas update --environment`.

## Pré-requisitos

- Node.js 20 LTS e npm (somente para o app Expo)
- [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) (`brew install supabase/tap/supabase`)
- Docker Desktop (para rodar o Supabase localmente)
- Conta no Supabase
- App **Expo Go** no celular
- Chaves: Google Maps, Resend (SMTP) e Mercado Pago (sandbox)

## Como rodar

```bash
git clone <url-do-repositorio>
cd campusshare

# Backend (Supabase local)
supabase start                          # sobe Postgres, Auth, Edge Runtime e o Studio (Docker)
supabase db reset                       # aplica migrations + seed.sql
cp supabase/functions/.env.example supabase/functions/.env   # segredos das Edge Functions
supabase functions serve                # http://localhost:54321/functions/v1/health

# App (em outro terminal)
cd mobile
npm install
cp .env.example .env        # URL e anon key exibidas pelo `supabase start`
npx expo start              # leia o QR code com o Expo Go
```

E-mails enviados pelo Auth local (confirmação de cadastro) aparecem no Mailpit: `http://localhost:54324`.

## Variáveis de ambiente

| Variável | Onde | Descrição |
|---|---|---|
| `OPENROUTESERVICE_API_KEY` | Edge Functions | OpenRouteService: distância da rota de carro para o custo estimado e o teto (T26, ADR-010) |
| `MERCADO_PAGO_ACCESS_TOKEN` | Edge Functions | Mercado Pago (sandbox) |
| `MERCADO_PAGO_WEBHOOK_SECRET` | Edge Functions | Validação da assinatura do webhook |
| `EXPO_ACCESS_TOKEN` | Edge Functions | Envio de push pela Expo (opcional) |
| `EXPO_PUBLIC_SUPABASE_URL` | mobile | URL do projeto Supabase |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | mobile | Chave pública (anon/publishable) — a proteção vem da RLS |
| `EXPO_PUBLIC_GOOGLE_MAPS_KEY` | mobile | Exibição do mapa |

- `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` são injetadas automaticamente nas Edge Functions.
- Em produção, os segredos das Edge Functions são definidos com `supabase secrets set`.
- O SMTP do Resend é configurado no Supabase Auth (painel → Authentication → SMTP), não em variável do app.

## CI e deploy

Todo PR roda os checks **`banco`**, **`edge-functions`** e **`app`** (GitHub Actions, `.github/workflows/ci.yml`). O merge na `main` (release `develop` → `main`) publica migrations e Edge Functions no projeto Supabase remoto (`.github/workflows/deploy.yml`). Detalhes, release e reexecução em `docs/architecture.md` → "CI e deploy"; segredos em `docs/SECURITY.md`.

## Documentação

| Arquivo | Para quê |
|---|---|
| [AGENTS.md](AGENTS.md) | Regras do projeto para pessoas e agentes de IA |
| [SPEC.md](SPEC.md) | Especificação funcional |
| [TASKS.md](TASKS.md) | Backlog técnico por sprint |
| [MEMORY.md](MEMORY.md) | Diário de bordo e estado atual |
| [docs/architecture.md](docs/architecture.md) | Arquitetura e fluxos |
| [docs/adr/](docs/adr/) | Decisões de arquitetura |
| [docs/DATABASE.md](docs/DATABASE.md) | Modelo de dados e RLS |
| [docs/API.md](docs/API.md) | Contratos do backend (tabelas, RPC, Edge Functions) |
| [docs/CONVENTIONS.md](docs/CONVENTIONS.md) | Padrão de código e Git |
| [docs/SECURITY.md](docs/SECURITY.md) | Segurança |
| [docs/CONTEXT.md](docs/CONTEXT.md) | Negócio e glossário |

## Contribuindo

Branches `feature/<ID-da-tarefa>-<resumo>` a partir de `develop`, commits no padrão Conventional Commits e Pull Request revisado por outro membro. Detalhes em [docs/CONVENTIONS.md](docs/CONVENTIONS.md).
