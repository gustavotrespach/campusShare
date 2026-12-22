# SECURITY.md — Segurança

> A segurança é parte da proposta de valor do CampusShare. Estas regras valem para código escrito por pessoas e por IA.
> Backend: Supabase (Auth + PostgreSQL com RLS + funções SQL + Edge Functions) — ver ADR-009.

## Autenticação (Supabase Auth)

- **Cadastro:** o domínio do e-mail é validado contra `INSTITUICAO.dominio_email` pelo Auth Hook **Before User Created** (função SQL `validar_dominio_institucional`), antes de o usuário existir. Comparação em minúsculas, pelo domínio exato após o `@` (`aluno@rede.ulbra.br.fake.com` é recusado).
- **Confirmação de e-mail:** obrigatória ("Confirm email" ligado). O link é gerado e validado pelo Supabase Auth e enviado pelo SMTP do Resend. Validade do link configurada no Auth (24 h).
- **Senha:** mínimo 8 caracteres, configurado no Auth. O hash (bcrypt) fica em `auth.users` — o projeto nunca armazena, loga ou retorna senha.
- **Sessão:** JWT do Supabase (`sub = id_usuario`), access token de 1 h renovado pelo refresh token. No app, a sessão é persistida com adapter seguro baseado em `expo-secure-store` (`mobile/src/services/armazenamento-seguro.ts`): como o SecureStore limita cada valor a ~2048 bytes, a sessão é dividida em partes de até 2000 bytes, todas no próprio SecureStore — nunca em AsyncStorage sem criptografia.
- **Login:** mensagem genérica para e-mail ou senha errados (`invalid_credentials`). Usuário não confirmado é bloqueado pelo Auth (`email_not_confirmed`) e o app mostra mensagem clara.
- **Rate limit:** limites nativos do Supabase Auth para cadastro, login e reenvio de e-mail (revisar em Authentication → Rate Limits).

## Autorização

- **RLS habilitada em todas as tabelas** do schema `public`, sem exceção. Tabela sem política = ninguém acessa pelo app.
- Políticas por dono: só o motorista vê/edita os próprios veículos e caronas e vê os passageiros; o passageiro vê as próprias reservas e pagamentos; cada um vê só as próprias notificações e o próprio perfil completo.
- Tabelas com regra de negócio (`carona`, `reserva`, `pagamento`, `avaliacao`) **não aceitam INSERT/UPDATE direto** do app — só via funções SQL.
- O usuário vem **sempre** de `auth.uid()` (SQL) ou do JWT validado com `supabase.auth.getUser()` (Edge Function) — nunca de parâmetro do app.
- Funções `SECURITY DEFINER`: `set search_path = ''`, nomes qualificados (`public.carona`), `revoke execute ... from public, anon` e `grant` só para `authenticated` ou `service_role`, conforme o caso.
- A chave **`service_role`** ignora a RLS: existe só dentro das Edge Functions (variável injetada pelo Supabase). Nunca no app, no repositório ou em log.
- `PARAMETRO_CUSTO` não tem política de leitura para o app; só funções SQL e Edge Functions a usam.
- **Storage (T44):** o bucket `fotos-perfil` é **privado** (sem URL pública), aceita só JPEG de até 1 MB e tem políticas em `storage.objects` só para ele: `authenticated` lê; INSERT/UPDATE/DELETE só em `auth.uid()::text || '/avatar.jpg'`; nada para `anon`. Nenhuma política de escrita é `using (true)`. A coluna `usuario.foto_atualizada_em` fica fora do `grant update (...)` do app: só muda pelas funções `definir_foto_perfil` (que confere se o arquivo existe) e `remover_foto_perfil`.

## Regras de negócio protegidas no backend

O app pode ser modificado; por isso o backend recalcula e valida tudo:

| Regra | Onde |
|---|---|
| Domínio institucional | Auth Hook (SQL) |
| Rateio (`valor_individual`) — qualquer valor enviado pelo app é ignorado | Função `reservar_vaga` |
| Teto de preço (`custo_total ≤ custo_estimado`) | Edge Function `publicar-carona` + função SQL |
| Taxa e repasse | Função `reservar_vaga` (pagamento nasce junto com a reserva) |
| Filtro "somente mulheres" na reserva | Função `reservar_vaga` |
| Vagas disponíveis | Função SQL, transação única + `SELECT ... FOR UPDATE` |
| Formatos e limites (placa, lugares, nota, tolerância) | `CHECK` constraints |

## Pagamentos

- Webhook do Mercado Pago na Edge Function `webhook-mercado-pago` com `verify_jwt = false` (o MP não envia JWT): validar a **assinatura** (`MERCADO_PAGO_WEBHOOK_SECRET`) e consultar o status da cobrança na API do Mercado Pago antes de confirmar — nunca confiar só no corpo recebido (T23).
  - **Assinatura:** `x-signature: ts=<segundos>,v1=<hex>` (o `ts` vem em **segundos**, 10 dígitos, como mostrou o log da Fase 13.1); manifest `id:<data.id da URL>;request-id:<x-request-id>;ts:<ts>;` (segmento ausente sai do manifest); HMAC-SHA256 em hex com a assinatura secreta; comparação em **tempo constante**. Validada antes de qualquer acesso ao banco ou à API; inválida → 401.
  - **Duas variantes do `data.id` (Fase 13.2, 17/10):** o HMAC é calculado com o `data.id` em minúsculas (como manda a documentação) e com o `data.id` exatamente como veio na URL; a assinatura vale se qualquer um bater, os dois comparados em tempo constante. Id sem letras maiúsculas (ex.: numérico) tem uma variante só. A forma **confirmada** nas notificações reais é a em **minúsculas**, a da documentação (Fase 13.4: order `ORDTST01M55SZMHKG4B5Y7DP0JZG7WHW` aceita com `variante_id = minusculas`). A forma "original" fica só como tolerância: ela entrou na Fase 13.2 pela hipótese de que o Mercado Pago assinava o id como ele vem, descartada depois, porque as recusas vinham do segredo errado (ver "Segredo do webhook no sandbox"). As duas variantes exigem o segredo: nada passa sem o HMAC correto. O log de `assinatura_aceita` registra `variante_id` (`minusculas`, `original` ou `sem_id`).
  - **Replay:** não há janela de tempo no `ts`. O `ts` é obrigatório (sem ele → 401 `cabecalho_ausente`) e entra no HMAC exatamente como veio, então não pode ser trocado sem invalidar a assinatura. A proteção contra reenvio vem de dois pontos: a decisão é tomada pela consulta `GET /v1/orders/{id}` na API do Mercado Pago, não pelo corpo, e a `confirmar_pagamento` é idempotente (`JA_CONFIRMADO`). Reenviar uma notificação válida, portanto, não tem efeito novo.
  - **Por que não há janela (Fase 13.1, 17/10):** a primeira versão recusava `ts` a mais de 10 min do servidor, supondo milissegundos. Depois da release #30, o botão *Simular notificação* do painel recebeu 401 por "ts fora da janela" nas duas tentativas: o `ts` real vem em segundos (`ts_digitos = 10` no log da 13.1). A janela só arriscava recusar notificações legítimas, inclusive as retentativas a cada 15 min.
  - **Log de diagnóstico:** toda validação registra `assinatura_aceita` (com `variante_id`) ou `assinatura_recusada` (com `motivo`) e `ts_digitos` (10 = segundos, 13 = milissegundos), `idade_s`, `id_na_url` e `tem_request_id`. Nunca o `v1`, o segredo, o manifest, o HMAC calculado ou o corpo.
  - **Diagnóstico do `hmac_invalido` (Fase 13.3):** só nessa recusa, o log acrescenta o que entra na assinatura: `query` (query string bruta), `data_id_url`, `request_id`, `ts`, `v1_prefixo` (só os 8 primeiros caracteres), `chaves_assinatura` (nomes, na ordem) e, do corpo, apenas `corpo_data_id`, `corpo_type`, `corpo_action`, `corpo_live_mode` e `corpo_user_id`, cada valor cortado em 200 caracteres. Nunca entram o segredo, o `v1` inteiro, o manifest, o HMAC calculado nem o corpo inteiro. O corpo é lido uma vez, antes da validação, mas a decisão continua dependendo só da assinatura.
  - **Segredo do webhook no sandbox (Fase 13.4, 17/10):** as notificações reais das orders de sandbox são assinadas com a assinatura secreta da aplicação do **vendedor de teste** (o *seller Test User*, user_id `3769392367`, dono das credenciais de teste; aplicação `6424223234116559`), e não com a da aplicação CampusShare (`6146681834304139`). O *Simular notificação* do painel da CampusShare assina com o segredo da CampusShare. Por isso o simulador passava e as notificações reais davam `hmac_invalido`. Com o segredo do vendedor configurado, o Simular do painel da CampusShare dá **401**, e isso é esperado: para simular, use o painel da aplicação do vendedor. Em produção, vale a assinatura da aplicação CampusShare.
  - **Divergência** (order de outro pagamento, valor diferente) → 200 com log, sem confirmar: repetir a notificação não corrigiria o dado.
  - **Order inválida:** se a consulta `GET /v1/orders/{id}` responde HTTP 400 (id que a API não aceita, como o `123456` do simulador) → 200 com log `order_invalida`, sem tocar no banco, como o 404. Antes virava 500 e o Mercado Pago reenviaria para sempre. 401, 403, 5xx, timeout e falha de rede continuam 500.
- **Idempotência:** o mesmo evento processado duas vezes não confirma nem repassa em dobro (`PAGAMENTO.id_externo` UNIQUE; `confirmar_pagamento` ignora pagamento já `APROVADO`).
- No MVP, somente credenciais de **sandbox**.

## Segredos

- Edge Functions: local em `supabase/functions/.env` (no `.gitignore`); remoto com `supabase secrets set`. `.env.example` versionado sem valores.
- SMTP do Resend: só no remoto, no bloco `[remotes.producao]` do `config.toml`, com a senha em `env(RESEND_API_KEY)` lida de `supabase/.env` (fora do git) e enviada ao Auth por `supabase config push`. Localmente o SMTP fica desligado e os e-mails caem no Mailpit.
- No app, só valores com prefixo `EXPO_PUBLIC_`: a URL do projeto e a **anon/publishable key** (pública por natureza — a proteção é a RLS) e a chave do Maps restrita por pacote/bundle no Google Cloud.
- Chave vazada: revogar/rotacionar imediatamente e registrar no MEMORY.md.

### Segredos do GitHub Actions (deploy, T14)

Cadastrados em GitHub → Settings → Secrets and variables → Actions → *Repository secrets*. Só o workflow **Deploy** os usa, como `${{ secrets.NOME }}`; nunca são impressos nem gravados em arquivo.

| Segredo | Para que serve | Onde gerar ou rotacionar |
|---|---|---|
| `SUPABASE_ACCESS_TOKEN` | Autentica o Supabase CLI na API de gerenciamento (`link`, `functions deploy`) | Painel do Supabase → Account → Access Tokens. Para rotacionar: gerar um novo, atualizar o segredo e revogar o antigo |
| `SUPABASE_DB_PASSWORD` | Senha do banco remoto, usada por `link` e `db push` | Painel do projeto → Project Settings → Database → *Reset database password*. Redefinir não afeta o app (que usa a publishable key), só exige atualizar o segredo e o `supabase link` local |
| `SUPABASE_PROJECT_ID` | Ref do projeto remoto (`cofhvybajjzczrbojttv` desde a T36; antes, `yqovnmlrbpkgwzmlnncb`); não é segredo, mas fica junto para o workflow não ter o ref fixo | Painel do projeto → Project Settings → General |

- A chave do Resend (`RESEND_API_KEY`) **não** vai para o GitHub: o `supabase config push` (Auth/SMTP) continua manual, rodado da máquina do Gustavo.
- Segredos das Edge Functions (`supabase secrets set`) também ficam fora do workflow: o Gustavo cadastra à mão. `CORS_ORIGENS_PERMITIDAS` o app nativo não usa; se um cliente web precisar dela: `supabase secrets set CORS_ORIGENS_PERMITIDAS=https://<origem> --project-ref cofhvybajjzczrbojttv`.

### OpenRouteService (Edge Functions `sugestao-preco` e `publicar-carona`, T26)

| Variável | Valor | Local | Remoto |
|---|---|---|---|
| `OPENROUTESERVICE_API_KEY` | Chave do plano gratuito (Standard) do OpenRouteService: criar conta em `openrouteservice.org` → Dashboard → *Request a token* (ADR-010) | `supabase/functions/.env` (fora do git) | `supabase secrets set OPENROUTESERVICE_API_KEY=... --project-ref cofhvybajjzczrbojttv` (Gustavo, **antes** da release da T26) |

- A chave só existe no servidor (`_shared/rota.ts`), enviada no header `Authorization` para
  `api.heigit.org/openrouteservice` (o endereço antigo, `api.openrouteservice.org`, foi descontinuado). Nunca no app, em log, commit, relatório ou mensagem: o log da rota registra
  só o motivo da falha e o status HTTP.
- Sem a chave (ou com o serviço fora), nada quebra: a sugestão responde `ROTA_INDISPONIVEL` e a carona é
  publicada sem teto (RN12).
- A distância usada no teto é sempre a calculada no servidor: o app não envia distância, e a
  `publicar_carona` só é executável pela `service_role` (a Edge Function), com o motorista do JWT validado.
- Rotacionar: gerar outra chave no dashboard do ORS, atualizar `supabase/functions/.env` e o `secrets set`, e
  revogar a antiga.

### Mercado Pago (Edge Functions `reservar-vaga` e `webhook-mercado-pago`, T22 e T23)

| Variável | Valor | Local | Remoto |
|---|---|---|---|
| `MERCADO_PAGO_ACCESS_TOKEN` | Access Token de **teste** da aplicação "CampusShare" (Checkout Transparente via Orders): Suas integrações → CampusShare → Testes → Credenciais de teste | `supabase/functions/.env` (fora do git) | `supabase secrets set MERCADO_PAGO_ACCESS_TOKEN=... --project-ref cofhvybajjzczrbojttv` (Gustavo, na release) |
| `MERCADO_PAGO_WEBHOOK_SECRET` | Assinatura secreta do webhook (evento Order). **Sandbox:** a da aplicação do **vendedor de teste**: em `mercadopago.com.br/developers`, numa janela anônima, entrar com o usuário, a senha e o código de verificação do *seller Test User* (painel CampusShare → Contas de teste), abrir a aplicação → Webhooks. **Produção:** a da aplicação CampusShare (painel → CampusShare → Webhooks). O botão *Reset* gera outra (refazer o `secrets set`). Com o segredo do sandbox, o Simular do painel da CampusShare dá 401; simule pelo painel da aplicação do vendedor | `supabase/functions/.env` | `supabase secrets set MERCADO_PAGO_WEBHOOK_SECRET=... --project-ref cofhvybajjzczrbojttv` (Gustavo, na release) |
| `MERCADO_PAGO_MODO_TESTE` | `true` (padrão do projeto): pagador de teste `APRO`, que o sandbox aprova sozinho. `false` usa o e-mail e o nome do usuário | idem | idem, se precisar mudar |

- As credenciais de teste começam com `APP_USR-`, como as de produção: confira no painel que é a de **teste**. O MVP usa só sandbox; a order de teste vem com id `ORDTST…`.
- O token só existe no servidor (Edge Function). Nunca no app, em log, commit, relatório ou mensagem. A Edge Function loga só ids e status; o corpo das respostas do Mercado Pago não é registrado.
- Rotacionar: gerar nova credencial de teste no painel, atualizar `supabase/functions/.env` e o `secrets set`, e revogar a antiga.
- `SUPABASE_SERVICE_ROLE_KEY` e `SUPABASE_URL` são injetadas pelo runtime das Edge Functions; a `reservar-vaga` usa a service_role só para chamar `reservar_vaga`, `registrar_cobranca` e `desfazer_reserva_sem_cobranca`.

## Validação de entrada

- Edge Functions: todo body e query validados com **Zod** antes de qualquer chamada ao banco.
- Funções SQL: validam os próprios parâmetros (a RPC pode ser chamada direto, sem passar pelo app).
- Tamanhos e formatos garantidos por tipos e `CHECK` constraints (ver `DATABASE.md`).
- SQL dinâmico é proibido com dados do usuário; se inevitável, só com `format()` e `%L`/`%I`.

## Proteções do backend

- Expor pela API de dados só o schema `public`; GraphQL (`pg_graphql`) desativado.
- Edge Functions: CORS restrito às origens necessárias; `verify_jwt = true` em todas, exceto `health` e `webhook-mercado-pago`.
- Erros 500 com mensagem genérica; detalhes só nos logs do Supabase.
- HTTPS obrigatório (fornecido pelo Supabase).
- Rodar o **Security Advisor** do Supabase (painel → Advisors) antes de cada merge na `main`.

## Dados pessoais (LGPD)

- Coletar só o necessário: nome, e-mail institucional, gênero (para o filtro de segurança) e telefone opcional.
- Telefone e e-mail do motorista não aparecem para quem não tem reserva confirmada (RLS / funções de detalhe).
- `genero` é usado exclusivamente para a regra "somente mulheres"; não é exibido publicamente (fora da view `perfil_publico`).
- Não registrar dados pessoais, tokens ou senhas em logs das Edge Functions.
- Usuário pode solicitar exclusão da conta (fora do MVP, mas previsto: excluir em `auth.users` apaga o perfil em cascata). **Pendente:** a exclusão da conta precisa apagar também o arquivo `fotos-perfil/<id>/avatar.jpg` pela API do Storage (a cascata do banco não alcança o arquivo).
- **Foto de perfil (T44):** opcional e removível (o app apaga o arquivo e chama `remover_foto_perfil`); sem foto, o app mostra as iniciais. Só usuários logados a veem. O caminho devolvido pelas funções (`foto_caminho`, `foto_motorista` = `<id_usuario>/avatar.jpg?v=...`) **contém o id do usuário**: ele já é um identificador opaco (UUID), só aparece para quem está logado (as funções e o bucket recusam `anon`), e a escrita é protegida pela RLS do Storage (cada um só escreve no próprio caminho). O bucket privado exige o token da sessão para baixar.
