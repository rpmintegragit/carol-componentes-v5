// Travas do R2 para a conta nunca sair da faixa gratuita (10 GB guardados, 1 milhão de gravações e
// 10 milhões de leituras por mês). A Cloudflare não tem limite de gasto para o R2, então o próprio site
// bloqueia antes: a 80% de qualquer cota, os envios do admin param (e, se forem as leituras, os arquivos
// ainda fora do cache também). O vigia do servidor (Github/scripts/carol_r2_vigia.py) lê o mesmo estado,
// avisa o Ramon por e-mail e é quem desbloqueia.
//
// Estado guardado em cc_state, sem mudar o banco:
//   r2_uso        {mes:'AAAA-MM', a:<gravações no mês>, b:<leituras do R2 no mês>}
//   r2_bloqueio   {ativo, motivo:'armazenamento'|'gravacoes'|'leituras'|'manual', detalhe, desde}
//   r2:<chave>    {size, created}   um por arquivo enviado (só é lido do R2 o que estiver aqui)

export const R2_LIMITES = { bytes: 8_000_000_000, gravacoes: 800_000, leituras: 8_000_000 } as const;

export const MSG_BLOQUEIO =
  'O espaço de arquivos do site chegou perto do limite gratuito, e os envios foram pausados para não gerar cobrança. O Ramon foi avisado por e-mail.';

export type Bloqueio = { ativo: boolean; motivo?: string; detalhe?: string; desde?: number };
export type UsoR2 = { mes: string; a: number; b: number; bytes: number; arquivos: number; bloqueio: Bloqueio; limites: typeof R2_LIMITES };

const mes = () => new Date().toISOString().slice(0, 7);
const gb = (n: number) => (n / 1e9).toFixed(2).replace('.', ',') + ' GB';

async function lerBloqueio(db: D1Database): Promise<Bloqueio> {
  const r = await db.prepare("SELECT payload FROM cc_state WHERE id='r2_bloqueio'").first<{ payload: string }>();
  return r ? (JSON.parse(r.payload) as Bloqueio) : { ativo: false };
}

async function bloquear(db: D1Database, motivo: string, detalhe: string) {
  const atual = await lerBloqueio(db);
  if (atual.ativo) return;
  const b: Bloqueio = { ativo: true, motivo, detalhe, desde: Date.now() };
  await db
    .prepare("INSERT INTO cc_state(id,payload) VALUES('r2_bloqueio',?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload")
    .bind(JSON.stringify(b))
    .run();
  console.warn('R2 bloqueado para não gerar cobrança:', motivo, detalhe);
}

// Soma 1 gravação (a) ou 1 leitura (b) no mês, de forma atômica, e devolve a contagem do mês.
async function contar(db: D1Database, campo: 'a' | 'b'): Promise<{ a: number; b: number }> {
  const um = campo === 'a' ? [1, 0] : [0, 1];
  const r = await db
    .prepare(
      `INSERT INTO cc_state(id,payload) VALUES('r2_uso', json_object('mes',?1,'a',?2,'b',?3))
       ON CONFLICT(id) DO UPDATE SET payload = CASE WHEN json_extract(payload,'$.mes')=?1
         THEN json_set(payload,'$.${campo}',coalesce(json_extract(payload,'$.${campo}'),0)+1)
         ELSE json_object('mes',?1,'a',?2,'b',?3) END
       RETURNING payload`,
    )
    .bind(mes(), um[0], um[1])
    .first<{ payload: string }>();
  const u = JSON.parse(r?.payload || '{}') as { a?: number; b?: number };
  return { a: Number(u.a) || 0, b: Number(u.b) || 0 };
}

export async function usoR2(db: D1Database): Promise<UsoR2> {
  const [u, t, bloqueio] = await Promise.all([
    db.prepare("SELECT payload FROM cc_state WHERE id='r2_uso'").first<{ payload: string }>(),
    db
      .prepare("SELECT coalesce(sum(json_extract(payload,'$.size')),0) AS bytes, count(*) AS n FROM cc_state WHERE id LIKE 'r2:%'")
      .first<{ bytes: number; n: number }>(),
    lerBloqueio(db),
  ]);
  const uso = u ? (JSON.parse(u.payload) as { mes: string; a: number; b: number }) : null;
  const doMes = uso && uso.mes === mes();
  return {
    mes: mes(),
    a: doMes ? Number(uso.a) || 0 : 0,
    b: doMes ? Number(uso.b) || 0 : 0,
    bytes: Number(t?.bytes) || 0,
    arquivos: Number(t?.n) || 0,
    bloqueio,
    limites: R2_LIMITES,
  };
}

// Antes de gravar: devolve a mensagem de bloqueio (e bloqueia) se o envio passaria de alguma cota.
export async function podeGravar(db: D1Database, tamanho: number): Promise<string | null> {
  const u = await usoR2(db);
  if (u.bloqueio.ativo) return MSG_BLOQUEIO;
  if (u.bytes + tamanho > R2_LIMITES.bytes) {
    await bloquear(db, 'armazenamento', `${gb(u.bytes)} guardados; um envio de ${gb(tamanho)} passaria do limite de ${gb(R2_LIMITES.bytes)}`);
    return MSG_BLOQUEIO;
  }
  if (u.a + 1 > R2_LIMITES.gravacoes) {
    await bloquear(db, 'gravacoes', `${u.a} gravações em ${u.mes} (limite ${R2_LIMITES.gravacoes})`);
    return MSG_BLOQUEIO;
  }
  return null;
}

// Depois de gravar: registra o arquivo no índice e conta a gravação do mês.
export async function registrar(db: D1Database, chave: string, tamanho: number) {
  await db
    .prepare('INSERT INTO cc_state(id,payload) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload')
    .bind('r2:' + chave, JSON.stringify({ size: tamanho, created: Date.now() }))
    .run();
  const u = await contar(db, 'a');
  if (u.a >= R2_LIMITES.gravacoes) await bloquear(db, 'gravacoes', `${u.a} gravações no mês (limite ${R2_LIMITES.gravacoes})`);
}

// Entrega um arquivo do R2 passando pelo cache da Cloudflare: só a primeira visita de cada região lê o
// R2. Chave que não está no índice nem chega ao R2 (endereço inventado não gera leitura cobrada).
export async function servir(
  db: D1Database,
  bucket: R2Bucket,
  request: Request,
  chave: string,
  padrao: { contentType: string; inline?: boolean },
  espera?: (p: Promise<unknown>) => void,
): Promise<Response> {
  const url = new URL(request.url);
  const chaveCache = new Request(url.origin + url.pathname, { method: 'GET' });
  const cache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  if (cache && request.method === 'GET') {
    const achou = await cache.match(chaveCache);
    if (achou) return achou;
  }
  const naoAchou = () =>
    Response.json({ error: 'Arquivo não encontrado.' }, { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  const linhas = await db
    .prepare("SELECT id,payload FROM cc_state WHERE id IN ('r2_bloqueio', ?)")
    .bind('r2:' + chave)
    .all<{ id: string; payload: string }>();
  const b = linhas.results.find((r) => r.id === 'r2_bloqueio');
  const bloqueio = b ? (JSON.parse(b.payload) as Bloqueio) : { ativo: false };
  if (bloqueio.ativo && (bloqueio.motivo === 'leituras' || bloqueio.motivo === 'manual'))
    return Response.json(
      { error: 'Arquivo temporariamente indisponível.' },
      { status: 503, headers: { 'Cache-Control': 'no-store', 'Retry-After': '3600', 'X-Content-Type-Options': 'nosniff' } },
    );
  if (!linhas.results.some((r) => r.id === 'r2:' + chave)) return naoAchou();
  const u = await contar(db, 'b');
  if (u.b >= R2_LIMITES.leituras) await bloquear(db, 'leituras', `${u.b} leituras do R2 no mês (limite ${R2_LIMITES.leituras})`);
  const obj = await bucket.get(chave);
  if (!obj) return naoAchou();
  const headers = new Headers({
    'Content-Type': obj.httpMetadata?.contentType || padrao.contentType,
    'Cache-Control': 'public,max-age=31536000,immutable',
    'X-Content-Type-Options': 'nosniff',
  });
  if (padrao.inline) headers.set('Content-Disposition', obj.httpMetadata?.contentDisposition || 'inline');
  const resposta = new Response(obj.body, { headers });
  if (cache && request.method === 'GET') {
    const guardar = cache.put(chaveCache, resposta.clone());
    if (espera) espera(guardar);
    else await guardar;
  }
  return resposta;
}
