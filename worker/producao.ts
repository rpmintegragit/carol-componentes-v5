// Worker de produção da Carol Componentes, na conta Cloudflare da própria Carol
// (domínio carolcomponentes.com.br). Um endereço só para tudo:
//  - os arquivos do site (pasta dist-producao, gerada por npm run build:producao),
//    servidos direto pelo Cloudflare, sem passar por este código;
//  - a API do /admin (build/catalog-api.ts): banco D1 com catálogo, configurações,
//    sessões, cópias de segurança e contatos; R2 com as fotos e PDFs enviados.
// Só /api/* chega aqui (wrangler.producao.jsonc, assets.run_worker_first).
// Guia completo: docs/PUBLICACAO-DOMINIO.md.
import { catalogApi } from '../build/catalog-api';

type Env = {
  ASSETS: Fetcher;
  DB: D1Database;
  BUCKET: R2Bucket;
  ADMIN_BOOTSTRAP?: string;
  ADMIN_INITIAL_HASH?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  EMAIL_TO?: string;
};

const json = (error: string, status: number) =>
  Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try {
      const api = await catalogApi(request, env, ctx);
      if (api) return api;
    } catch (e) {
      console.error('Falha na API', e);
      return json('O servidor encontrou um problema. Tente novamente em instantes.', 500);
    }
    if (new URL(request.url).pathname.startsWith('/api/')) return json('Rota não encontrada.', 404);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
