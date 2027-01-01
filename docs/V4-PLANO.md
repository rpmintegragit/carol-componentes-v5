# V4 · Plano das mudanças pedidas pelas gestoras (29/12/2026)

Base: V4 4.0.0 (cópia da V2 v2.10.3). Tudo aplicado só na V4.

## Pedidos e interpretação

| # | Pedido | O que será feito |
|---|---|---|
| 1 | Linhas de produtos fixas na horizontal, como no exemplo, com os subs ao passar o mouse; poder alterar à mão os itens de cada linha | Faixa azul-marinho fixa abaixo do cabeçalho com as 8 linhas (Rolamentos, Mancais e Buchas · Terminais de Rótulas e Rótulas · Anéis e Pinos Elásticos · Linha para Ferramentarias · Chavetas · Grampos de Fixação e Fechos · Amortecedores de Impacto · Termoplásticos e Termofixos). Ao passar o mouse abre um painel com as famílias da linha e, ao passar por cada família, as peças com foto. Clique filtra o catálogo pela linha ou pela família. Divisão inicial feita pela RPM; no admin, aba Linhas do menu, cada linha tem nome, ordem, visibilidade e os itens marcados por família ou por peça. Linha sem itens mostra convite para consultar a equipe. Celular: faixa com rolagem lateral e as linhas também no menu. A seção Todas as famílias passa a seguir as mesmas linhas. |
| 2 | Catálogo 01/2027: trocar o PDF pelo admin, sem ficar fixo no código | Aba Catálogo PDF: enviar o PDF novo, a capa (já carregada com a capa 01/2027 enviada), a linha de descrição (ex.: PDF · 64 páginas · Edição 01/2027) e as 6 seções técnicas com a página de cada uma. Botões Baixar catálogo, capa, visualizador e o link do topo usam o arquivo do admin. |
| 3 | Horário: segunda a quinta 08h–12h · 13h–17h30; sexta igual (08h–12h · 13h–17h) | Corrigido no site e nos dados para o Google; editável no admin (aba Contato e horários). |
| 4 | Marcas abrem o catálogo PDF da marca, não o site do fabricante; manter PDFs, logos e cadastrar marcas novas pelo admin, refletindo em todo o site e no carrossel | Aba Marcas e catálogos: nome, logo, PDF, mostrar no carrossel, ordem, incluir e remover. Clique no logo abre o PDF. Marca sem PDF aparece sem link. Carrossel se ajusta à quantidade (parado e centralizado quando cabem todas; em movimento quando passam da largura). Kifix já configurada com o catálogo 2026 de distribuidor enviado. |
| 5 | Topo: tirar "Produtos", topo maior (logo e letras), telefone e e-mail perto do WhatsApp | Cabeçalho mais alto, logo e nome maiores, menu sem "Produtos", bloco com (47) 3435-0101 e vendas@carolcomponentes.com.br ao lado do botão WhatsApp (47) 99618-0088. Em telas menores o telefone e o e-mail vão para a faixa escura do topo. |
| + | Admin excelente para usuárias leigas e independência em outras áreas | Admin reorganizado em abas com painel inicial: Produtos (melhorado: linhas do menu no cadastro, busca e filtros), Linhas do menu, Catálogo PDF, Marcas e catálogos, Contato e horários, Textos do site (faixa do topo, frase e texto do início, linha do tempo da história) e Ferramentas (Excel, destaques, contatos recebidos, cópias de segurança). Pré-visualização, avisos claros, confirmação antes de remover, desfazer com Restaurar. |

## Arquitetura

- `lib/site-settings.ts`: tipo e padrões das configurações do site (linhas, catálogo, marcas, contato, horários, textos).
- Leitura pública `GET /api/site`; gravação `PUT /api/manage/site` (com revisão e cópia de segurança); arquivos `POST /api/manage/file` (PDF e imagem).
- GitHub Pages (modo demonstração): tudo no IndexedDB do navegador (`lib/static-backend.ts`), inclusive os PDFs enviados.
- Servidor real (Worker + D1 + R2, `build/catalog-api.ts`): mesmas rotas, configurações no D1 (`cc_state` id `site_v4`) e arquivos no R2 (`files/<id>`), servidos em `/api/media/files/<id>`.

## Validação

`npx tsc --noEmit`, `npm run build:pages`, `npm run build`, Playwright 320/390/768/1024/1440 no site e no admin, fluxo completo no admin (trocar PDF, incluir marca com logo e PDF, mexer em linha, mudar horário) refletindo no site, prints por pedido.


## 4.2.0 · Topo e hero azuis (referência enviada pelas gestoras, 29/12/2026)

Pedido: "fundo azul, letras brancas e destaques em laranja", o mais próximo possível da imagem de referência, com animação fluida e profissional.

| Item da referência | Como ficou |
|---|---|
| Fundo azul-marinho com luzes, engrenagem e linhas de luz | `.hx-bg` em app/hero.css: gradientes, engrenagem SVG girando devagar, fibras de luz no alto à direita, linha laranja embaixo com brilho correndo |
| Título branco com barra laranja e "peças" em laranja | `.hx-title` (Montserrat 700); o laranja vem do *asterisco* na frase do admin |
| Busca escura com botão laranja, "Explorar componentes" laranja, "Catálogo técnico" | `.hx-search`, `.hx-cta`, `.hx-pdf` (o link segue o PDF enviado no admin) |
| Peça no centro de um anel laranja e azul, Nivelar no alto e Amortecer embaixo | `.hx-orbit`: anel em conic-gradient com brilho, anel pontilhado, peças reais em posição polar (--hx-a, --hx-r, --hx-k) |
| Cabeçalho azul com logo branco, barra laranja e WhatsApp contornado | app/v4-tema.css + carol-symbol-light.png |

Medidas tiradas da referência (952 px) e levadas para 1440 px: título ~62 px com recuo de 0,62 em para a barra; anel laranja com raio --R (15vw, 150–236 px); Nivelar a 1,36 R e −34°, Amortecer a 1,12 R e 147°; legenda a 0,86 R abaixo do centro.

## 4.5.0 (31/12/2026) · catálogo técnico, busca, rolamento e famílias por grupo

- Aba "Catálogo técnico" no admin (quadros "Consultar tabelas" e textos da seção); Químicos industriais fora.
- Busca nova (`lib/search.ts`, `app/search-box.tsx`): plural, erro de digitação, som, sinônimos, códigos e trechos de outros campos; lista do topo corrigida (ficava por baixo dos botões e com nomes invisíveis).
- Rolamento 3D no lugar da engrenagem do topo (`app/hero-bearing.tsx`).
- Linhas do menu com famílias por grupo e peças avulsas (`app/admin-lines.tsx`, `resolveLines` em `lib/site-settings.ts`).
- Domínio: endereço principal com www, D1 criado, R2 desligado até ter cartão.

## 4.3.1 (31/12/2026) · novidades da 4.4 na V5
## 4.4.0 (31/12/2026)

| # | Pedido | O que foi feito |
|---|---|---|
| 1 | "Fonte documental" clicável, caindo direto na página do catálogo, e páginas que se atualizam sozinhas quando o PDF do catálogo mudar | Visualizador do catálogo dentro do site (abre na página em qualquer aparelho, códigos destacados, Nesta página); leitura do PDF novo no admin com páginas dos produtos e dos quadros propostas, conferência e ajuste à mão |
| 2 | Duas inovações úteis para os clientes, comparando com os melhores sites do segmento, sem mudar o que já foi validado | "Qual peça aguenta?" (seleção pela carga com os dados dos fabricantes, 128 produtos) e etiqueta de reposição com QR Code (pedido pronto no WhatsApp a partir da etiqueta colada na máquina) |
| 3 | Atualizar tudo e levar todos os commits | V4 publicada; repositório de agentes enviado com os commits pendentes |

## 4.3.0 (30/12/2026)

| # | Pedido | O que foi feito |
|---|---|---|
| 1 | Trocar as 3 fotos animadas da abertura pelo admin, com dimensões sugeridas, travas contra resolução baixa e orientação de uso; subir imagem ou escolher a imagem de qualquer produto cadastrado | Aba Peças da abertura: enviar imagem ou escolher do catálogo; tratamento automático igual ao das peças originais; conferência com laudo (bloqueia resolução baixa, fundo que não sai, ficha técnica, tabela e páginas do catálogo); prévia com a animação real; palavra, legenda, produto do clique e tamanho editáveis; volta à original |
| 2 | Trocar Carolfix por Carol Componentes em todos os lugares, inclusive imagens e o que vier depois | Catálogo, endereços, pasta de imagens, links e textos limpos; imagens (OCR) e PDFs conferidos; proteção permanente em lib/brand.ts e trava no build |
| 3 | Facilitar a classificação das famílias: Excel com modelo e exemplos, validação antes de importar, carga em massa e outro jeito na tela (marcar à esquerda e setinha para a direita, arrastar) | Aba Famílias com os dois caminhos, conferência antes de aplicar, linhas do menu junto e Desfazer |
| 4 | Revisar o site e preparar a publicação no domínio carolcomponentes.com.br | docs/PUBLICACAO-DOMINIO.md e o Worker de produção testado localmente |
