# Dados e catálogo
Fonte primária: catálogo público Carolfix em 06/10/2026, via WooCommerce Store API. Preservados IDs, slugs, nomes, descrições, resumos, categorias e opções. 50 produtos principais, 290 variantes, 16 categorias: não são 340 produtos independentes e não representam o estoque completo de Joinville.

Carolfix deixou de responder durante a coleta. Merkbak oficial é fonte complementar das fotos, informações adicionais e especificações de variantes correspondentes. O mapeamento produto→fabricante consta de data/manufacturer-matching.json; correspondência única e variantes com rótulo exato. Não substituir produto por modelo semelhante. Campos ausentes permanecem sob consulta. Origem primária e complementar ficam em sourceUrl/technicalSource.

data/import-manifest.json registra contagens e arquivos. Aplicação utiliza JSON e imagens locais. scripts/import-catalog.py documenta transformação e higienização do HTML. Cache original fica local e ignorado pelo Git. Não atribuir disponibilidade ao fato de a peça aparecer no site.

## PDF
Original fornecido Catalogo-Carolfix-1.pdf permanece intacto. Saída public/downloads/catalogo-carol-componentes.pdf: capa, página institucional e contracapa alteradas; tabelas, desenhos e marcas de fabricantes preservados. Retirados contatos de Curitiba, marca e links antigos. Conteúdo técnico histórico, edição 2016. Não comprova preço ou estoque atual. scripts/rebrand-catalog.py registra o tratamento. Revisão textual e visual de todas as 60 páginas.

Edição 01/2027 (v4.7.0, 01/01/2027): `public/downloads/catalogo-carol-componentes.pdf` passou a ser o catálogo consolidado enviado pelas gestoras, sem nenhuma alteração (50 páginas, SHA-256 `a7c51fa6aa3cd0445805a93517907e9b6ec16fac5bd5be1d805db304a81f75f2`). As tabelas são as da edição anterior: antiga 6 a 51 = nova 3 a 48. As páginas dos quadros e dos 16 produtos que citam o catálogo foram remapeadas. Ao trocar o PDF de novo, conferir as páginas de `site.catalog.chapters` e dos produtos com `#page=` (ver CHANGELOG 4.7.0).

## Tabela de medidas (4.8.0)
Produto pode ter `measures`: `columns` (nome único, até 40, e `group` opcional para juntar colunas vizinhas sob um título), `unit`, `drawing` (desenho técnico nítido), `source` e `note`. O valor de cada cota fica em `variations[].attributes` com o mesmo nome da coluna; o atributo "Medida / Referência" continua. A aba "Medidas disponíveis" mostra o desenho e a tabela quando há colunas; sem `measures`, a lista antiga. No admin, a grade da seção "Tabela de medidas" edita tudo isso (renomear coluna renomeia o atributo em todas as medidas).

Merkbak (02/01/2027): cotas do catálogo Merkbak 2026 (`https://merkbak.com.br/wp-content/uploads/2026/05/af_merkbak_catalogo-digital-1.pdf`, 68 páginas, SHA-256 `54d39f3b195a1e65282a2e742f5aa27a1a890fbdf078b691056226970af8a531`) lidas do texto do PDF: cabeçalho em fonte de 11,76 pt e linhas em 8,67 pt (7,95 pt nas tabelas mais cheias); o carimbo do desenho de fábrica, com outros tamanhos, fica de fora. Desenhos: a área da família recortada em 300 dpi, com a tabela e os textos de material pintados de branco, em `public/images/products/merkbak/<pasta>/desenho-tecnico.webp`. Referências do site sem linha em nenhuma tabela do fabricante ficam em branco (não inventar cota). Catálogo inteiro num registro do D1: manter abaixo de 1,8 MB (limite da gravação) e de 2 MB (limite de linha do D1).

## Produção
Exportação ERP exclusivamente Joinville é necessária para vincular cada SKU a estoque, preço e características. Mapear código de fabricante, medida, unidade, família e variante; impedir atualização que troque modelo. Receber fichas e CADs atuais com autorização do fornecedor. Reconsultar Carolfix quando voltar para reconciliar dados adicionais.
