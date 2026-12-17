# Deploy público — CampusShare (T33)

> Publicação do MVP para acesso por link público, sem segredos no repositório. Estado de 12/11/2026, atualizado com a versão 1.1.0 (SDK 58, T34), com as correções pós-deploy (T35, 17/11), com a navegação após "Sair" (T37, 17/11), com a migração do backend para o projeto Supabase novo (T36, 18/11), com a identidade visual das telas restantes e a busca de local (T39 e T40, 19/11), com a expiração de reservas (T24, 23/11), com os cancelamentos e as listas legíveis (T28 e T41, 24/11) com a foto de perfil e a versão 1.2.0 (T44, 24/11) e com as notificações dentro do app (T29, 25/11).

## Links

| O quê | Link |
|---|---|
| APK Android atual — v1.2.0, SDK 58, com a foto de perfil (permanente) | <https://github.com/gustavotrespach/campusShare/releases/download/v1.2.0/CampusShare-1.2.0.apk> |
| Página da release v1.2.0 | <https://github.com/gustavotrespach/campusShare/releases/tag/v1.2.0> |
| APK v1.1.0, SDK 58 — anterior, **sem a foto de perfil** (runtime 1.1.0, fica no update da T43) | <https://github.com/gustavotrespach/campusShare/releases/download/v1.1.0/CampusShare-1.1.0.apk> |
| Página da release v1.1.0 | <https://github.com/gustavotrespach/campusShare/releases/tag/v1.1.0> |
| APK v1.0.0, SDK 57 — versão entregue na TD de deploy (aponta para o backend antigo, inativo desde a T36) | <https://github.com/gustavotrespach/campusShare/releases/download/v1.0.0/CampusShare-1.0.0.apk> |
| Página da release v1.0.0 | <https://github.com/gustavotrespach/campusShare/releases/tag/v1.0.0> |
| App iPhone (Expo Go SDK 58) | `exp://u.expo.dev/248fc581-4de3-436c-a33e-749b0be9f49b/group/10a6add2-5627-46b1-aada-c521dc81f3eb` — [QR](https://qr.expo.dev/eas-update?slug=exp&projectId=248fc581-4de3-436c-a33e-749b0be9f49b&groupId=10a6add2-5627-46b1-aada-c521dc81f3eb) · [página do update](https://expo.dev/accounts/trespaco/projects/campusshare/updates/10a6add2-5627-46b1-aada-c521dc81f3eb) |
| Backend (Supabase, projeto `cofhvybajjzczrbojttv`, região São Paulo, desde a T36) | <https://cofhvybajjzczrbojttv.supabase.co> — `GET /functions/v1/health` → `{"status":"ok"}` |
| Webhook do Mercado Pago (aba Teste da aplicação CampusShare e aplicação do vendedor de teste; ver Observações) | `https://cofhvybajjzczrbojttv.supabase.co/functions/v1/webhook-mercado-pago` |
| Repositório | <https://github.com/gustavotrespach/campusShare> |

**A versão atual é a v1.2.0** (T44, foto de perfil). O APK v1.1.0 continua baixável e funcionando, sem a foto (runtime 1.1.0, último update: T43). O APK v1.0.0 continua baixável, mas o update dele (runtime 1.0.0, de 18/10) aponta para o projeto Supabase antigo (`yqovnmlrbpkgwzmlnncb`), que ficou sem uso desde a migração da T36 e pausa sozinho: o login nele deixa de funcionar.

O link de artefato do EAS expira (o do APK de 18/10 deixou de funcionar em 01/11); por isso o APK fica anexado à release do GitHub.

## Onde cada parte roda

| Parte | Plataforma | Como é publicada |
|---|---|---|
| App Android | EAS Build (perfil `preview`, APK) + GitHub Releases | `npx eas-cli build -p android --profile preview` e upload na release |
| App iPhone | Expo Go + EAS Update (canal `preview`) | `npx eas-cli update --channel preview --environment preview`; SDK 58 desde a versão 1.1.0 (T34); runtime 1.2.0 desde a T44 |
| Banco, Auth, RLS e funções SQL | Supabase (free) | workflow **Deploy** a cada merge na `main` (`db push`) |
| Edge Functions | Supabase Edge Functions | workflow **Deploy** (`functions deploy`) |
| Projeto ativo | GitHub Actions | workflow **Manter ativo** a cada 3 dias (o free pausa após ~7 dias sem uso) |

## Variáveis e segredos

| Onde | Nomes | Observação |
|---|---|---|
| EAS, ambiente `preview` | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Públicas por natureza (vão no app); o acesso é limitado pela RLS |
| Supabase secrets (Edge Functions) | `MERCADO_PAGO_ACCESS_TOKEN`, `MERCADO_PAGO_WEBHOOK_SECRET`, `OPENROUTESERVICE_API_KEY` (T26: cadastrar antes da release) | `SUPABASE_*` são injetadas pelo próprio Supabase |
| GitHub Actions secrets | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_ID` | Usadas pelo Deploy e pelo Manter ativo |
| Supabase Auth (SMTP) | chave do Resend | Enviada por `supabase config push`, fora do GitHub |

No repositório só existem os modelos `mobile/.env.example` e `supabase/functions/.env.example`, sem valores. A `service_role` não aparece no app.

## Checklist de publicação (12/11/2026)

- [x] Build de produção sem erros (EAS Build Android, perfil `preview`)
- [x] Variáveis de ambiente cadastradas na plataforma (EAS `preview`, Supabase secrets, GitHub secrets)
- [x] Nenhum segredo no repositório: histórico completo varrido (`.env` reais nunca commitados; nenhum padrão de chave do Mercado Pago, Resend, `service_role`/`sb_secret_`, GitHub ou Google)
- [x] HTTPS ativo (Supabase, GitHub Releases e expo.dev só respondem em HTTPS)
- [x] Link testado em aba anônima, fora da máquina de quem fez o deploy (Android de outra pessoa: APK baixado, instalado e login no Supabase de produção)

## Atualização 1.1.0 (T34, 12/11/2026)

- [x] App migrado para o Expo SDK 58 (`expo-doctor` 20/20, lint, typecheck e testes verdes) e testado no iPhone pelo Expo Go SDK 58
- [x] EAS Update publicado com runtime 1.1.0; runtime 1.0.0 conferido com o update antigo
- [x] APK 1.1.0 (versionCode 2, mesma keystore) anexado à release `v1.1.0`; release `v1.0.0` intacta
- [x] Os dois links de APK respondem 200

## Correções pós-deploy (T35, 17/11/2026)

- [x] `exps://**` na allowlist de redirect do Auth remoto (`supabase config push` do Gustavo; o Auth foi aplicado, e a etapa de Storage terminou com 402, sem alterar nada: ver Observações)
- [x] EAS Update da `main` com runtime 1.1.0 (grupo `9733805e-ebe6-41ff-bb63-dbf9f4f67ee0`, logout sem internet); runtime 1.0.0 conferido com o update de 18/10
- [x] Testado no iPhone (Expo Go SDK 58): "Sair" apaga a sessão com e sem internet (ao reabrir, abre no login)
- [x] Bug: depois do "Sair" aparecia a tela "Unmatched Route — Page could not be found" em vez do login (corrigido na T37, abaixo)

## Navegação após "Sair" (T37, 17/11/2026)

- [x] Causa: sem sessão, o guard do Expo Router 58 mandava para `"/(publico)"`, grupo sem `index`; corrigido com `redirectTo` nos `Stack.Protected` do `app/_layout.tsx`, com teste automatizado
- [x] EAS Update da `main` com runtime 1.1.0 (grupo `b9a904a8-3a58-453d-8ebb-f03b6fffb650`); runtime 1.0.0 conferido com o update de 18/10
- [x] Testado no iPhone pelo link público (Expo Go SDK 58, sem o Mac): "Sair" com Wi-Fi, "Sair" em modo avião e reabrir deslogado levam ao login

## Migração do backend (T36, 18/11/2026)

- [x] Projeto novo `cofhvybajjzczrbojttv` com as 12 migrations e as 3 Edge Functions pelo workflow **Deploy** (release #56); sem login, `health` responde 200, `reservar-vaga` 401 e `webhook-mercado-pago` 401 (`ASSINATURA_INVALIDA`)
- [x] Auth (hook de domínio, SMTP do Resend, `exps://**`) aplicado por `config push` do Gustavo, com `config diff` zerado; segredos do Mercado Pago cadastrados; webhook apontando para o projeto novo (notificação assinada: 200 com a assinatura certa, 401 com a errada)
- [x] Variáveis do EAS `preview` com a URL e a chave publicável novas; EAS Update da `main` (`7664eac`) com runtime 1.1.0, grupo `9a0e79e7-753c-4bba-93db-7df6bdeba244`, com só a URL nova no bundle (iOS e Android); runtime 1.0.0 conferido com o update de 18/10
- [x] Testado pelo Gustavo no iPhone pelo link público: login com a segunda conta, cadastro de veículo, publicação de carona, "Sair", login com a conta dele, reserva, Pix e confirmação automática pelo webhook em menos de 2 minutos
- [x] APK 1.1.0 (versionCode 3) gerado com o backend novo, substituído na release v1.1.0 com o mesmo link (T38, 19/11)
- [ ] Teste do APK 1.1.0 (versionCode 3) num Android real: login e "Caronas próximas" na primeira abertura

## Identidade visual e busca de local (T39 e T40, 19/11/2026)

- [x] T39 (identidade visual nas telas 2, 3, 4, 7, 10, 11, 12 e 13) e T40 (barra de busca de local na tela inicial) conferidas pelo Gustavo no iPhone pelo `npx expo start`
- [x] Release `develop` → `main` (#61) com o workflow **Deploy** verde: nenhuma migration nova ("Remote database is up to date"), Edge Functions sem mudança, `health` 200
- [x] EAS Update da `main` (`2184a13`) com runtime 1.1.0, grupo `21b7442c-8b4d-486e-9c33-fa9442a3d38f`; bundles de iOS e Android com a URL do projeto `cofhvybajjzczrbojttv` e sem a do antigo (conferidos pelo hash do manifesto publicado); runtime 1.0.0 conferido com o update de 18/10

## Cancelamentos e listas legíveis (T28 e T41, 24/11/2026)

- [x] T28 (cancelar reserva e carona, tela "Minhas caronas") conferida pelo Gustavo no iPhone contra o remoto (testes 1 a 6) e pagamentos conferidos no painel do Mercado Pago; T41 (seções "Próximas"/"Anteriores", card "Para …", selo "Já partiu") conferida no iPhone
- [x] Releases #68 (T28, com a migration `20261123225328_cancelamentos` aplicada pelo Deploy) e #70 (T41, sem migration); RPCs `cancelar_reserva` e `cancelar_carona` existem no remoto (401 `42501` sem sessão); `health` 200
- [x] Um único EAS Update da `main` (`2bc2040`) com runtime 1.1.0, grupo `57d1e8e7-f9a2-4173-bc48-1f9523c95275`; bundles de iOS e Android iguais aos publicados (hash do manifesto), com a URL do projeto `cofhvybajjzczrbojttv` e sem a do antigo; runtime 1.0.0 conferido com o update de 18/10

## Conclusão, avaliações e nota do motorista (T30 e T42, 24/11/2026)

- [x] T30 (concluir carona, avaliar nos dois sentidos, médias no Perfil e no detalhe da carona) conferida pelo Gustavo no iPhone contra o remoto (testes 1 a 5); T42 ("★ 4,0" no card de "Minhas reservas" e "Motorista: <nome> · ★ 4,0 · 1 avaliação" na tela da reserva) conferida no iPhone
- [x] Releases #74 (T30, com a migration `20261124011419_concluir_avaliar` e o job `concluir-caronas`) e #76 (T42, com a `20261124022435_nota_motorista_reservas`) com o Deploy verde: 16 migrations local = remoto, Edge Functions sem mudança, `health` 200; `minhas_reservas` responde 401 `42501` sem sessão (função inexistente: 404 `PGRST202`)
- [x] Um único EAS Update da `main` (`66d39a5`) com runtime 1.1.0, grupo `e789c369-9e56-4efd-909a-f4a33ac9379c`; bundles de iOS e Android iguais aos publicados (hash do manifesto), com a URL do projeto `cofhvybajjzczrbojttv` e sem a do antigo; runtime 1.0.0 conferido com o update de 18/10

## Nova tela inicial (T43, 24/11/2026)

- [x] T43 ("Sua próxima viagem", caronas por dia, card com a nota do motorista e estado vazio com uma ação só) conferida pelo Gustavo no iPhone; o ajuste do estado vazio (#80: "Buscar em outro lugar" como ação única e espaço para o botão flutuante) entrou antes da release
- [x] Release #79 (#78 + #80) com o Deploy verde: `db push` aplicou só a `20261124182900_nota_motorista_busca`, 17 migrations local = remoto, Edge Functions sem mudança, `health` 200; `buscar_caronas` responde 401 `42501` sem sessão (função inexistente: 404 `PGRST202`)
- [x] EAS Update da `main` (`d88872a`) com runtime 1.1.0, grupo `be837916-86a9-407e-874a-6630a8e3a431`; bundles de iOS e Android iguais aos publicados (hash do manifesto), com a URL do projeto `cofhvybajjzczrbojttv` e sem a do antigo; runtime 1.0.0 conferido com o update de 18/10

## Foto de perfil e versão 1.2.0 (T44, 24/11/2026)

- **A partir da T44 o runtime é 1.2.0.** A foto de perfil usa módulos nativos novos (`expo-image-picker` e `expo-image-manipulator`) que não existem no APK 1.1.0; por isso a `version` subiu para 1.2.0 (`android.versionCode` 4) e, com a policy `appVersion`, todo EAS Update a partir daqui sai com runtime 1.2.0. O **APK 1.1.0 fica sem a foto**: continua recebendo só os updates de runtime 1.1.0 (o último é o da T43, grupo `be837916`), e quem quiser a foto instala o APK 1.2.0 (FASE 40). O Expo Go do iPhone abre o update 1.2.0 normalmente (os dois módulos vêm no Expo Go).
- [x] Release #84 (#82 + #83) com o Deploy verde: `db push` aplicou a `20261124193537_foto_perfil` (bucket `fotos-perfil` e as 4 políticas em `storage.objects` criados sem erro), 18 migrations local = remoto, Edge Functions sem mudança, `health` 200. Sem sessão: `definir_foto_perfil` e `remover_foto_perfil` → 401 `42501` (função inexistente: 404 `PGRST202`); `GET /storage/v1/object/authenticated/fotos-perfil/x.jpg` → `NoSuchKey` ("Object not found"), contra `NoSuchBucket` ("Bucket not found") num bucket inexistente: o bucket existe
- [x] Conferida pelo Gustavo no iPhone (`npx expo start`, conta de teste): alterar foto, troca sem a foto antiga em cache, foto no cabeçalho do Início, nos cards e no detalhe da carona, remover com confirmação. A primeira tentativa, antes de o Deploy aplicar a migration, deu "Algo deu errado"; depois funcionou
- [x] APK 1.2.0 pelo EAS Build (perfil `preview`, build `35450c17`, da `main` `ae80356`): `version` 1.2.0, `versionCode` 4, canal `preview`, bundle com `cofhvybajjzczrbojttv` e sem `yqovnmlrbpkgwzmlnncb`, módulos `ExponentImagePicker` e `ExpoImageManipulator` presentes, sem `CAMERA` nem `RECORD_AUDIO` no manifest. Release `v1.2.0` com `CampusShare-1.2.0.apk` (93.743.553 bytes, SHA-256 `9b25194d…a8a8f`); download 200 com o tamanho certo; `v1.0.0` e `v1.1.0` intactas
- [x] EAS Update da `main` (`ae80356`) com runtime **1.2.0**, grupo `910841a5-37d1-41c4-a114-217b9349d957` ("T44: foto de perfil"); bundles de iOS e Android iguais aos publicados (hash do manifesto), com a URL do projeto `cofhvybajjzczrbojttv` e sem a do antigo, com os textos da T44; runtime 1.1.0 conferido no grupo `be837916` (T43) e 1.0.0 no de 18/10
- [ ] Teste do APK 1.2.0 num Android real (foto pela galeria)

## Notificações dentro do app (T29, 25/11/2026)

- [x] Release #87 (#86 + #85) com o Deploy verde: `db push` aplicou só a `20261125224239_notificacoes`, 19 migrations local = remoto, Edge Functions sem mudança, `health` 200. Sem sessão: `marcar_notificacoes_lidas` e `contar_notificacoes_nao_lidas` → 401 `42501` (função inexistente: 404 `PGRST202`); a tabela `notificacao` também recusa leitura sem sessão (`42501`)
- [x] Conferida pelo Gustavo no iPhone (`npx expo start`, duas contas): aviso de pagamento confirmado (passageiro) e de nova reserva (motorista), aviso de carona cancelada ao passageiro, toque abre a tela certa, "Marcar todas como lidas". Uma tentativa de reserva deu "Não foi possível gerar o Pix agora" e funcionou na segunda (falha temporária do sandbox do Mercado Pago, sem relação com a T29)
- [x] EAS Update da `main` (`5b30b56`) com runtime 1.2.0, grupo `10a6add2-5627-46b1-aada-c521dc81f3eb` ("T29: notificações no app"); bundles de iOS e Android iguais aos publicados (hash do manifesto), com a URL do projeto `cofhvybajjzczrbojttv` e sem a do antigo, com os textos da T29; runtime 1.1.0 continua no `be837916` (T43) e 1.0.0 no de 18/10. Sem módulo nativo novo: o APK 1.2.0 recebe este update
- [ ] Push (Expo Notifications): próximo passo, depois da entrega (no Android exige development build)

## Observações

- **iPhone:** o Expo Go só existe na versão mais recente e abre um único SDK. De 12/11 até a T34 o app (SDK 57) ficou indisponível no iPhone; desde a versão 1.1.0 (SDK 58) abre de novo pelo link acima.
- **Versões e runtime:** o `runtimeVersion` segue a `version` do app (policy `appVersion`). O APK v1.0.0 (runtime 1.0.0) só recebe updates de runtime 1.0.0 e continua com o update de 18/10 (SDK 57); o APK v1.1.0 e o Expo Go recebem os de runtime 1.1.0. Ao trocar de SDK, suba a `version` antes de publicar.
- **Migração (T36):** o projeto antigo (`yqovnmlrbpkgwzmlnncb`) ficou numa conta cujo painel não se acessa; o backend passou para o `cofhvybajjzczrbojttv`, na conta do Gustavo com login pelo GitHub. O projeto antigo não foi apagado nem alterado. Migração concluída em 18/11 (checklist acima). O primeiro APK v1.1.0 (versionCode 2, de 12/11) tinha a URL antiga embutida e só passava para a nova depois de baixar o EAS Update (o login falhava na primeira abertura); desde 19/11 a release `v1.1.0` tem, no mesmo link, o APK com versionCode 3 gerado com o backend novo (T38). Quem já instalou o anterior recebe o backend novo pelo EAS Update ou pode instalar o novo por cima (mesma keystore, versionCode maior).
- **Webhook do Mercado Pago no sandbox:** as orders de teste (`ORDTST…`) são notificadas pela URL da aba **Teste** em "Configuração de webhooks" da aplicação CampusShare. A aplicação do vendedor de teste só tem modo produção, com a URL dela. Ao trocar de backend, atualize **as duas URLs** e **não gere segredo novo**: o `MERCADO_PAGO_WEBHOOK_SECRET` cadastrado continua valendo, e um segredo novo obrigaria a refazer o `supabase secrets set`.
- O projeto Supabase antigo foi pausado por inatividade depois da AP2 e reativado em 12/11; o workflow **Manter ativo** evita nova pausa. O GitHub desliga workflows agendados após 60 dias sem atividade no repositório: reative em Actions se isso acontecer.
- **`supabase config push` e o erro 402:** Analytics Buckets (Iceberg) e Vector Buckets são do plano Pro, e qualquer escrita de Storage no plano gratuito pode voltar `402 entitlement_required` (`storage.iceberg_catalog`). Desde a T36 o `[remotes.producao]` declara os dois desligados. Se o push ainda mostrar uma mudança de Storage, responda **"n"** a ela: a CLI 2.119 pula só o Storage e termina com sucesso (código 0), e o Auth, que vem antes, já foi aplicado. O `storage.enabled` não evita a escrita: na 2.119 ele só controla o Storage local.
- **Expiração de reservas (T24):** o job `expirar-reservas` do pg_cron roda a cada minuto no projeto remoto (painel → Integrations → Cron) e o histórico em `cron.job_run_details` cresce ~1.440 linhas por dia até existir a limpeza (tarefa futura).
- Para reativar à mão: painel do Supabase → projeto → **Restore project**, e depois Actions → Deploy → *Run workflow* se houver migration nova.
- Contas de teste: o cadastro só aceita e-mail `@rede.ulbra.br`; o envio pelo Resend em modo de teste só entrega ao dono da conta, então contas extras são criadas no painel (Add user → Auto Confirm).
