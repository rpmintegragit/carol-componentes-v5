# V5 · Novidades da 4.4 em projeto separado (31/12/2026)

Pedido do Ramon (31/12/2026): tirar da V4 as três novidades da 4.4 e publicar uma V5 com todas
elas, para as gestoras avaliarem as novidades sem mexer no que já validaram na V4.

## Como ficou

| | V4 | V5 |
|---|---|---|
| Endereço de validação | https://rpmintegragit.github.io/carol-componentes-v4/ | https://rpmintegragit.github.io/carol-componentes-v5/ |
| Repositório | `rpmintegragit/carol-componentes-v4` | `rpmintegragit/carol-componentes-v5` |
| Pasta no servidor da RPM | `projetos/carol/carol-componentes-v4` | `projetos/carol/carol-componentes-v5` |
| Versão | 4.3.1: conteúdo validado da 4.3.0 e a correção da galeria com muitas fotos | 5.0.0: a V4 4.4.1 inteira |
| Página do catálogo com um toque que acompanha o PDF | não tem ("Fonte documental" em texto, como na 4.3.0) | tem |
| "Qual peça aguenta?" | não tem | tem |
| Etiqueta de reposição com QR Code | não tem | tem |
| Dados salvos no admin de demonstração | no navegador, separados por endereço | no navegador, separados por endereço |
| Favoritos e lista de cotação do visitante | no navegador, compartilhados entre as versões do GitHub Pages (mesma origem) | idem |

## Por que um repositório novo, e não renomear a V4

- O GitHub Pages não redireciona o endereço antigo quando o repositório é renomeado: o link da V4
  que as gestoras já usam daria erro 404 até uma V4 nova ser publicada, e um repositório novo com o
  nome antigo ainda desfaria o redirecionamento do Git para o renomeado.
- Mantendo a V4 onde está, o endereço dela não sai do ar em nenhum momento: a volta para a 4.3.0
  foi um `git revert` (sem apagar histórico e sem push forçado), reversível com outro revert.
- A V5 nasceu do mesmo jeito que a V4 nasceu da V2 (commit 94adf2d): cópia com todo o histórico e
  só o endereço base, o nome e a versão trocados.

## Regras daqui para frente

1. Pedido que valha para as duas versões: fazer e publicar na V4, depois levar para a V5 com
   `git cherry-pick <commit>` (as duas têm o mesmo histórico até a 4.4.1). Conferir conflito em
   `app/experience.tsx`, `app/admin-site.tsx` e `lib/site-settings.ts`, que a 4.4 mexeu.
2. **Nunca fazer merge da V4 na V5.** O histórico da V4 tem o revert da 4.4 e o merge apagaria as
   novidades da V5.
3. Pedido só sobre as novidades: só na V5.
4. Domínio carolcomponentes.com.br: vai a versão que as gestoras aprovarem. O roteiro
   (`docs/PUBLICACAO-DOMINIO.md`) e o build do domínio (`npm run build:producao`) são iguais nas
   duas. Aprovada a V5, ela vira a linha principal e a V4 fica congelada.
5. Etiquetas de reposição impressas durante a validação apontam para o endereço da V5 no GitHub
   Pages. As definitivas devem ser impressas depois que o domínio estiver no ar.

## Como a V5 foi criada (receita para uma próxima versão)

1. `git clone` da pasta da V4 no commit 208d8c0 para `projetos/carol/carol-componentes-v5`; remote
   `rpmintegra` apontando para `github.com/rpmintegragit/carol-componentes-v5`.
2. Endereço base trocado em `vite.pages.config.ts`, `scripts/generate-seo.mjs`,
   `scripts/preview-pages.mjs` e `.github/workflows/pages.yml`; nome e versão em `package.json` e
   `package-lock.json`.
3. `gh repo create` (público, como a V4) e GitHub Pages com origem GitHub Actions
   (`build_type: workflow`); push na main publica.
4. Validação: `npm run install:ci`, `npx tsc --noEmit`, `npm run build:pages`, `npm run build`,
   `npm run build:producao`, Playwright na prévia local e no endereço publicado (Chromium e WebKit).
