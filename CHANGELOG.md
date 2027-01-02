# V5 · referências refeitas em 7 produtos Carol pelo catálogo 01/2027 (vindo da V4 4.8.2) · 02/01/2027 · v5.4.2

- Mesma mudança da V4 4.8.2: mancais UCPA/UCT/UCFL 200, olhal DIN 580/582, pinos DIN 1481 e DIN 1530 A e punções DIN 9861 D com a lista de referências certa, a tabela de medidas e o desenho da página; a aba Dados técnicos com a tabela quebrada saiu desses produtos e dos anéis.

# V5 · anéis DIN 471 e DIN 472 com tabela de medidas e limite do catálogo (vindo da V4 4.8.1) · 02/01/2027 · v5.4.1

- Mesma mudança da V4 4.8.1: DIN 471 (144 referências) e DIN 472 (143) com as cotas do catálogo técnico Carol 01/2027 e o desenho da página; gravação do catálogo aceita até 1,95 MB.

# V5 · tabela de medidas com desenho técnico e 503 ao publicar (vindo da V4 4.8.0) · 02/01/2027 · v5.4.0

- Mesma mudança da V4 4.8.0: a aba "Medidas disponíveis" mostra o desenho técnico grande e nítido (com zoom em tamanho real) e a tabela de cotas por referência; o admin ganha a grade "Tabela de medidas" (colar do Excel, renomear e mover colunas, desenho no tamanho original). Os 49 produtos Merkbak vêm preenchidos com o catálogo Merkbak 2026 (296 de 308 referências; as 12 sem linha no fabricante ficam em branco) e 49 desenhos em 300 dpi.
- Correção do 503 ao publicar as peças da abertura: sem a cópia do catálogo inicial no Worker do domínio (partida de 80 para 2 ms), configurações gravadas sem ler os produtos e catálogo no cache por revisão. Importar pelo Excel mantém os dados técnicos e a tabela de medidas.

# V5 · salvar produto sem mandar o catálogo inteiro (vindo da V4 4.7.2) · 01/01/2027 · v5.3.2

- Mesma mudança do domínio: o admin manda só os produtos que mudaram (`lib/catalog-diff.ts`, até 40) e o D1 troca cada um no lugar (`build/catalog-patch.ts`, rota PATCH), com as mesmas regras, revisão conferida e cópia de segurança. Ordem nova e cargas grandes seguem inteiras. No GitHub Pages (modo demonstração) o admin continua gravando como antes, no navegador.

# V5 · API leve para o plano gratuito da Cloudflare (vindo da V4 4.7.1) · 01/01/2027 · v5.3.1

- Mesma correção do domínio: o plano gratuito de Workers dá 10 ms de CPU por chamada e a API gastava 30 a 60 ms em toda rota. Catálogo só lido nas rotas que precisam e devolvido sem converter, cotação e configurações pedindo ao D1 só os campos usados, senha em PBKDF2 de 10 mil iterações com troca automática do formato antigo no primeiro login. Vale quando a V5 rodar num Worker; no GitHub Pages a API é simulada no navegador.

# V5 · catálogo técnico edição 01/2027 (vindo da V4 4.7.0) · 01/01/2027 · v5.3.0

- PDF do catálogo trocado pela edição 01/2027 enviada pelas gestoras (50 páginas, idêntico ao recebido), no mesmo endereço. Quadros do catálogo técnico nas páginas 3, 13, 20, 31 e 41 e os 16 produtos que citam o catálogo remapeados (antiga 6 a 51 = nova 3 a 48), como na V4.
- Índice de páginas do visualizador refeito para o PDF novo (`node scripts/catalog-pages.mjs --gravar`, `data/catalog-pages.json`): o localizador, lendo o PDF sozinho pelos códigos e normas, achou os 16 produtos exatamente nas páginas remapeadas, e mais 32 produtos em "Nesta página".

# V5 · rodapé sem sobreposição (vindo da V4 4.6.3) · 01/01/2027 · v5.2.3

- Espaço embaixo do rodapé para o botão flutuante do WhatsApp não cobrir o crédito; "Feito por" alinhado no celular.

# V5 · catálogo técnico no celular (vindo da V4 4.6.2) · 01/01/2027 · v5.2.2

- 1 quadro por fileira no celular e 2 no tablet na seção do catálogo técnico (antes ficavam espremidos no iPhone).

# V5 · rodapé da RPM Integra e segurança (vindos da V4 4.6.1) · 01/01/2027 · v5.2.1

- Rodapé discreto "Feito por RPM Integra · ramon@rpmintegra.com.br · WhatsApp". O Gmail pessoal saiu do site.
- Política de conteúdo (CSP) básica no build de produção. O destinatário das cotações por e-mail passou a vir da variável `EMAIL_TO`, com padrão vendas@carolcomponentes.com.br.

# V5 · travas de cobrança do R2 e rolamento no admin (vindos da V4 4.6.0) · 01/01/2027 · v5.2.0

- **Travas de cobrança** (`build/r2-quota.ts`): o site bloqueia envios (e leituras fora do cache) a 80% da faixa grátis do R2, com leituras pelo cache da Cloudflare e índice dos arquivos. O vigia do servidor avisa por e-mail a partir de 50%.
- **Rolamento no admin** (`app/admin-bearing.tsx`): em destaque na entrada e no cartão de boas-vindas do Início, junto com o espaço de arquivos usado.

# V5 · correção da gravação do catálogo (vinda da V4 4.5.1) · 01/01/2027 · v5.1.1

- **Correção: gravar o catálogo pelo admin cortava dados que já existiam** (`build/catalog-api.ts`, cherry-pick da V4 4.5.1). A limpeza do servidor guardava no máximo 10 fotos por produto e cortava o código e o rótulo das medidas em 250 caracteres e as células de tabela em 300; 15 produtos têm de 11 a 45 fotos e um tem textos de até 534 caracteres. Os limites agora ficam acima dos dados reais (60 fotos e 600 caracteres).
- **R2 ligado** na conta da RPM Integra (commit 2c150a9): bucket `carol-componentes-arquivos` no `wrangler.producao.jsonc`.

# V5 · As melhorias da V4 4.5.0: catálogo técnico editável, busca nova, rolamento no topo e famílias por grupo do menu · 31/12/2026 · v5.1.0

Cherry-pick da V4 4.5.0 (commit 8f0cf8a) e do ajuste do domínio (commit 6b46fb1), como manda o `docs/V5-PLANO.md`. Tudo o que está descrito na entrada 4.5.0 da V4 vale aqui:

1. Aba "Catálogo técnico" no admin, com a seção como no site; Químicos industriais fora. Na V5, o "Ver a página" usa o mesmo visualizador do site (página certa e códigos destacados). Ao trocar o PDF na aba Catálogo PDF, as páginas dos quadros continuam reposicionadas sozinhas (4.4) e a edição deles fica na aba nova.
2. Busca nova (plural, erro de digitação, som, sinônimos, códigos e medidas, trechos de outros campos), lista do topo corrigida e peça achada pelo código aberta na medida (usa o mesmo "abrir na medida" da calculadora da 4.4).
3. Rolamento 3D no lugar da engrenagem do topo.
4. Linhas do menu com famílias por grupo e peças avulsas.

Conflitos resolvidos à mão: `lib/site-settings.ts` (índice de páginas do PDF da 4.4 junto com os textos do catálogo técnico), `app/admin-site.tsx` (a tabela de quadros saiu do Catálogo PDF, a leitura das páginas ficou), `app/experience.tsx` (importações e o "abrir na medida" da V5), CSS de 4.4 e 4.5 juntos.

# V5 · Projeto separado com as novidades da 4.4 · 31/12/2026 · v5.0.0

Pedido do Ramon (31/12/2026): tirar da V4 as três novidades da 4.4 e publicar uma V5 com todas elas, para as gestoras avaliarem sem mexer no que já validaram.

- Criada a partir do commit 208d8c0 da V4 (v4.4.1), com todo o histórico. Tem tudo o que a V4 tinha até a 4.3.0 e mais a 4.4: página do catálogo com um toque que acompanha o PDF, "Qual peça aguenta?", etiqueta de reposição com QR Code e a correção da galeria dos produtos com muitas fotos.
- Repositório próprio `rpmintegragit/carol-componentes-v5`, publicado no GitHub Pages em https://rpmintegragit.github.io/carol-componentes-v5/ pelo mesmo workflow (push na main).
- Única diferença de código para a V4 4.4.1: endereço base `/carol-componentes-v5/` (vite.pages.config.ts, generate-seo.mjs, preview-pages.mjs e workflow), nome e versão do pacote. O admin de demonstração guarda os dados separados por endereço, então o que for testado na V5 não aparece na V4.
- A V4 voltou ao conteúdo validado da 4.3.0 (v4.3.1). V4 e V5 são independentes: pedido que valha para as duas entra na V4 e vem para a V5 com cherry-pick; nunca fazer merge da V4 na V5 (o histórico da V4 tem o revert da 4.4). Regras em docs/V5-PLANO.md.

# V4 · Botões neutros no admin · 31/12/2026 · v4.4.1

- Admin, aba Catálogo PDF: os botões "Ver" (páginas dos produtos) e "Testar" (quadros) apareciam em vermelho, herdando o estilo do botão Remover. Agora ficam em azul, como as outras ações; só o Remover continua vermelho.

# V4 · Página do catálogo com um toque, "Qual peça aguenta?" e etiqueta de reposição com QR Code · 31/12/2026 · v4.4.0

Pedidos do Ramon (31/12/2026), aplicados só na V4:

1. **Fonte documental clicável, com a página que acompanha o PDF.** Nos 16 produtos que citam o catálogo técnico, "Catálogo Técnico Carol Componentes, Página 18" virou botão e abre o catálogo dentro do site, direto na página certa, com os códigos do produto marcados em amarelo (DIN 6799: 87 códigos). Funciona no iPhone, no iPad e no Android, que ignoram o "#page=" dos links de PDF. Visualizador próprio (`app/catalog-viewer.tsx`, pdf.js 6.5 versão legacy em `lib/pdf-view.ts`, baixado só ao abrir): página anterior e próxima, deslizar o dedo para trocar de página no celular, zoom, ligar e desligar o destaque, abrir e baixar o PDF e a lista "Nesta página, no site" com os produtos do site que estão naquela página (os 16 do catálogo e mais 32 achados pelos códigos, como os grampos Kifix das páginas 34 a 39). Os quadros "Consultar tabelas" da página inicial e os materiais técnicos dos produtos usam o mesmo visualizador; "Abrir arquivo" passa a apontar para o PDF atual (antes ficaria preso ao PDF antigo depois de uma troca). Página que acompanha o PDF (`lib/pdf-pages.ts`): ao trocar o PDF na aba Catálogo PDF, o próprio navegador da gestora lê o arquivo novo, acha a página de cada produto pelos códigos das tabelas, pela norma, pela referência e pelo nome, compara com o PDF anterior (ajuda nos produtos de código só numérico, como rolamentos) e reposiciona os quadros. O cartão "Páginas dos produtos no catálogo" mostra antes e depois, situação (mesma página, mudou, conferir, não achado, ajustada à mão), botão "Ver" e ajuste à mão; tudo vai para o site junto com o PDF ao publicar. O índice fica em `site.catalog.index` (com `history` dos PDFs anteriores); os dados dos produtos não mudam, o número da página é trocado só na tela. Medido: 16 de 16 produtos na página certa no PDF atual e numa edição de teste com 2 páginas a mais no começo e um bloco de 3 páginas trocado de lugar; os 6 quadros reposicionados certos. `npm run catalogo:paginas` confere o PDF do site; `npm run catalogo:paginas:gravar` refaz `data/catalog-pages.json`.
2. **"Qual peça aguenta?"** (calculadora de seleção pela carga, `lib/load-select.ts` e `app/load-finder.tsx`). Três usos: apoiar máquina (peso total dividido pelo número de apoios contra a faixa de carga de coxins, amortecedores de borracha e de mola, calços e bases), pendurar equipamento (pendurais e coxins à tração) e fixar com grampo (força dividida pelo número de grampos contra a força de retenção dos grampos e fechos). Folga de segurança ajustável (padrão 20%), filtro por família, barra mostrando onde a carga cai na faixa do fabricante, ordem pelo melhor encaixe (molas: a menor capacidade que atende; grampos: o mais compacto que segura), "Ver produto" com a medida já escolhida, "Adicionar N à cotação" com a quantidade de apoios ou grampos e "Pedir ajuda com estes dados" no fluxo de contato de sempre. Na página de cada produto com dados de carga, a ajuda "Qual medida aguenta? Calcule pela carga" mostra quais medidas daquele modelo atendem e seleciona com um toque. Cobertura: 128 dos 228 produtos (todas as medidas com número informado pelo fabricante; capacidade em N dos mancais e batentes de impacto ficam de fora). Entrada no catálogo (cartão azul abaixo do "Qual componente escolher?") e link direto `#carga`, `#carga=fixacao` ou `#carga=suspenso`.
3. **Etiqueta de reposição com QR Code** (`app/labels.tsx`, `lib/qr.ts` com uqr, `lib/replenish.ts`). Na página do produto ("Etiqueta de reposição") ou na lista de cotação ("Gerar etiquetas de reposição"): medida, quantidade a repor, local (ex.: Prensa 03), empresa, cópias e formato (folha A4 com 14 etiquetas de 99,1 x 38,1 mm, folha A4 com 8 de 99,1 x 67,7 mm, rolo de impressora de etiquetas 100 x 50 mm ou 60 x 40 mm), começar numa etiqueta qualquer para aproveitar folha usada, prévia e impressão em tamanho real. O QR abre a página do produto com o cartão "Reposição pela etiqueta" no topo e o botão "Pedir reposição no WhatsApp" com o pedido pronto (quantidade, medida, local, empresa e link). O endereço leva o id do produto: se o nome do produto mudar, o QR antigo continua funcionando. O QR foi lido por um decodificador real nos testes.
4. **Correção no site publicado**: nos produtos com dezenas de fotos (ex.: grampo KF-010 com 45 fotos), a fila de miniaturas esticava a coluna da foto para 3.684 px; a foto saía gigante e cortada e o "Salvar componente" ficava fora da tela. A coluna agora respeita a grade.
5. **Infra**: decodificadores do pdf.js (JPEG 2000, JBIG2, perfil de cor) servidos em `/pdfjs/` e sincronizados com a versão instalada antes de cada build (`scripts/sync-pdfjs-assets.mjs`); prévia local (`scripts/preview-pages.mjs`) com os tipos .mjs, .wasm e .json.

Validação: `npx tsc --noEmit`; lint sem erro nos arquivos novos e sem erro a mais nos arquivos antigos; `npm run build:pages`, `npm run build` e `npm run build:producao` sem erro, trava de marca aprovada; Playwright no build final: visualizador (página 18 com 87 códigos, Nesta página, quadro da página 34, iPhone com deslize), admin trocando o PDF por uma edição nova (16 produtos e 6 quadros nas páginas novas, ajuste à mão, publicação e site abrindo o PDF novo na página nova), calculadora (apoio, grampo, filtro, cotação, ajuda no produto), etiqueta (medida obrigatória, QR decodificado, 3 cópias, PDF A4 na posição certa, leitura no iPhone, WhatsApp pronto, produto renomeado), regressão das versões 4.1 a 4.3 (admin, famílias e peças da abertura) e varredura de 320 a 1920 px, tudo sem erro de console.

# V4 · Peças da abertura pelo admin, famílias em massa, marca única e preparação do domínio · 30/12/2026 · v4.3.0

Pedidos do Ramon e das gestoras (30/12/2026), aplicados só na V4:

1. **Peças da abertura pelo admin** (aba nova "Peças da abertura", `app/admin-hero.tsx`). As três peças que giram no topo agora vêm das configurações do site (`hero.pieces` em `lib/site-settings.ts`); sem nada salvo, valem as três originais. Cada peça pode ser trocada enviando uma imagem (botão ou arrastar e soltar) ou escolhendo a foto de qualquer produto do catálogo. A imagem passa pelo mesmo tratamento das peças originais (`lib/hero-image.ts`, no navegador): fundo branco removido a partir das bordas com borda suave, opção de limpar o fundo dos furos, recorte da peça, quadro quadrado de até 1.200 px com a peça ocupando 90% e WebP com transparência. Escala no centro, escala no anel e área de clique são calculadas sozinhas, então a animação continua igual com qualquer imagem. Travas: formato (JPG, PNG, WebP), arquivo até 15 MB, peça com menos de 600 px no lado maior bloqueada, fundo que não sai bloqueado, ficha técnica, tabela, texto ou várias peças soltas bloqueadas (contagem de partes; medido no catálogo: fotos dão 1 parte, fichas 13 a 24), páginas do catálogo e fotos pequenas bloqueadas já na escolha, avisos para resolução abaixo de 1.000 px, peça encostada na borda, peça muito comprida e muito branco depois do recorte. Conferência antes de usar, com a peça no azul do site e o laudo. Campos de palavra em destaque, legenda, produto aberto no clique e ajuste fino de tamanho (80% a 120%); prévia com a animação real (`HeroOrbit`, o mesmo componente do site); orientações de como ter o melhor resultado. No site, imagem que não carregar volta sozinha para a peça original daquela posição.
2. **Nome antigo trocado por Carol Componentes** em todo o site: 16 produtos (endereços sem o prefixo antigo, "Fonte documental: Catálogo Técnico Carol Componentes, Página N", títulos de documentos, notas técnicas, resumo e origem), links para o site antigo trocados pelo catálogo PDF da Carol na mesma página, pasta de imagens renomeada para `public/images/products/carol-componentes/` e a seção de redes sociais que já estava fora do site (com link antigo) removida do código. Imagens das páginas do catálogo (OCR das 16 páginas) e os PDFs (texto e metadados) conferidos: nenhuma citação. Proteção para o que vier depois: `lib/brand.ts` limpa textos, endereços e links no admin (catálogo, configurações, Excel, planilha de famílias), no Worker e na coleta de catálogo (`scripts/catalog-publish-harvest.mjs`); `scripts/clean-old-brand.mjs` limpa o catálogo do projeto; `scripts/check-brand-dist.mjs` faz o build falhar se o nome antigo aparecer em qualquer arquivo publicado. O histórico da coleta (`data/harvest`, fora do site) continua com a origem original, para rastreabilidade.
3. **Famílias em massa** (aba nova "Famílias", `app/admin-families.tsx`, regras em `lib/families.ts`): classificar na tela (marcar produtos na coluna da esquerda e mandar com a setinha para a família da direita, menu "Mover para", arrastar e soltar no computador, criar família nova, desfazer por produto) ou pela planilha Excel (`lib/families-excel.ts`): modelo com exemplos reais, planilha com todos os produtos e a família de hoje, lista de famílias com seleção na célula e aba de instruções; conferência antes de aplicar (muda, sem mudança, família nova, com problema), com sugestão para erro de digitação, código de medida aceito, repetidos e linhas em branco tratados e download das linhas com problema. Opção de atualizar as linhas do menu junto. Publicação com cópia de segurança e botão Desfazer.
4. **Preparação do domínio carolcomponentes.com.br** (`docs/PUBLICACAO-DOMINIO.md`): Worker de produção com site e API no mesmo endereço (`worker/producao.ts`, `wrangler.producao.jsonc`, D1 e R2), build do domínio (`npm run build:producao`, base `/`, endereço oficial no sitemap e nos links canônicos, `_headers` de segurança e cache), gerador do acesso do admin sem expor a senha (`scripts/gerar-acesso-admin.mjs`), comandos de banco e publicação, domínio na lista de origens da API e workflow do Pages lendo base e endereço de variáveis do repositório. Testado localmente com `wrangler dev` (login, peças, famílias, visitante novo vendo as mudanças, produto, 404, cabeçalhos).
5. **Correções encontradas no teste do Worker**: endereços de fotos e arquivos enviados passam a ser relativos (`/api/media/...`, válidos no domínio, no www e no endereço de teste); o validador do catálogo aceita esses endereços e os caminhos com prefixo do GitHub Pages (antes trocaria as fotos pelo aviso de foto pendente); pedidos da mesma origem sempre aceitos pela API.

Validação: `npx tsc --noEmit`; lint sem erro nos arquivos novos; `npm run build:pages`, `npm run build` e `npm run build:producao` sem erro, com a trava de marca aprovada (e reprovando um arquivo de teste com o nome antigo); Playwright no admin (travas de resolução, fundo e ficha técnica, foto real, PNG transparente, foto do catálogo, publicação e o site girando com as peças novas; famílias na tela, arrastar e soltar, planilha com todos os casos, criação de família, desfazer) sem erro de console; admin em 390, 820 e 1024 px sem rolagem lateral; Worker de produção local de ponta a ponta.

# V4 — Faixa das linhas legível no iPhone — 29/12/2026 — v4.2.1

- No iPhone a faixa das linhas aparecia cinza-clara com as letras quase invisíveis (aviso do Ramon pelo celular). Causa: o desfoque (backdrop-filter) do cabeçalho; no iOS ele corta o que fica fora da caixa do cabeçalho, e no celular a faixa fica logo abaixo dela. O mesmo corte afetaria o menu do celular e o painel das linhas no Safari.
- Correção: cabeçalho com fundo azul sólido, sem desfoque e sem recorte; a lista das linhas também tem fundo próprio. A trava contra rolagem lateral saiu do hero e foi para o main.
- Validação: WebKit (motor do Safari) com perfil de iPhone 13 e de computador, faixa azul, menu e painel abrindo; Chromium de 320 a 1920 px sem rolagem lateral nem erro de console.

# V4 — Topo e hero azuis no visual da referência das gestoras — 29/12/2026 — v4.2.0

Pedido das gestoras (imagem de referência, 29/12/2026): "fundo azul, letras brancas e destaques em laranja", o mais próximo possível da referência, com animação fluida e profissional.

- **Hero novo** (`app/hero.tsx` + `app/hero.css`, no lugar do antigo hero de movement.tsx): fundo azul-marinho com luzes, engrenagem e linhas de luz; título branco com a barra laranja e a palavra em laranja; busca, "Explorar componentes" (laranja), "Catálogo técnico" e "Atendimento próximo" como na referência. As três peças reais (Flexionar no centro, Nivelar no alto, Amortecer embaixo) ficam em volta de um anel laranja e azul.
- **Movimento**: entrada coreografada (linhas do título subindo, anel, peças, legendas); a cada 6,5 s as peças trocam de lugar girando em volta do anel (a do alto entra no centro em espiral, a do centro sai para baixo e a de baixo sobe pelo arco laranja), com ângulos acumulados para girar sempre no mesmo sentido; flutuação leve, luz correndo pelo anel e pela linha laranja, engrenagem girando devagar, parallax com o mouse e com a rolagem. Só transform, opacity e variáveis CSS (@property). Para com o mouse em cima, com foco, com a aba oculta e com o hero fora da tela; com "reduzir movimento" fica tudo parado.
- **Topo azul** (`app/v4-tema.css`): cabeçalho, faixa das linhas e menu do celular em azul-marinho com letras brancas; logotipo em branco e laranja (`public/images/brand/carol-symbol-light.png`, recolorido do símbolo oficial) com a barra laranja embaixo; WhatsApp em botão contornado; contador da seleção em laranja.
- **Fonte**: Montserrat (`public/fonts/montserrat-latin-var.woff2`, variável 400–800, 38 KB, pré-carregada) no topo, no hero e nos títulos das seções, a mesma linha geométrica do logotipo oficial. Textos corridos seguem em Source Sans e os nomes de produto em Barlow.
- **Destaques em laranja** no site inteiro (variável --yellow agora #f39a16) e **rodapé azul** com o logotipo claro (`public/images/brand/carol-logo-light.png`).
- **Admin**: na aba Textos do site, a palavra entre asteriscos fica em laranja (padrão `Conectando\n*peças*,\nsoluções\ne indústrias.`); a prévia mostra o hero azul.
- Botão flutuante do WhatsApp escondido no começo da página inicial em telas a partir de 641 px (o topo já mostra o WhatsApp); aparece depois de 420 px de rolagem.
- Limpeza: 133 regras do hero antigo removidas de movement.css (página inteira idêntica pixel a pixel em 1440 e 390 px antes e depois).

Validação: `npx tsc --noEmit`, `npm run build:pages` e `npm run build` sem erro; Playwright de 320 a 1920 px sem rolagem lateral nem erro de console; troca das peças e entrada conferidas quadro a quadro; movimento reduzido; fluxo do admin (PDF do catálogo, marca nova, linha, horário, frase com duas palavras em laranja) refletindo no site.

# V4 — Linhas de produtos no topo e site mantido pelo admin — 29/12/2026 — v4.1.0

Pedidos das gestoras da Carol (WhatsApp de 29/12/2026), todos aplicados só na V4:

1. **Linhas de produtos fixas na horizontal** abaixo do cabeçalho (8 linhas: Rolamentos, Mancais e Buchas · Terminais de Rótulas e Rótulas · Anéis e Pinos Elásticos · Linha para Ferramentarias · Chavetas · Grampos de Fixação e Fechos · Amortecedores de Impacto · Termoplásticos e Termofixos). Ao passar o mouse abre um painel com as famílias da linha e, passando por cada família, as peças com foto; clique filtra o catálogo pela linha ou pela família. Celular e tablet: faixa com rolagem lateral, toque abre o painel, linhas também no menu; no celular a faixa some ao descer a página e volta ao subir. Divisão inicial: 228 produtos distribuídos (Terminais de Rótulas e Chavetas ainda sem peças cadastradas: mostram convite para consulta). A seção do fim da página passou a "Todas as linhas e famílias" na mesma organização. `lib/family-groups.ts` (agrupamento antigo) removido.
2. **Catálogo PDF pelo admin**: arquivo, capa, legenda e páginas dos quadros técnicos editáveis. Capa 01/2027 enviada pelas gestoras já aplicada (`public/images/catalog/capa-catalogo-2027.webp`); o PDF continua o de 60 páginas até elas enviarem o novo.
3. **Horário**: segunda a quinta 08h–12h · 13h–17h30; sexta 08h–12h · 13h–17h (site e dados estruturados para o Google).
4. **Marcas**: o clique abre o catálogo PDF da marca, não mais o site do fabricante; marcas, logos e PDFs mantidos pelo admin, com cadastro de marcas novas; carrossel parado e centralizado quando todas cabem, em movimento quando passam da largura. Kifix configurada com o catálogo 2026 de distribuidor Carol (`public/downloads/suppliers/kifix/2026/`, registrado em `data/harvest/supplier-documents.json`).
5. **Topo**: sem o item "Produtos"; logo e letras maiores; telefone e e-mail ao lado do botão WhatsApp, que mostra o número. Em telas menores telefone e e-mail vão para a faixa escura do topo e para o menu.

Admin reorganizado em abas (ver docs/ADMINISTRACAO.md). Também: link morto "Nas redes" do rodapé trocado por "Onde estamos" e "Marcas e catálogos"; endereço, telefone, mapa, WhatsApp das cotações, frase do início e linha do tempo passam a vir das configurações.

Validação: `npx tsc --noEmit`, `npm run build:pages` e `npm run build` sem erro; Playwright em 390, 768, 1024, 1200, 1280, 1366 e 1440 px sem rolagem lateral nem erro de console; fluxo completo no admin (trocar PDF do catálogo, cadastrar marca com logo e PDF, incluir peça numa linha, mudar horário, editar produto com linha) refletindo no site, inclusive na aba já aberta.

# V4 — Projeto separado, cópia idêntica da V2 v2.10.3 — 29/12/2026 — v4.0.0

- Criada a partir do commit e0a8927 da V2 (v2.10.3), com todo o histórico, conteúdo, catálogo (228 produtos / 2.362 referências) e funções iguais.
- Repositório próprio `rpmintegragit/carol-componentes-v4`, publicado no GitHub Pages em https://rpmintegragit.github.io/carol-componentes-v4/ pelo mesmo workflow (push na main).
- Única diferença de código: endereço base `/carol-componentes-v4/` (vite.pages.config.ts, generate-seo.mjs, preview-pages.mjs), nome e versão do pacote e nome do workflow. O admin de demonstração guarda os dados separados por endereço, então não se mistura com a V2 nem com a V3.
- V2, V3 e V4 são independentes: correção feita numa não vai para as outras sozinha.

# V2 — Barra de comparação legível — 15/12/2026 — v2.10.3

- O texto "N peças selecionadas" e o botão de fechar da barra de comparação saíam em azul-escuro sobre o fundo marinho (ilegíveis). Agora em branco. Validação: cor medida no navegador (texto e botões rgb 255,255,255), build:pages e build (Worker) OK.

# V2 — Administração funcionando no GitHub Pages e mensagens em português — 15/12/2026 — v2.10.2

- **/admin entra no Pages**: o servidor antigo (Worker no chatgpt.site) recusa o endereço rpmintegragit.github.io por CORS, e o login mostrava "Failed to fetch". No build estático as rotas /api/* agora rodam no próprio navegador (lib/static-backend.ts, IndexedDB separado por endereço de publicação): login de demonstração (usuário admin, senha simples definida pelo Ramon para o site modelo), catálogo com revisão e cópias de segurança, fotos, contatos recebidos, e-mail formatado, Excel e botão Restaurar catálogo original. O site aberto no mesmo navegador mostra as alterações. Publicar o Pages com VITE_CAROL_API_ORIGIN volta a usar um servidor real.
- **Voltar ao site** e o nome Carol Componentes do cabeçalho do admin levavam para a raiz rpmintegragit.github.io (404): o endereço era deduzido por uma expressão fixa que não reconhecia /carol-componentes-v2/. Agora vem do próprio caminho da página.
- **Erros técnicos em inglês viram português** (lib/friendly-error.ts): falha de rede, tempo esgotado, resposta inesperada, armazenamento cheio, planilha inválida, imagem ilegível e bloqueio do navegador; balões nativos de validação (campo obrigatório, mínimo de caracteres etc.) também em português; falha ao carregar uma parte da página mostra aviso com botão Recarregar.
- Caminhos de imagem da API reconhecem qualquer publicação /carol-componentes(-vN)/ e usam a base do build.
- Validação: tsc 0 erros, build:pages e build (Worker) OK, Playwright com navegador em inglês: balão "Preencha este campo.", senha errada, login, 228 produtos, edição refletida no site, restauração, Voltar ao site e link do cabeçalho em /carol-componentes-v2/, 0 erros de console.

# V2 — Correções do celular e resiliência do formulário — 13/11/2026 — v2.10.1

- **Vitrine do hero centralizada no círculo em todas as larguras** (posições em px espelhando as órbitas por breakpoint, desvio 0px medido em 320/390/560/800/1120/1440) e peças ~15% maiores; `overflow-x:clip` no hero como proteção.
- **Consulta de CNPJ com fallback direto ao OpenCNPJ** quando o servidor de apoio não responde (a origem nova do GitHub Pages não está na lista de CORS do Worker antigo) — testado ao vivo com cadastro real.
- **Formulário nunca mais trava com "Load failed"**: o link do WhatsApp é montado no próprio navegador; se o registro interno estiver fora do ar, o cliente segue para o WhatsApp mesmo assim (erros de validação reais do servidor continuam sendo exibidos).
- Validação: tsc 0 erros, build OK, Playwright 9/9 (centragem, scroll, CNPJ fallback, submit com servidor derrubado).

# V2 — Busca inteligente e vitrine viva no hero — 13/11/2026 — v2.10.0

- **Busca com tolerância**: nova camada de busca (lib/search.ts) que mantém os resultados exatos no topo e acrescenta plural/singular, sinônimos do vocabulário industrial (manopla→manípulo, sapata→pé nivelador, parabolt→chumbador etc.) e erro de digitação (distância 1–2 em palavras longas: "rolamente", "vertcal"). Aplicada na busca do topo e no filtro do catálogo; consulta vazia e ordenações preservadas.
- **Hero novo**: o manípulo que girava no hover deu lugar a uma vitrine com as três peças (Amortecedor Tradicional com Chapa, Mola Flex 2 Chapas, PNA Pé Nivelador) em revezamento automático a cada 6 s com crossfade suave, flutuação leve e inclinação 3D sutil ao mouse; as duas peças fora do palco viram seletores laterais com os verbos Amortecer/Flexionar/Nivelar; rótulo técnico acompanha a peça ativa. Pausa no hover, ordem inicial aleatória, respeita redução de movimento.
- **Imagens do hero com transparência real** (public/images/hero/, 22–32 KB cada) geradas por scripts/generate-hero-alpha.py (flood-fill do fundo a partir das bordas) — elimina o truque de blend que falhava dentro de perspective.
- Validação: tsc 0 erros, build:pages OK, Playwright 12/12 (vitrine + 6 consultas com typo/sinônimo/plural + exato no topo), mobile sem scroll lateral.

# V2 — Identidade comercial e navegação por famílias — 12/11/2026 — v2.9.0

- Slogan novo no hero: "Conectando peças, soluções e indústrias." + subtítulo oficial.
- Menu "Produtos" (antes "Componentes") com mega menu de famílias no hover (desktop), agrupado em 5 grupos editoriais (lib/family-groups.ts); clique filtra o catálogo.
- Filtro de fornecedor removido da barra lateral; Quimatic removida das marcas; carrossel de marcas movido para o fim da página; nova seção "Todas as famílias" (app/families-index.tsx) antes dele.
- Linha do tempo com os textos oficiais do cliente (1984, 1994, 2007, 2026).
- Removidas as seções de redes sociais e de formas de pagamento; horário atualizado (seg–qui 08h–12h·13h–18h, sex até 17h).
- Texto pré-preenchido do WhatsApp sem dados do cliente (CNPJ/telefone/nome ficam só no registro interno) — montado no cliente e também corrigido na rota do Worker.
- Ícones trocados entre "Cotar este componente" e "Comparar".
- SEO/divulgação: JSON-LD de negócio local (endereço, telefone, horários) na home; Google Analytics/Ads opcional via env CAROL_GA_ID (sem ID, nenhum rastreador).
- Preview local agora serve index.html de subpastas (igual ao GitHub Pages).
- Validação: tsc 0 erros, build:pages OK, bateria Playwright 24/24 (desktop e 390px; formulário com interceptação confirmando WhatsApp sem dados pessoais).

# V2 — Performance, SEO e mobile (RPM Integra) — 12/11/2026 — v2.8.0

## Peso de página, imagens e fontes
- **Imagens de produto otimizadas**: gerados 2.212 arquivos WebP (`.thumb.webp` 480px para cards e `.large.webp` 1400px para a galeria) por `scripts/generate-webp.py` (idempotente; originais preservados). Novo componente `app/pic.tsx` serve a variante correta com fallback automático ao original. Primeira carga da home caiu de ~5,4 MB para menos de 1 MB em rede real.
- **Fontes em WOFF2**: os 9 arquivos TTF (Barlow e Source Sans) ganharam versão .woff2 (~70% menores), com `src` em cascata woff2→ttf e preload dos dois pesos principais em `static/index.html`.
- **Code-split do catálogo**: `static/client.tsx` agora carrega a experiência via `lazy()`; o bundle inicial do Pages caiu para ~62 KB gzip e o catálogo chega como chunk separado.

## SEO (GitHub Pages / Cloudflare Pages)
- **228 páginas estáticas por produto** em `produto/<slug>/index.html` (HTTP 200) com título próprio, meta description, canonical, Open Graph com foto e JSON-LD Product (sem preço, conforme regra do projeto). Geradas por `scripts/generate-seo.mjs`, encadeado no `build:pages`.
- **sitemap.xml (229 URLs), robots.txt e Open Graph na home.** Origem configurável por `CAROL_SITE_ORIGIN` (padrão rpmintegragit.github.io) para a migração futura de domínio.

## Mobile e vitrine
- **Eliminado o scroll horizontal** em 320/390/768/1024/1440 px. Causas corrigidas: carrossel de marcas sem clip (`.brand-window`), grid do catálogo sem `min-width:0` (um `<select>` ditava 826px de largura mínima), faixa de filtros sem rolagem própria e paginação sem quebra de linha.
- **Scans de tabela de catálogo** (arquivos `pagina-N`) agora são exibidos como documento (fundo branco, `object-fit:contain`) via `data-doc`, sem inventar fotos — regra do projeto preservada.
- **"Preço sob consulta" repetido** nos cards deu lugar ao aviso discreto "Cotação pelo WhatsApp" (`.quote-hint`); a página do produto mantém o texto completo.
- **Botão flutuante do WhatsApp** vira disco compacto no celular e deixa de cobrir conteúdo.

## Validação e limites
- `npx tsc --noEmit`, `npm run build:pages` e `npm run build` (Worker) com 0 erros; teste em navegador real (Playwright) nas 5 larguras e na página de produto pré-renderizada.
- Limites: as páginas estáticas de produto dependem do `build:pages`; o zoom da galeria continua servindo o arquivo original em resolução máxima; nada foi alterado na V1 nem nos dados do catálogo.

# V2 — Catálogo preparado para reconstrução — 19/10/2026

## Inversão de filtros (Fornecedor no topo), padronização integral de famílias e mitigação de cache Pages — 20/10/2026

- **Inversão da ordem de filtros laterais**: O filtro de **Fornecedor** foi reposicionado no topo da barra lateral, vindo antes do filtro de **Famílias**, facilitando a navegação direta por fabricante oficial (Vibra-Stop, Merkbak, Kifix, HCH, Seeger-Orbis e Padrão DIN).
- **Escopo dinâmico e reativo de famílias**: A lista de famílias agora é recalculada dinamicamente conforme o fornecedor selecionado. Ao selecionar Merkbak, por exemplo, o menu exibe imediatamente suas 16 famílias funcionais e contagens exatas (`Todas de Merkbak (49)`, `Alavancas (2)`, `Botões (2)`, `Cabos (13)`, `Knobs (5)`, `Volantes (6)`, etc.). Ao selecionar "Todos os fornecedores", consolida as famílias de todo o catálogo.
- **Padronização total de famílias (228 produtos)**: Todas as categorias de produtos de `data/catalog.json` foram auditadas e normalizadas por família funcional:
  - *Merkbak (49 produtos)*: Alinhado 100% às 16 famílias técnicas da V1 e catálogo oficial (Alavancas, Botões, Buchas para rolamento, Cabos, Chaves de Fecho, Dobradiças, Engrenagens, Esferas de Baquelite, Knobs, Maçanetas, Manípulos, Manivelas, Pés Niveladores, Puxadores, Visores de Óleo, Volantes).
  - *Kifix (98 produtos)*: Removido rótulo genérico de lançamentos; distribuído em famílias funcionais de fixação mecânica (Grampos verticais, horizontais, pneumáticos, tensores, torpedo, C e sargentos, alicates de fixação, posicionadores, ponteiras, mesas de solda, etc.).
  - *Vibra-Stop (65 produtos)*: Organizado por tipo antivibratório (Amortecedores de mola, borracha, batentes industriais, coxins amortecedores, calços/ventosas/arruelas, bases e pendurais HVAC).
  - *Normas Mecânicas (16 produtos)*: Famílias de Rolamentos de esferas (HCH), Mancais industriais, Anéis de retenção (Seeger-Orbis), Molas prato e Normas DIN.
- **Proteção do catálogo no GitHub Pages**: Evitada sobrescrita do catálogo estático de 228 produtos por chamadas à API remota caso a base do Worker ainda não tenha sido sincronizada.
- **Testes automatizados e compilação**: Validados localmente com 0 erros em `npx tsc --noEmit`, `npm run build:pages` e teste E2E Playwright de layout e reatividade de filtros.

## Catálogo V2 100% coletado, reconciliado e unificado — 20/10/2026

- **Coleta e publicação total**: 228 produtos e 2.362 referências técnicas ativas em data/catalog.json, sem preços, prazos ou estoques de terceiros.
- **Vibra-Stop**: 65 produtos e 405 variantes 100% coletados e confrontados com os catálogos edição 2026 (catalogo-de-produtos.pdf e catalogo-molas-site-ago-2026.pdf). A regra de Ramon foi aplicada integralmente (PDF prevalece sobre o site, com reconciliação documentada em data/harvest/reconciliations/vibra-stop-2026.json).
- **Merkbak**: Todas as 18 categorias concluídas (50 produtos coletados com fotos de alta resolução, abas técnicas de material/aplicação/acabamento e medidas).
- **Kifix**: Todas as 29 famílias concluídas (98 produtos e 629 variantes; tabelas dimensionais completas, fotos PNG originais e desenhos técnicos esquemáticos de /desenhos_produtos/ incorporados localmente; arquivos restritos a login isolados da vitrine).
- **Carolfix**: 16 produtos de normas mecânicas (1.020 variantes) extraídos do catálogo técnico oficial de 60 páginas (rolamentos rígidos, mancais UCPA/UCT/UCFL, porcas KM e travas MB, anéis de retenção DIN 471/472/6799, molas prato DIN 2093, arruelas DIN 137, pinos DIN 1481/7/1530 e parafusos olhal DIN 580/582). Produtos revendidos foram mantidos sob seus fabricantes originais (Merkbak/Kifix), evitando duplicação.
- **Reindexação e IDs particionados**: IDs de produtos e variantes organizados em faixas exclusivas por fornecedor (Vibra: 200000+, Merkbak: 201000+, Kifix: 202000+, Carolfix: 203000+).
- **Compilação e integridade**: Validados com êxito npx tsc --noEmit, npm run build:pages e npm run build (Vinext Worker). Fila persistente queue.json (148 sementes) e ledger status.json 100% finalizados.

## PDFs 2026 e início da coleta contínua Vibra-Stop — 20/10/2026

- Base Elevada Kifix: desenho técnico JPG público de alta resolução incorporado à galeria e à aba técnica; removido o documento restrito que antes levava ao site do fornecedor. A V2 agora oculta materiais não armazenados localmente, sem expor links diretos de fonte na aba. Vídeos públicos aparecem em player integrado no detalhe, inclusive o MP4 Vibra-Stop, sem botão externo.
- Identificadores Vibra-Stop passam a incluir a família quando o mesmo `model` existe em linhas diferentes; a colisão “Sem Chapa” foi reparada e a Mola Simples recolhida separadamente. Um modelo com tabela fora do padrão segue `blocked` para análise; nenhum item em revisão foi publicado.
- Ramon definiu que os PDFs são sempre a autoridade técnica sobre o site. A ordem obrigatória é coletar todos os modelos do fornecedor, depois confrontar os PDFs e alterar somente os campos necessários. A edição pública de agosto/2026 do catálogo de molas é a revisão mais recente; a cópia recebida de abril/2026 permanece guardada.
- Coleta Vibra-Stop avançou além dos três primeiros modelos, mantendo cada ficha, foto original, documento, vídeo oficial e snapshot no estágio `needs_review`, sem alterar o catálogo público. Contagens e próxima URL estão no ledger. Corrigido o extrator de descrições para que não inclua tabela e rodapé quando uma família não tiver todos os rótulos; fichas já coletadas foram regeneradas a partir do snapshot bruto.
- Dois catálogos atualizados Vibra-Stop recebidos, preservados em `public/downloads/suppliers/vibra-stop/2026/` e registrados com SHA-256 e páginas em `data/harvest/supplier-documents.json`. Manual vivo agora exige confronto de todos os produtos com catálogos/datasheets após terminar cada fornecedor, com resolução documentada de divergências e preservação da foto original quando não houver imagem nova.
- O PDF de molas atualmente público no fabricante difere do anexo recebido apesar de ambos indicarem “Edição 2026”: a revisão pública com criação em agosto modifica as páginas 26 e 31, incluindo dimensões da Mola Sísmica Plus. Ambas as cópias ficaram preservadas; a revisão pública foi marcada como candidata preferencial, sujeita à conferência por código. O catálogo geral enviado é idêntico ao público por SHA-256.
- Corrigida a descrição do piloto Tradicional com Chapa: a edição 2026 distingue o modelo de chapa do modelo de dois furos. Ficha e catálogo 2026 vinculados no detalhe.
- Coleta real retomável iniciada pela Vibra-Stop: Malha de Aço (5 referências), Sem Chapa (6) e Chapa + 2 Furos (3) baixados com fotografias, imagens técnicas e fichas PDF. Permanecem em `needs_review` e fora da listagem ativa até conferência. A Malha de Aço tem divergência entre catálogo 2026 (malha galvanizada), ficha 2025 (inox 304) e texto genérico do site (borracha); não foi inventada especificação definitiva.
- Site V2 do ChatGPT passou a acesso público por decisão do proprietário. A correção da página inicial foi publicada na versão 4; a raiz e a API responderam HTTP 200, e a navegação desktop/móvel dos 4 pilotos foi testada também no GitHub Pages. A V1 permanece congelada.

## Pilotos técnicos e continuidade de coleta — 20/10/2026

- Quatro produtos-piloto coletados e preparados para a V2: Vibra-Stop Tradicional com Chapa (6 referências, ficha PDF, fotos/aplicação/instalação, vídeo oficial por link), Merkbak V2R sem alma (6 medidas, duas imagens, três abas), Kifix Base Elevada (9 referências e 3 imagens; ZIP de desenhos requer login) e Carolfix Anel de Retenção para Eixo Liso (24 códigos da página 18 do PDF).
- Catálogo ativo passa a 4 produtos/45 referências, sem preços ou prazos de fornecedores. Filtro por fornecedor, dados técnicos dimensionais, documentos e aba de vídeo no detalhe. Hero deixa de depender dos IDs arquivados da V1. Regra de duplicação: fornecedor prevalece; Carolfix só entra quando exclusiva.
- Imagens originais locais por produto, manifesto de arquivos com origem/hash, mapa de 148 sementes e fila retomável. Manual vivo `01 ORIENTAÇÕES PARA NOVAS IA's.md` para Codex/Antigravity em Ubuntu + Playwright. Vídeo Vibra-Stop de ~140 MB não foi hospedado no Git; desenho Kifix restrito não foi baixado. Anomalia `d3=45,6` da referência Carolfix 525.160 pendente de revisão técnica.
- API D1 da V2 migra somente o estado inicial vazio e intocado para os pilotos, sem sobrescrever revisão administrativa. TypeScript, builds Pages/Worker e navegação Playwright 390/1440 px validados.

- Catálogo de 50 produtos/290 medidas da V1 arquivado em `data/archive/catalog-v1.json`, fora da listagem ativa, com restauração assistida por `scripts/catalog-restore.mjs`.
- Catálogo ativo iniciado vazio. API da V2 passa a usar estado próprio `catalog_v2` e o frontend aponta para o Site V2; nenhuma leitura ou gravação de catálogo usa o Site original.
- TypeScript, build GitHub Pages e build Worker passaram. O acervo antigo e os arquivos técnicos permanecem disponíveis no histórico Git e no arquivo de backup.

# V2 — Base independente — 19/10/2026

- Projeto duplicado a partir da versão 2.7.0 para uma nova linha de evolução, preservando o site anterior sem alterações.
- Novo repositório e GitHub Pages em `carol-componentes-v2`, com prefixo estático próprio.
- Novo projeto de hospedagem no ChatGPT Sites, sem reutilizar a identidade de publicação do site congelado.
- TypeScript e build estático validados antes da primeira publicação da V2.

# 2.7.0 — Identidade oficial em todo o primeiro site — 10/10/2026

- Azul-marinho, dourado e superfícies claras no catálogo, produto, diálogos, validação, privacidade e administração.
- Contraste de texto e foco revistos; verde reservado a WhatsApp e estados semânticos.
- Novo título de contato: “Encontre a solução para sua indústria.”
- Metadados de navegador e web app alinhados à identidade. Recursos e segundo site preservados.

## 2.6.0 — 2026-10-07
Logo oficial no cabeçalho, rodapé, favicon ICO e ícones iOS/PWA. Reset administrativo por segredo versionado no servidor, revogando sessões antigas uma vez; troca inicial opcional.

## 2.4.0 — 2026-10-06
- Corrige o reconhecimento de caminhos de imagens recebidas da API após o transform do Pages, inclusive fotos técnicas em descrições. Regressão verificada com imagens realmente carregadas.
## 2.5.0 — 2026-10-07
Produtos salvos entram no contador superior e na seleção enviada ao WhatsApp/e-mail. Uma referência já especificada não é duplicada pelo favorito. Medidas ausentes são sinalizadas; quantidades e remoção funcionam na seleção. Ícone de salvar com contraste e preenchimento visíveis. Validação em navegador com persistência e payload de contato interceptado, sem envio real.

- Marca Componentes Industriais na mesma linha; remove a repetição acima do título; CTA Chamar no WhatsApp e assinatura discreta do autor.
- Administração: botões de ação alinhados, galeria de até 10 fotos, seleção/remoção de principal, categorias existentes e cadastro de nova categoria.
- Endereço gerado automaticamente por nome, com sufixo para duplicidade; produtos existentes mantêm o endereço ao editar.
- Galeria de miniaturas no produto público; ícones de tela inicial iOS/Android, manifest standalone e nome curto Carol.
- Testes: home/produto/admin com dados de API, cadastro com duas fotos em R2 local, marca e responsividade 320/390/768/1024/1440.

## 2.3.0 — 2026-10-06
- Timeline vinculada à própria linha, progressão reversível de 1984 a 2026 e traço mais espesso; remoção da nota visível solicitada.
- Marca capitalizada, CTA WhatsApp verde, ícone de comparação em colunas e catálogo visual maior.
- Navegação Pages interna; validação externa removida.
- Administração autenticada, catálogo D1 compartilhado, CRUD, 12 destaques, Excel completo, prévia de substituição e snapshots.
- Consulta OpenCNPJ e mensagens empresariais formatadas; e-mail condicionado ao provedor configurado.
- Foto PBF recuperada da origem; registro em data/image-recovery-v23.json.

# Histórico

## 2.2.0 — 06/10/2026
História em QUATRO marcos cronológicos (1984/2000/2014/2026), frase de impacto e alinhamento superior; substitui completamente os três passos comerciais. Datas intermediárias propostas, conforme autorização, identificadas para validação. Logos sociais ampliados e links corrigidos. Localização apenas Nosso ponto de encontro. Carrossel compacto com cinco marcas, pausa acessível e catálogos/seleções ilustrativas. Treze logos individuais de pagamento. Contatos/horários físicos e virtuais com novo domínio, único WhatsApp Joinville. Comparação vertical móvel em cartões, foco/abertura de produto preservados. Corrigido overflow em 320 px.

Segundo alvo de build para GitHub Pages, reutilizando interface/dados/assets, com base de URL e 404 SPA; frete local estimado e contato com rascunho no dispositivo, sem e-mail/D1. Workflow de publicação, scripts de prévia, AGENTS.md, handoff detalhado e manual de domínio/continuidade. Arquitetura Worker/Sites preservada. TypeScript/build estático e navegação/layout móvel passaram; publicação depende da configuração/audiência autorizada no GitHub.


## 2.1.0 — 06/10/2026
Volante com entrada de rotação após carregar a imagem, giro de 155° no hover e maior resposta à rolagem. Apoiar/Fixar com zoom que preserva clique. Efeitos desativados quando há preferência por redução de movimento.

Sobre reescrito com base no institucional antigo e continuidade de direção informada pelo usuário, sem transportar os números de estoque/clientes do grupo anterior para a nova empresa. Comparação com botão nomeado/estado selecionado, instruções expansíveis e barra orientando selecionar a segunda peça.

CNPJ e telefone formatados durante digitação e colagem; validação junto ao campo ao completar e ao sair; submissão bloqueada em caso inválido. Telefone validado no cliente e servidor por DDD e estrutura de fixo/celular; não verifica titularidade ou existência da linha. CNPJ preserva suporte alfanumérico e verifica dígitos, sem consulta cadastral.

WhatsApp com símbolo reconhecível e botão verde. Seção exclusiva de redes com três canais reais/indicados: Instagram Joinville, Facebook compartilhado do histórico e LinkedIn Joinville. Publicações não disponíveis na consulta não foram inventadas ou apresentadas como feed.

TypeScript, integração e testes em navegador passaram; máscaras, campos inválidos, colagem internacional, fixo, comparação, animações, clique/zoom, móvel e redução de movimento verificados.

## 2.0.0 — 06/10/2026
Nova direção Movimento e proximidade: verde mineral, abertura assimétrica e imagens integradas ao fundo. Movimento de peças e linha do percurso ligados à rolagem, cabeçalho compacto, progresso de leitura e navegação ativa. Painel de mapa inspirado na organização do RFK com alcance nacional.

Busca passa a mostrar resultados no próprio lugar; produto abre sobre o contexto e preserva busca/filtros/posição. URLs completas continuam acessíveis. Corrigido posicionamento de diálogos e camadas de contato sobre produto. Texto de contato simplificado para Continuar no WhatsApp; encaminhamento após registro, com CNPJ e telefone obrigatórios. E-mail continua sem disparo real, conforme decisão do usuário.

Validado em navegador desktop e móvel: teclado na busca, variante/cotação, abertura/fechamento, rolagem preservada, navegação ativa, animação, mapa, formulário, único WhatsApp e redução de movimento. Zero exceções no navegador. Integração de catálogo/rotas/PDF/frete/contato/feedback passou.
## 1.0.0 — 06/10/2026
Primeira direção Precisão industrial: catálogo, cotação, favoritos, comparação, frete demonstrativo, contato obrigatório CNPJ/telefone, PDF atualizado, mapa e validação autenticada. Exclusivamente Joinville e único WhatsApp. E-mail demonstrativo conforme confirmação. Roadmap e infraestrutura documentados. Segunda variação visual ainda não implementada.

## Versionamento
Patch para correções; minor para funcionalidades e refinamentos relevantes; major para mudanças de arquitetura/operação. Cada entrega documenta problema, comportamento, validação e limitações. Branch curta por melhoria, commits descritivos, tag por entrega. Preservar primeira direção ao implementar a segunda.
