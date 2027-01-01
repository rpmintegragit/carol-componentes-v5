# Publicação no domínio carolcomponentes.com.br

Plano de publicação no domínio definitivo da Carol Componentes Industriais.
Vale para a V5 (5.0.0, com as novidades da 4.4) e para a V4 (4.3.1, a versão validada): vai para o domínio a
versão que as gestoras aprovarem, com os mesmos passos. Preparado pela RPM Integra em 30/12/2026, revisto em 31/12/2026.

Este documento é o roteiro do dia da publicação: o que precisa existir antes, a ordem
exata dos passos, os comandos, a conferência depois e como voltar atrás se algo der errado.

---

## 0. Situação da publicação (31/12/2026, feita pela RPM Integra a pedido do Ramon)

| Item | Como ficou |
|---|---|
| Conta Cloudflare | A da RPM Integra (a mesma do rpmintegra.com.br), plano gratuito. Acesso por token de API guardado no servidor da RPM (`~/.deskcomm-secrets/cloudflare_carol_token`, até 31/01/2027) |
| Endereço principal | `https://www.carolcomponentes.com.br` (com www: o mais usado em material de marketing). `carolcomponentes.com.br` redireciona 301 para ele mantendo o caminho |
| Site | Worker `carol-componentes` com a V4 (4.5.0), site e API no mesmo endereço, HTTPS automático |
| Banco | D1 `carol-componentes`, migrações aplicadas. No primeiro acesso o Worker carrega o catálogo do projeto |
| Arquivos enviados pelo admin (R2) | **Ligado em 01/01/2027** (plano gratuito com cartão na conta): bucket `carol-componentes-arquivos` (classe Standard, região ENAM), Worker versão ca16b7fe (4.6.3). **Travas de cobrança**: o site bloqueia envios (e leituras fora do cache) a 80% da faixa grátis (`build/r2-quota.ts`), o vigia do servidor (`Github/scripts/carol_r2_vigia.py`, de hora em hora) avisa por e-mail a partir de 50% e bloqueia em 80%, e um alerta de gasto da Cloudflare dispara a partir de US$ 0,01. Desbloquear só com decisão do Ramon: `carol_r2_vigia.py --desbloquear`. Testado no domínio: foto pelo cadastro de produto e PDF pelo Catálogo PDF, abertos por visitante e idênticos ao original; arquivos de teste apagados e nada publicado |
| Área da equipe | `https://www.carolcomponentes.com.br/admin/`, usuário `admin` (senha com o Ramon) |
| DNS do carolcomponentes.com.br | Cloudflare (`eve` e `matteo.ns.cloudflare.com`), trocado no Registro.br em 31/12/2026 às 20h08; o DNSSEC antigo do Registro.br saiu na troca (transição de 2 horas do Registro.br). Ligar o DNSSEC da Cloudflare depois, com o DS cadastrado no Registro.br |
| E-mail do carolcomponentes.com.br | Hostinger (plano Business da Carol): MX `mx1`/`mx2.hostinger.com`, SPF `include:_spf.mail.hostinger.com`, DKIM `hostingermail-a/b/c._domainkey`, DMARC `p=none`, autodiscover/autoconfig. Caixas admin@, vendas@ e lojavirtual@ |
| caroljo.com.br | DNS na mesma conta Cloudflare desde 31/12/2026. Site: 301 para `https://www.carolcomponentes.com.br/` (com e sem www, qualquer caminho). **E-mail continua na KingHost**: MX `mx-vip-01/02.kinghost.net` e os nomes mail, smtp, pop, imap, webmail, autoconfig, autodiscover e ftp copiados idênticos (conferidos registro a registro antes da troca). A migração do e-mail @caroljo fica para quando houver acesso à KingHost |
| Voltar atrás | DNS do carolcomponentes: `a.auto.dns.br`/`b.auto.dns.br` no Registro.br. DNS do caroljo: `dns1` a `dns4.kinghost.com.br`. Site: `npx wrangler rollback -c wrangler.producao.jsonc` |

## 1. Resumo para quem decide

| Ponto | Situação |
|---|---|
| Site hoje | V5 em validação no GitHub Pages: https://rpmintegragit.github.io/carol-componentes-v5/ (a V4 validada continua em https://rpmintegragit.github.io/carol-componentes-v4/) |
| Área da equipe (/admin) hoje | Modo demonstração: o que as gestoras salvam fica só no navegador delas |
| Depois da publicação | Site e área da equipe no endereço https://carolcomponentes.com.br, com banco de dados e arquivos na nuvem: o que as gestoras salvam aparece para todos os visitantes |
| Hospedagem escolhida | Cloudflare (conta da RPM Integra, decisão do Ramon em 31/12/2026), plano gratuito |
| Custo mensal previsto | R$ 0 de hospedagem dentro dos limites gratuitos (item 9). Para ativar o armazenamento de arquivos (R2) a Cloudflare costuma pedir um cartão cadastrado, sem cobrança dentro da cota |
| Tempo de trabalho no dia | cerca de 2 horas, mais o tempo de propagação do DNS (normalmente menos de 2 horas, no máximo 24 a 48 horas) |
| Ponto de atenção | **O domínio hoje não recebe e-mail** (item 6). Os endereços vendas@ e lojavirtual@ que aparecem no site voltam com erro até o e-mail ser configurado |

### O que a Carol precisa providenciar

1. Acesso ao painel do Registro.br do domínio carolcomponentes.com.br (login do titular ou do contato técnico).
2. Uma conta na Cloudflare criada com um e-mail da empresa, com verificação em duas etapas ligada, e a RPM Integra convidada como membro administrador.
3. A decisão sobre o e-mail do domínio (item 6).
4. O usuário e a senha que as gestoras vão usar na área da equipe (a senha é digitada por elas no momento da configuração e nunca fica escrita em lugar nenhum).

---

## 2. Como fica a arquitetura

```mermaid
flowchart LR
  V[Visitante ou gestora] -->|https://carolcomponentes.com.br| CF[Cloudflare]
  CF -->|páginas, fotos, PDFs do site| A[Arquivos do site<br/>dist-producao]
  CF -->|/api/...| W[Worker carol-componentes<br/>worker/producao.ts]
  W --> D[(D1: catálogo, configurações,<br/>sessões, cópias, contatos)]
  W --> R[(R2: fotos e PDFs<br/>enviados pelo admin)]
```

- Um endereço só para tudo. Os arquivos do site são entregues direto pela Cloudflare, sem custo de processamento.
- Só as chamadas da área da equipe e dos dados do site (`/api/...`) passam pelo Worker.
- O código da API é o mesmo que já existe no projeto (`build/catalog-api.ts`): login com senha protegida (PBKDF2), sessões de 4 horas, bloqueio após 5 tentativas erradas, cópia de segurança antes de cada publicação e conferência do conteúdo de cada arquivo enviado.

### Por que esta opção

| Opção | Resultado | Decisão |
|---|---|---|
| **A. Cloudflare Worker com site, API, D1 e R2 no domínio** | Tudo funciona de verdade, inclusive o admin. Um endereço só, sem CORS, HTTPS automático | **Recomendada.** Testada localmente em 30/12/2026 (item 8) |
| B. GitHub Pages com o domínio próprio | Só vitrine. O admin continua em modo demonstração e o que as gestoras salvam não aparece para os visitantes | Serve como contingência (item 7) |
| C. GitHub Pages para o site e Worker em api.carolcomponentes.com.br | Funciona, mas com dois endereços, CORS e duas publicações | Não recomendada |

---

## 3. Dependências

| Item | Para que serve | Quem | Situação em 30/12/2026 |
|---|---|---|---|
| Domínio carolcomponentes.com.br | Endereço do site | Carol (titular) | Registrado no Registro.br, sem site, DNS do próprio Registro.br |
| Conta Cloudflare (plano Free) | DNS, HTTPS, hospedagem, banco e arquivos | Carol cria; RPM entra como membro | A criar |
| Cartão na conta Cloudflare | Ativar o R2 (armazenamento de arquivos). Sem R2 o site funciona, mas o admin não consegue enviar fotos, PDFs nem as peças da abertura | RPM Integra | Feito em 01/01/2027 (cartão virtual fixo). O uso previsto fica dentro da cota gratuita |
| Node.js 22.13 ou mais novo (24 recomendado) | Gerar o site | RPM | Ok no servidor da RPM |
| Repositório `rpmintegragit/carol-componentes-v5` (ou `-v4`, se for a versão aprovada) | Código do site | RPM | Ok |
| Wrangler 4.92 (já no projeto) | Publicar na Cloudflare | RPM | Ok |
| Segredo `ADMIN_BOOTSTRAP` | Usuário e senha da área da equipe | Gestora digita a senha; RPM publica | A gerar no dia (item 4.4) |
| Segredos `RESEND_API_KEY` e `EMAIL_FROM` | Envio automático do e-mail de cotação (opcional) | Carol decide | Opcional, depois do e-mail do domínio |
| E-mail do domínio | vendas@ e lojavirtual@ | Carol decide | **Não configurado** (item 6) |
| Google Search Console | Indexação no Google | Carol (conta Google da empresa) | A criar depois da publicação |

---

## 4. Passo a passo do dia

Marque cada item ao concluir. Os comandos rodam na pasta do projeto, no servidor da RPM.

### 4.1 Antes (de 3 dias até a véspera)

- [ ] Gestoras validaram a V4 no link de validação (conteúdo, fotos, linhas, peças da abertura, famílias).
- [ ] Decisão sobre o e-mail tomada (item 6).
- [ ] Conta Cloudflare criada, verificação em duas etapas ligada, RPM convidada como administradora.
- [x] Cartão cadastrado na conta e R2 ativado (Cloudflare > R2 > Ativar R2), em 01/01/2027.
- [ ] Último teste local completo sem erro (item 8): `npm run build:producao` e `npm run dev:producao`.

### 4.2 Colocar o domínio na Cloudflare

1. Cloudflare > Add a domain > `carolcomponentes.com.br` > plano Free.
2. A Cloudflare mostra os registros que encontrou. Hoje o domínio só tem o bloqueio de e-mail padrão do Registro.br (`MX 0 .` e `TXT v=spf1 -all`).
   - Se o e-mail ainda não for configurado no dia: **mantenha** esses dois registros (eles impedem que alguém envie e-mail falso em nome do domínio).
   - Se o e-mail for configurado junto: apague os dois e siga o item 6.
3. Anote os dois servidores de nome (nameservers) que a Cloudflare indicar.

### 4.3 Trocar o DNS no Registro.br

1. Registro.br > domínio carolcomponentes.com.br > DNS > Alterar servidores DNS.
2. Troque `a.auto.dns.br` e `b.auto.dns.br` pelos dois da Cloudflare e salve.
3. Aguarde a Cloudflare mostrar o domínio como **Active** (ela envia um e-mail). Como hoje não existe site no domínio, nada sai do ar durante a troca.

### 4.4 Criar o banco, o armazenamento e publicar

```sh
npx wrangler login                                   # entra na conta Cloudflare da Carol
npx wrangler d1 create carol-componentes             # cria o banco; copie o database_id mostrado
#   cole o database_id em wrangler.producao.jsonc (campo "database_id") e faça commit
npx wrangler r2 bucket create carol-componentes-arquivos
npm run db:producao                                  # cria as tabelas no banco da nuvem
node scripts/gerar-acesso-admin.mjs carol | npx wrangler secret put ADMIN_BOOTSTRAP -c wrangler.producao.jsonc
#   a gestora digita a senha (não aparece na tela); só o hash vai para a Cloudflare
npm run deploy:producao                              # gera o site do domínio e publica
```

- O `deploy:producao` liga o domínio ao Worker sozinho (campo `routes` do `wrangler.producao.jsonc`) e a Cloudflare emite o certificado HTTPS.
- No primeiro acesso o Worker carrega o catálogo do projeto no banco. Depois disso, o que vale é o que as gestoras publicarem no admin: novas publicações do código não apagam edições.
- Para trocar a senha depois: rode de novo a linha do `gerar-acesso-admin.mjs`. As sessões abertas são encerradas.
- **Importante:** depois da primeira publicação o catálogo e as configurações moram no banco. Correções feitas no código (por exemplo, em `data/catalog.json`) não chegam sozinhas ao site: entram pela carga do Excel em Produtos ou pela tela do admin. Assim nenhuma publicação de código apaga o que as gestoras cadastraram.

### 4.5 www para o endereço principal

1. Cloudflare > DNS > adicionar registro `AAAA`, nome `www`, conteúdo `100::`, com a nuvem laranja (proxy) ligada.
2. Cloudflare > Rules > Redirect Rules > modelo **Redirect from WWW to root** (301, mantém o caminho).
3. Teste: https://www.carolcomponentes.com.br/produto/mancais-uct200/ precisa abrir https://carolcomponentes.com.br/produto/mancais-uct200/.

### 4.6 Conferência logo depois (checklist de aceite)

- [ ] https://carolcomponentes.com.br abre com cadeado, sem aviso.
- [ ] www redireciona para o endereço principal.
- [ ] Topo, faixa das linhas, peças girando, catálogo, busca, comparação e WhatsApp funcionam no computador, no iPhone e no iPad.
- [ ] Uma página de produto direta abre (ex.: `/produto/aneis-retencao-din-6799/`) e mostra "Catálogo Técnico Carol Componentes".
- [ ] Um endereço que não existe mostra a página de erro do site.
- [ ] `/sitemap.xml` lista endereços com `https://carolcomponentes.com.br` e `/robots.txt` aponta para ele.
- [ ] `/admin/` entra com o usuário e a senha definidos (sem a faixa de "modo demonstração").
- [ ] Teste real de publicação: mudar um texto no admin, abrir o site numa janela anônima (ou no celular) e ver a mudança. Depois desfazer.
- [ ] Peças da abertura: trocar uma imagem pelo catálogo, publicar, conferir no celular e voltar à original.
- [ ] Famílias: mover um produto na tela, publicar, conferir no catálogo e usar Desfazer.
- [ ] Catálogo na página certa: em `/produto/aneis-retencao-din-6799/`, aba Informação adicional, tocar em "Catálogo Técnico Carol Componentes, Página 18" no iPhone e no computador; abre a página 18 com os códigos em amarelo. No admin, Catálogo PDF > "Ler o PDF de novo" mostra 16 produtos na mesma página.
- [ ] "Qual peça aguenta?": abrir pelo cartão do catálogo e por `https://carolcomponentes.com.br/#carga`, calcular 1.500 kg em 4 apoios e adicionar à cotação.
- [ ] Etiqueta de reposição: gerar uma etiqueta num produto, ler o QR com a câmera do celular e conferir o pedido pronto no WhatsApp da Carol. Etiquetas impressas no link de validação apontam para o endereço de validação; as definitivas devem ser impressas depois que o domínio estiver no ar.
- [ ] Baixar o catálogo PDF e o catálogo de uma marca.
- [ ] Ferramentas > Baixar versões anteriores funciona (cópia de segurança).
- [ ] PageSpeed Insights do celular sem erro grave.

### 4.7 Divulgação e Google

- [ ] Google Search Console: propriedade de domínio `carolcomponentes.com.br` (a verificação por DNS é feita em um clique na Cloudflare) e envio do `https://carolcomponentes.com.br/sitemap.xml`.
- [ ] Perfil da empresa no Google, WhatsApp Business, Instagram, LinkedIn e assinaturas de e-mail com o endereço novo.
- [ ] Link de validação da V4 no GitHub Pages: continua no ar como ambiente de teste. Os links antigos da V2 podem ganhar uma página de aviso apontando para o domínio depois de 60 a 90 dias.

---

## 5. Depois da publicação (rotina)

| Rotina | Como | Frequência |
|---|---|---|
| Cópia do banco | `npx wrangler d1 export carol-componentes --remote --output backups/carol-AAAA-MM-DD.sql` (guardar fora do Git) | Semanal e antes de mudanças grandes |
| Cópias automáticas do admin | O sistema guarda as últimas versões do catálogo e das configurações antes de cada publicação (Ferramentas > Baixar versões anteriores) | Automática |
| Volta no tempo do banco | D1 Time Travel restaura o banco para qualquer minuto dos últimos 7 dias no plano gratuito | Quando precisar |
| Atualizar o site (código) | `npm run deploy:producao` depois de testar | A cada versão |
| Conferir a marca | `npm run marca:conferir` e o próprio build, que falha se aparecer o nome antigo | Automática no build |
| Acessos | Trocar a senha do admin quando alguém sair da equipe | Quando precisar |

---

## 6. E-mail do domínio (decisão pendente)

Consulta pública de DNS em 30/12/2026:

| Registro | Valor hoje | Significado |
|---|---|---|
| NS | a.auto.dns.br, b.auto.dns.br | DNS gratuito do Registro.br |
| A / AAAA | (nenhum) | Não há site no domínio |
| MX | `0 .` | MX nulo: o domínio **recusa** qualquer e-mail |
| TXT | `v=spf1 -all` | Nenhum servidor pode enviar e-mail pelo domínio |

Ou seja, hoje uma mensagem para vendas@carolcomponentes.com.br volta para quem enviou. Opções:

| Opção | Bom para | Custo | Observação |
|---|---|---|---|
| Cloudflare Email Routing | Receber em vendas@ e lojavirtual@ e encaminhar para caixas que a equipe já usa | Grátis | Pronto em minutos, no mesmo painel. A resposta sai da caixa de destino |
| Caixas próprias no domínio (Google Workspace, Microsoft 365, Zoho ou o provedor da Carol) | Enviar e receber como @carolcomponentes.com.br | Por usuário, conforme o provedor | Configurar MX, SPF, DKIM e DMARC indicados pelo provedor |
| Envio automático das cotações do site | O site mandar e-mail sozinho a cada cotação | Plano gratuito do Resend cobre volume pequeno | Segredos `RESEND_API_KEY` e `EMAIL_FROM` no Worker, remetente verificado no domínio |

Sugestão da RPM: no dia da publicação, ligar o Email Routing para as caixas que a equipe já lê (o site já pode divulgar os endereços sem risco de erro) e decidir depois, com calma, se vale ter caixas próprias.

---

## 7. Plano de volta (se algo der errado)

| Situação | O que fazer | Tempo |
|---|---|---|
| Versão nova do site com problema | `npx wrangler rollback -c wrangler.producao.jsonc` volta para a publicação anterior | 1 minuto |
| Conteúdo publicado errado pelo admin | Desfazer na própria tela (Famílias) ou republicar a versão anterior (Ferramentas > Baixar versões anteriores) | Minutos |
| Banco com problema | D1 Time Travel para um minuto anterior ao problema, ou importar a última cópia `.sql` | Minutos |
| Cloudflare inteira indisponível ou conta bloqueada | Contingência: publicar a vitrine no GitHub Pages com o domínio (opção B). Variáveis do repositório `CAROL_PAGES_BASE=/` e `CAROL_SITE_ORIGIN=https://carolcomponentes.com.br`, domínio em Settings > Pages e DNS do domínio apontado para o GitHub: registros A `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` e `www` CNAME `rpmintegragit.github.io`. O admin fica em modo demonstração até a volta | Cerca de 1 hora |
| Desistir da publicação | Voltar os servidores DNS do Registro.br para `a.auto.dns.br` e `b.auto.dns.br` | Imediato (propagação em horas) |

---

## 8. O que já está pronto e testado (V5 5.0.0, que inclui a 4.4.0)

| Peça | Arquivo |
|---|---|
| Worker de produção (site e API no mesmo endereço) | `worker/producao.ts` |
| Configuração da Cloudflare (D1, R2, domínio, arquivos, logs) | `wrangler.producao.jsonc` |
| Build do domínio (base `/`, endereço oficial no sitemap, Open Graph e links canônicos, admin sem modo demonstração) | `scripts/build-producao.mjs`, `npm run build:producao` |
| Cabeçalhos de segurança e de cache dos arquivos | gerados em `dist-producao/_headers` |
| Geração do usuário e senha do admin sem expor a senha | `scripts/gerar-acesso-admin.mjs` |
| Comandos | `build:producao`, `dev:producao`, `db:producao:local`, `db:producao`, `deploy:producao`, `marca:conferir` |
| Domínio na lista de origens permitidas da API (com e sem www) | `build/catalog-api.ts` |
| Endereços relativos dos arquivos enviados (`/api/media/...`): valem no domínio, no www e no endereço de teste | `build/catalog-api.ts`, `lib/api-client.ts` |
| Trava de marca no build (nenhuma citação ao nome antigo no site publicado) | `scripts/check-brand-dist.mjs` |
| Workflow do GitHub Pages lendo base e endereço de variáveis do repositório (contingência) | `.github/workflows/pages.yml` |
| Visualizador do catálogo e decodificadores do pdf.js servidos pelo próprio site (sem serviço externo) | `app/catalog-viewer.tsx`, `lib/pdf-view.ts`, `public/pdfjs/` |
| Páginas dos produtos que acompanham o PDF do catálogo (índice salvo nas configurações, no D1) | `lib/pdf-pages.ts`, `app/admin-catalog-pages.tsx` |
| "Qual peça aguenta?" e etiqueta de reposição com QR Code (rodam no navegador, sem servidor novo) | `app/load-finder.tsx`, `app/labels.tsx` |

Teste local de 31/12/2026 (versão 4.4.0), com o mesmo Worker, banco e armazenamento simulados: admin real (sem modo demonstração) trocou o PDF do catálogo por uma edição de teste com páginas mudadas; o painel leu o PDF e propôs as páginas novas; depois de publicar, **um visitante em outro navegador viu "Página 29" e abriu o PDF novo direto do armazenamento, na página 29, com os códigos destacados**; o quadro "Grampos e fechos" abriu na página nova; decodificadores servidos como `application/wasm` e o pdf.js como `text/javascript`; no fim o PDF original voltou. Sem erro de console.

Teste local de 30/12/2026, com o mesmo Worker e o banco e o armazenamento simulados (`wrangler dev`):

- página inicial, página de produto e página de erro: respostas 200, 200 e 404;
- cabeçalhos de segurança aplicados (`nosniff`, `SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, HSTS);
- login na área da equipe com a senha gerada pelo script, sem a faixa de modo demonstração;
- peça da abertura trocada e publicada: **um visitante em outro navegador, sem nada salvo localmente, viu a peça nova** (servida do armazenamento, 1.200 px) e a palavra nova;
- famílias trocadas na tela e publicadas: o catálogo do servidor devolveu os produtos na família nova;
- página do produto com "Catálogo Técnico Carol Componentes" e nenhuma citação ao nome antigo;
- nenhum erro no console.

Corrigido durante o teste: a API guardava os endereços de foto e arquivo com o domínio completo e o validador do catálogo só aceitava fotos em `/images/`. Agora os endereços são relativos e o validador aceita os arquivos do armazenamento e os caminhos com prefixo do GitHub Pages, sem trocar a foto pelo aviso de foto pendente.

---

## 9. Limites do plano gratuito da Cloudflare

| Recurso | Limite gratuito | Uso previsto da Carol |
|---|---|---|
| Arquivos do site (páginas, fotos, PDFs) | Requisições grátis e sem limite | Todo o tráfego de visitantes |
| Worker (`/api/...`) | 100.000 requisições por dia (zera às 21h de Brasília). Acima disso, essas chamadas recebem erro 429 até a virada | Cerca de 2 por visita (configurações e catálogo): suporta perto de 50 mil visitas por dia |
| D1 (banco) | 5 milhões de linhas lidas e 100 mil gravadas por dia, até 500 MB por banco, 2 MB por registro, volta no tempo de 7 dias | O catálogo inteiro é um registro de 1,62 MB; a API recusa acima de 1,8 MB |
| R2 (arquivos enviados) | 10 GB armazenados, 1 milhão de gravações e 10 milhões de leituras por mês gratuitos; acima disso US$ 0,0185 por GB por mês (preço para assinaturas novas desde 01/01/2027); pede cartão cadastrado | Poucos MB a algumas centenas de MB |

Atenção ao crescimento do catálogo: hoje o catálogo de 228 produtos e 2.362 medidas ocupa 1,62 MB de 1,8 MB permitidos. Um aumento grande (por exemplo, muitas famílias novas com centenas de medidas) vai pedir que o catálogo seja guardado em partes. A RPM acompanha esse número a cada carga grande.

Se um dia o volume passar desses limites, o plano pago da Cloudflare (Workers Paid) custa a partir de US$ 5 por mês.

Fontes consultadas em 30/12/2026:
- https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/d1/platform/limits/
- https://developers.cloudflare.com/r2/get-started/

---

## 10. Responsáveis

| Etapa | Carol | RPM Integra |
|---|---|---|
| Validação do conteúdo e aceite | Aprova | Ajusta |
| Registro.br e conta Cloudflare | Dona dos acessos | Executa com o acesso concedido |
| E-mail do domínio | Decide | Configura |
| Banco, armazenamento, segredos e publicação | Digita a senha do admin | Executa |
| Conferência pós-publicação | Testa no dia a dia | Roda o checklist completo |
| Google e redes | Atualiza perfis | Orienta e envia o sitemap |

## 11. Glossário

- **DNS**: a "lista telefônica" da internet; diz para onde o domínio aponta.
- **Servidores de nome (nameservers)**: quem guarda essa lista. Hoje é o Registro.br; passa a ser a Cloudflare.
- **Worker**: o pequeno programa da Cloudflare que atende a área da equipe.
- **D1**: o banco de dados (produtos, famílias, configurações, contatos, cópias de segurança).
- **R2**: onde ficam as fotos e os PDFs enviados pelo admin.
- **Certificado (HTTPS)**: o cadeado do navegador; a Cloudflare emite e renova sozinha.
