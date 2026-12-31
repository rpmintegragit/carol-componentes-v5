// Páginas do catálogo PDF da Carol Componentes (V4.4).
//
// Cada produto que cita o catálogo técnico abre direto na página dele, e a página
// acompanha o arquivo: quando a gestora troca o PDF no admin, o navegador lê o PDF
// novo, procura cada produto pelos códigos das tabelas, pela norma e pelo nome e
// propõe as páginas novas antes de publicar (app/admin-catalog-pages.tsx).
// O site usa o índice salvo nas configurações (site.catalog.index); sem índice
// para o PDF atual, vale a página escrita nos dados do produto.
//
// Este arquivo não importa nada em tempo de execução: roda no navegador, no
// Worker e nos scripts de build (scripts/catalog-pages.mjs).
import type { Product } from './catalog';

/** endereço do catálogo que acompanha o site (antes de qualquer troca pelo admin) */
export const CATALOG_PDF_PATH = '/downloads/catalogo-carol-componentes.pdf';
// Expressão (e não texto) de propósito: o build do GitHub Pages acrescenta o prefixo
// /carol-componentes-v5 aos textos "/downloads/..." e o arquivo precisa ser reconhecido com e sem ele.
const OWN_PDF = /\/downloads\/catalogo-carol-componentes\.pdf$/;

/** Índice "produto → página" de um PDF específico do catálogo. */
export type CatalogIndex = {
  /** o PDF que foi lido; índice de outro arquivo é ignorado */
  url: string;
  /** quando foi lido (ms) */
  at: number;
  /** total de páginas do PDF lido */
  total: number;
  /** id do produto → página (1 a total) */
  pages: Record<string, number>;
  /** ids com página informada à mão pela gestora para este PDF */
  fixed: number[];
  /**
   * Outros produtos do site achados neste PDF pelos códigos (id → página).
   * Só aparecem em "Nesta página" no visualizador; não viram link na página do produto.
   */
  also: Record<string, number>;
};

/** O que o site precisa saber do catálogo para resolver as páginas. */
export type CatalogPdfInfo = { pdf: { url: string }; index?: CatalogIndex | null; history?: string[] };

const pathOf = (url: string) => String(url || '').split('#')[0].split('?')[0];

/** true quando o endereço aponta para o catálogo da Carol (o atual, um anterior ou o que acompanha o site). */
export function isCatalogUrl(url: string, catalog?: CatalogPdfInfo | null): boolean {
  const path = pathOf(url);
  if (!path) return false;
  if (OWN_PDF.test(path)) return true;
  if (!catalog) return false;
  return [catalog.pdf?.url, ...(catalog.history || [])].some((k) => !!k && pathOf(k) === path);
}

/** número depois de #page= (0 quando não tem) */
export const pageInUrl = (url: string) => {
  const m = /#page=(\d+)/.exec(String(url || ''));
  return m ? Number(m[1]) : 0;
};

const SOURCE_TEXT = /cat[áa]logo\s+t[ée]cnico\s+carol\s+componentes/i;
const PAGE_WORD = /(p[áa]gina)(\s*)(\d+)/i;
const PAGE_WORD_ALL = /(p[áa]gina)(\s*)(\d+)/gi;

/** O produto cita o catálogo técnico da Carol (documento, origem ou "Fonte documental")? */
export function citesCatalog(p: Product, catalog?: CatalogPdfInfo | null): boolean {
  if ((p.documents || []).some((d) => isCatalogUrl(d.url, catalog))) return true;
  if (p.sourceUrl && isCatalogUrl(p.sourceUrl, catalog)) return true;
  return (p.attributes || []).some((a) => /fonte documental/i.test(a.name) && SOURCE_TEXT.test(a.value));
}

/** Página escrita nos dados do produto (a que valia quando ele foi cadastrado). 0 = nenhuma. */
export function dataPage(p: Product, catalog?: CatalogPdfInfo | null): number {
  for (const d of p.documents || []) if (isCatalogUrl(d.url, catalog) && pageInUrl(d.url)) return pageInUrl(d.url);
  if (p.sourceUrl && isCatalogUrl(p.sourceUrl, catalog) && pageInUrl(p.sourceUrl)) return pageInUrl(p.sourceUrl);
  for (const a of p.attributes || []) {
    if (!/fonte documental/i.test(a.name) || !SOURCE_TEXT.test(a.value)) continue;
    const m = PAGE_WORD.exec(a.value);
    if (m) return Number(m[3]);
  }
  for (const d of p.documents || []) {
    if (!isCatalogUrl(d.url, catalog)) continue;
    const m = PAGE_WORD.exec(d.title || '');
    if (m) return Number(m[3]);
  }
  return 0;
}

/** O índice salvo vale para o PDF atual? */
export const indexFits = (catalog?: CatalogPdfInfo | null) =>
  !!catalog?.index && pathOf(catalog.index.url) === pathOf(catalog.pdf?.url || '');

/**
 * Página do produto no catálogo atual.
 * 0 = o produto não cita o catálogo, ou o PDF atual foi lido e o produto não está nele.
 */
export function catalogPage(p: Product, catalog?: CatalogPdfInfo | null): number {
  if (!citesCatalog(p, catalog)) return 0;
  if (indexFits(catalog) && String(p.id) in catalog!.index!.pages) {
    const n = Number(catalog!.index!.pages[String(p.id)]);
    return Number.isSafeInteger(n) && n >= 1 && n <= (catalog!.index!.total || 5000) ? n : 0;
  }
  return dataPage(p, catalog);
}

/**
 * Texto exibido com a página atual: "Página 18" vira "Página 20" depois de trocar o PDF.
 * Sem página (produto não achado no PDF novo), a menção à página sai do texto.
 * Os dados do produto não mudam; só o que aparece na tela.
 */
export function pageLabel(text: string, page: number): string {
  const t = String(text || '');
  if (page > 0) return t.replace(PAGE_WORD_ALL, (_m, word: string, space: string) => word + space + page);
  return t
    .replace(/^\s*p[áa]gina\s*\d+\s*[–—-]\s*/i, '')
    .replace(/\s*\(\s*p[áa]gina\s*\d+\s*\)/gi, '')
    .replace(/\s*[,–—-]\s*p[áa]gina\s*\d+/gi, '')
    .trim();
}

/** Produtos do site que aparecem numa página do catálogo atual (para "Nesta página" no visualizador). */
export function productsOnPage(page: number, products: Product[], catalog?: CatalogPdfInfo | null): Product[] {
  if (!page) return [];
  const also = indexFits(catalog) ? catalog!.index!.also || {} : {};
  return products.filter((p) => catalogPage(p, catalog) === page || (!citesCatalog(p, catalog) && Number(also[String(p.id)]) === page));
}

// =====================================================================
// LEITURA DO PDF (pdf.js, no navegador ou no Node)
// =====================================================================

/** Texto em maiúsculas, sem acento, com traços comuns e espaços simples. */
export const pdfText = (s: string) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

type TextItem = { str?: string; hasEOL?: boolean };
type PdfLike = {
  numPages: number;
  getPage(n: number): Promise<{ getTextContent(): Promise<{ items: unknown[] }>; cleanup?: () => void }>;
};

/** Lê o texto de todas as páginas (índice 0 = página 1). */
export async function readPagesText(doc: PdfLike, onProgress?: (page: number, total: number) => void): Promise<string[]> {
  const out: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    out.push(pdfText((content.items as TextItem[]).map((i) => (i.str || '') + (i.hasEOL ? '\n' : ' ')).join('')));
    page.cleanup?.();
    onProgress?.(n, doc.numPages);
  }
  return out;
}

// =====================================================================
// LOCALIZAÇÃO DOS PRODUTOS NAS PÁGINAS
// =====================================================================

export type AnchorKind = 'norma' | 'codigo' | 'nome' | 'numero';
export type Anchor = { key: string; kind: AnchorKind; w: number; re: RegExp };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
// Sem lookbehind: iPads com Safari antigo não aceitam (?<!...).
const START = '(?:^|[^A-Z0-9])';

/** Expressão que acha um código ("RS-1,2", "KF-010 DB", "525.015") com espaços flexíveis. */
export function codePattern(code: string): RegExp | null {
  const parts = pdfText(code).match(/[A-Z]+|\d+|[^\sA-Z\d]/g);
  if (!parts?.length) return null;
  return new RegExp(START + parts.map(esc).join('\\s*') + '(?![0-9]|[,.]\\d|[A-Z])');
}

const STOP = new Set(
  'PARA COM SEM TIPO DE DA DO DAS DOS EM NA NO NAS NOS UMA UM LINHA MODELO MODELOS SERIE INDUSTRIAL INDUSTRIAIS PECA PECAS ACO INOX MEDIDA MEDIDAS PADRAO NORMA CAROL COMPONENTES ACESSORIOS REFERENCIA'.split(' '),
);
const NORM = /\b(DIN|ISO|NBR|ABNT|JIS|SAE|ANSI|ASTM)\s*-?\s*(\d{1,5})(?!\d)/g;

const isCodeLike = (s: string) => {
  const t = pdfText(s);
  if (t.length < 3 || t.length > 24) return false;
  return (/[A-Z]/.test(t) && /\d/.test(t)) || /^\d{2,}[./-]\d{2,}/.test(t);
};

/** Pistas para achar o produto num PDF: norma, códigos das medidas e das tabelas, palavras do nome. */
export function anchorsFor(p: Product): Anchor[] {
  const out = new Map<string, Anchor>();
  const add = (key: string, kind: AnchorKind, w: number, re: RegExp | null) => {
    if (re && !out.has(kind + key)) out.set(kind + key, { key, kind, w, re });
  };
  const normSources = [p.name, p.sku, ...(p.attributes || []).filter((a) => /norma|padr/i.test(a.name)).map((a) => a.value)];
  for (const src of normSources) {
    for (const m of pdfText(src).matchAll(NORM)) add(`${m[1]} ${m[2]}`, 'norma', 4, new RegExp(`${START}${m[1]}\\s*-?\\s*${m[2]}(?!\\d)`));
  }
  // Referência do produto ("UCT 200", "Série 525"): pesa mais que um código de medida.
  for (const part of String(p.sku || '').split(/\s*[\/,;]\s*/)) {
    const t = pdfText(part);
    if (isCodeLike(t) && !NORM.test(t)) add(t, 'codigo', 3, codePattern(t));
    NORM.lastIndex = 0;
  }
  const codes = new Set<string>();
  for (const v of p.variations || []) for (const c of [v.label, v.sku]) if (c) codes.add(c);
  for (const s of p.technicalSections || []) for (const row of s.rows || []) if (row[0]) codes.add(row[0]);
  for (const c of codes) {
    const t = pdfText(c);
    if (isCodeLike(t)) add(t, 'codigo', 1, codePattern(t));
    else if (/^\d{3,6}$/.test(t)) add(t, 'numero', 0.25, new RegExp(`${START}${t}(?![0-9]|[,.]\\d)`));
  }
  for (const word of pdfText(`${p.name} ${p.sku}`).split(/[^A-Z0-9]+/)) {
    if (word.length < 4 || /\d/.test(word) || STOP.has(word)) continue;
    add(word, 'nome', 0.7, new RegExp(`${START}${word}(?![A-Z])`));
  }
  return [...out.values()];
}

export type PageMatch = {
  /** página escolhida (1 a total) */
  page: number;
  /** pontuação da página escolhida e da segunda melhor */
  score: number;
  second: number;
  secondPage: number;
  /** pistas achadas na página escolhida (para explicar a escolha) */
  found: string[];
  /** quantos códigos do produto (medidas, tabela, referência) estão na página */
  codes: number;
  /** 'certa': sem dúvida; 'confira': outra página chegou perto */
  level: 'certa' | 'confira';
};

const words = (text: string) => new Set(text.split(/[^A-Z0-9,.]+/).filter((w) => w.length >= 3));
/** semelhança entre duas páginas (0 a 1) pelas palavras e números que elas têm */
export function pageSimilarity(a: string, b: string): number {
  const A = words(a), B = words(b);
  if (!A.size || !B.size) return 0;
  let both = 0;
  for (const w of A) if (B.has(w)) both++;
  return both / (A.size + B.size - both);
}

/**
 * Acha a página de cada produto num PDF.
 * `before`: texto da página antiga de cada produto (do PDF anterior), quando houver.
 * Ajuda nos produtos de código só numérico, como rolamentos.
 */
export function locate(pages: string[], products: Product[], before?: Map<number, string>): Map<number, PageMatch | null> {
  const total = pages.length;
  const df = new Map<string, boolean[]>();
  const hitsOf = (a: Anchor) => {
    const id = a.kind + a.key;
    let hits = df.get(id);
    if (!hits) {
      hits = pages.map((t) => a.re.test(t));
      df.set(id, hits);
    }
    return hits;
  };
  const result = new Map<number, PageMatch | null>();
  for (const p of products) {
    const anchors = anchorsFor(p);
    const score = new Array<number>(total).fill(0);
    const found: string[][] = pages.map(() => []);
    for (const a of anchors) {
      const hits = hitsOf(a);
      const count = hits.filter(Boolean).length;
      if (!count) continue;
      const idf = Math.log(1 + total / count);
      hits.forEach((h, i) => {
        if (!h) return;
        score[i] += a.w * idf;
        found[i].push(a.key);
      });
    }
    const old = before?.get(p.id);
    if (old) {
      pages.forEach((t, i) => {
        const sim = pageSimilarity(old, t);
        if (sim >= 0.25) {
          score[i] += 8 * sim;
          found[i].push(`página anterior ${Math.round(sim * 100)}% igual`);
        }
      });
    }
    // Melhor página; empate fica com a primeira (a tabela começa nela).
    let best = -1;
    score.forEach((s, i) => { if (best < 0 || s > score[best] + 1e-9) best = i; });
    if (best < 0 || score[best] < 3) { result.set(p.id, null); continue; }
    let secondPage = -1;
    score.forEach((s, i) => { if (i !== best && (secondPage < 0 || s > score[secondPage])) secondPage = i; });
    const second = secondPage >= 0 ? score[secondPage] : 0;
    result.set(p.id, {
      page: best + 1,
      score: Math.round(score[best] * 10) / 10,
      second: Math.round(second * 10) / 10,
      secondPage: secondPage + 1,
      found: found[best],
      codes: found[best].filter((k) => anchors.some((a) => a.kind === 'codigo' && a.key === k)).length,
      level: score[best] - second < 3 || second >= 0.92 * score[best] ? 'confira' : 'certa',
    });
  }
  return result;
}

/** Nova página de cada quadro "Consultar tabelas", pela semelhança com a página antiga. */
export function locateChapters(oldPages: string[], newPages: string[], chapterPages: number[]): (number | null)[] {
  return chapterPages.map((page) => {
    const old = oldPages[page - 1];
    if (!old) return null;
    let best = -1, bestSim = 0;
    newPages.forEach((t, i) => {
      const sim = pageSimilarity(old, t);
      if (sim > bestSim) { bestSim = sim; best = i; }
    });
    return best >= 0 && bestSim >= 0.3 ? best + 1 : null;
  });
}

/**
 * Monta o índice de um PDF com o que o localizador achou.
 * Produtos que citam o catálogo e não foram achados ficam com 0 (sem página).
 * Páginas informadas à mão para o MESMO PDF são mantidas.
 */
export function buildIndex(
  url: string,
  total: number,
  found: Map<number, PageMatch | null>,
  products: Product[],
  catalog?: CatalogPdfInfo | null,
  previous?: CatalogIndex | null,
): CatalogIndex {
  const same = !!previous && pathOf(previous.url) === pathOf(url);
  const fixed = same ? previous!.fixed.filter((id) => products.some((p) => p.id === id)) : [];
  const pages: Record<string, number> = {};
  const also: Record<string, number> = {};
  for (const p of products) {
    const m = found.get(p.id);
    if (citesCatalog(p, catalog)) {
      pages[String(p.id)] = fixed.includes(p.id) ? Number(previous!.pages[String(p.id)]) || 0 : m?.page || 0;
    } else if (m && m.level === 'certa' && m.codes >= 2) {
      also[String(p.id)] = m.page;
    }
  }
  return { url, at: Date.now(), total, pages, fixed, also };
}
