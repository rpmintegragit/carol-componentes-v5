// Gravação parcial do catálogo pelo admin (v4.7.2).
//
// O plano gratuito da Cloudflare dá 10 ms de CPU por chamada. Reenviar, ler e validar o catálogo
// inteiro (1,6 MB, 231 produtos) gastava uns 37 ms a cada produto salvo, e a Cloudflare derrubava
// parte dessas chamadas com 503. Aqui o admin manda só os produtos que mudaram (até 40) e o D1 troca
// cada um no lugar (json_set, json_insert, json_remove), com as mesmas regras do catálogo inteiro:
// id e endereço únicos, até 5.000 produtos, 20.000 medidas e 1,95 MB (o D1 aceita até 2 MB por linha). A revisão é conferida e a cópia
// de segurança é feita antes, na mesma transação. O PUT do catálogo inteiro continua para cargas
// grandes (importação de planilha).
import type { Product } from '../lib/catalog';

export const MAX_OPS = 40;
type Op = { op?: unknown; product?: unknown; id?: unknown };
type Clean = { op: 'set' | 'add' | 'remove'; id: number; product?: Product; text?: string };
type Row = { id: number; slug: string; bytes: number; variations: number };
export type PatchResult = { status: number; data: Record<string, unknown> };

const fail = (status: number, error: string): PatchResult => ({ status, data: { error } });
const enc = new TextEncoder();

/** Tamanho máximo do catálogo (um registro do D1, que aceita até 2 MB). Era 1,8 MB até a 4.8.0. */
export const LIMITE_CATALOGO = 1_950_000;

export async function patchCatalog(db: D1Database, stateId: string, body: unknown, validate: (list: unknown) => Product[]): Promise<PatchResult> {
  const b = (body || {}) as { ops?: unknown; revision?: unknown };
  if (!Array.isArray(b.ops) || !b.ops.length || b.ops.length > MAX_OPS || !Number.isSafeInteger(b.revision)) return fail(400, 'Alteração do catálogo inválida. Recarregue e tente de novo.');
  const revision = b.revision as number;

  // 1. cada produto passa pela mesma validação do catálogo inteiro
  const touched = new Set<number>();
  const clean: Clean[] = [];
  for (const o of b.ops as Op[]) {
    if (o?.op === 'remove') {
      const id = Number(o.id);
      if (!Number.isSafeInteger(id) || id < 1 || touched.has(id)) return fail(400, 'Há IDs de produto inválidos ou repetidos.');
      touched.add(id);
      clean.push({ op: 'remove', id });
      continue;
    }
    if (o?.op !== 'set' && o?.op !== 'add') return fail(400, 'Alteração do catálogo inválida. Recarregue e tente de novo.');
    const [p] = validate([o.product]);
    if (touched.has(p.id)) return fail(400, 'Há IDs de produto inválidos ou repetidos.');
    touched.add(p.id);
    clean.push({ op: o.op, id: p.id, product: p, text: JSON.stringify(p) });
  }
  const slugs = clean.flatMap((c) => (c.product ? [c.product.slug] : []));
  if (new Set(slugs).size !== slugs.length) return fail(400, 'Use endereços (slugs) únicos, em letras minúsculas, números e hífens.');

  // 2. estado atual: o D1 faz as contas sobre o catálogo guardado
  const head = await db
    .prepare("SELECT revision, length(CAST(payload AS BLOB)) AS bytes, json_array_length(payload,'$.products') AS total, (SELECT coalesce(sum(json_array_length(value,'$.variations')),0) FROM json_each(cc_state.payload,'$.products')) AS variants FROM cc_state WHERE id=?")
    .bind(stateId)
    .first<{ revision: number; bytes: number; total: number; variants: number }>();
  if (!head) return fail(409, 'Catálogo não encontrado. Recarregue antes de salvar.');
  if (head.revision !== revision) return fail(409, 'Outro usuário alterou o catálogo. Recarregue antes de salvar.');
  const ids = [...touched];
  const marks = (n: number) => Array(n).fill('?').join(',');
  const rows = (
    await db
      .prepare(`SELECT json_extract(value,'$.id') AS id, json_extract(value,'$.slug') AS slug, length(CAST(value AS BLOB)) AS bytes, coalesce(json_array_length(value,'$.variations'),0) AS variations FROM cc_state, json_each(cc_state.payload,'$.products') WHERE cc_state.id=? AND (json_extract(value,'$.id') IN (${marks(ids.length)})${slugs.length ? ` OR json_extract(value,'$.slug') IN (${marks(slugs.length)})` : ''})`)
      .bind(stateId, ...ids, ...slugs)
      .all<Row>()
  ).results;
  const byId = new Map(rows.map((r) => [Number(r.id), r]));
  for (const c of clean) {
    if (c.op === 'add' && byId.has(c.id)) return fail(409, 'Já existe um produto com esse código. Recarregue antes de salvar.');
    if (c.op !== 'add' && !byId.has(c.id)) return fail(409, 'O produto não está mais no catálogo. Recarregue antes de salvar.');
  }
  // endereço já usado por outro produto que não sai nem muda de endereço nesta gravação
  for (const c of clean) {
    if (!c.product) continue;
    const other = rows.find((r) => r.slug === c.product!.slug && Number(r.id) !== c.id);
    if (other && !clean.some((x) => x.id === Number(other.id) && (x.op === 'remove' || x.product?.slug !== other.slug)))
      return fail(400, 'Use endereços (slugs) únicos, em letras minúsculas, números e hífens.');
  }

  // 3. limites do catálogo inteiro, com o resultado da troca
  let bytes = Number(head.bytes), total = Number(head.total), variants = Number(head.variants);
  for (const c of clean) {
    const old = byId.get(c.id);
    if (old && c.op !== 'add') { bytes -= Number(old.bytes) + 1; variants -= Number(old.variations); total -= 1; }
    if (c.product) { bytes += enc.encode(c.text!).length + 1; variants += c.product.variations.length; total += 1; }
  }
  if (total > 5000) return fail(400, 'O catálogo deve conter no máximo 5.000 produtos.');
  if (variants > 20000) return fail(400, 'Limite de 20.000 medidas.');
  if (bytes > LIMITE_CATALOGO) return fail(413, 'Os dados do catálogo excedem 1,95 MB. Reduza descrições extensas ou divida o acervo antes de importar.');

  // 4. grava numa transação: cópia de segurança, trocas no lugar e revisão, tudo conferindo a revisão
  const pos = "(SELECT key FROM json_each(cc_state.payload,'$.products') WHERE json_extract(value,'$.id')=?)";
  const stmts = [db.prepare('INSERT INTO cc_backups SELECT ?,payload,? FROM cc_state WHERE id=? AND revision=?').bind(crypto.randomUUID(), Date.now(), stateId, revision)];
  for (const c of clean) {
    if (c.op === 'set') stmts.push(db.prepare(`UPDATE cc_state SET payload=json_set(payload,'$.products['||${pos}||']',json(?)) WHERE id=? AND revision=?`).bind(c.id, c.text, stateId, revision));
    else if (c.op === 'add') stmts.push(db.prepare("UPDATE cc_state SET payload=json_insert(payload,'$.products[#]',json(?)) WHERE id=? AND revision=?").bind(c.text, stateId, revision));
    else stmts.push(db.prepare(`UPDATE cc_state SET payload=json_remove(payload,'$.products['||${pos}||']') WHERE id=? AND revision=?`).bind(c.id, stateId, revision));
  }
  stmts.push(db.prepare('UPDATE cc_state SET revision=revision+1 WHERE id=? AND revision=?').bind(stateId, revision));
  stmts.push(db.prepare('DELETE FROM cc_backups WHERE id NOT IN (SELECT id FROM cc_backups ORDER BY created DESC LIMIT 20)'));
  const result = await db.batch(stmts);
  if (result[result.length - 2].meta.changes !== 1) return fail(409, 'Catálogo alterado em outra sessão. Recarregue.');
  return {
    status: 200,
    data: { revision: revision + 1, products: clean.flatMap((c) => (c.product ? [c.product] : [])), removed: clean.filter((c) => c.op === 'remove').map((c) => c.id) },
  };
}
