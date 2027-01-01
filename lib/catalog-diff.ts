// O que mudou no catálogo entre o publicado e o que o admin vai salvar (v4.7.2).
//
// No domínio, o admin manda só esses produtos (PATCH /api/manage/catalog, build/catalog-patch.ts):
// o plano gratuito da Cloudflare dá 10 ms de CPU por chamada e o catálogo inteiro passava disso.
// Devolve null quando a troca parcial não serve e o catálogo inteiro deve ir (PUT): mais de 40
// produtos mudaram, a ordem dos que ficam mudou ou apareceu produto novo fora do fim da lista.
import type { Product } from './catalog';

export type CatalogOp = { op: 'set'; product: Product } | { op: 'add'; product: Product } | { op: 'remove'; id: number };
export const MAX_CATALOG_OPS = 40;

export function catalogOps(prev: Product[], next: Product[]): CatalogOp[] | null {
  const before = new Map(prev.map((p) => [p.id, p]));
  const after = new Set(next.map((p) => p.id));
  if (before.size !== prev.length || after.size !== next.length) return null; // id repetido: o servidor explica no PUT
  // produtos que ficam: mesma ordem de antes; produtos novos: só no fim (o servidor acrescenta no fim)
  const kept = next.filter((p) => before.has(p.id));
  const keptBefore = prev.filter((p) => after.has(p.id));
  if (kept.some((p, i) => keptBefore[i].id !== p.id)) return null;
  const firstNew = next.findIndex((p) => !before.has(p.id));
  if (firstNew >= 0 && next.slice(firstNew).some((p) => before.has(p.id))) return null;
  const ops: CatalogOp[] = [];
  for (const p of prev) if (!after.has(p.id)) ops.push({ op: 'remove', id: p.id });
  for (const p of kept) {
    const old = before.get(p.id)!;
    if (p !== old && JSON.stringify(p) !== JSON.stringify(old)) ops.push({ op: 'set', product: p });
  }
  for (const p of next) if (!before.has(p.id)) ops.push({ op: 'add', product: p });
  return ops.length > MAX_CATALOG_OPS ? null : ops;
}
