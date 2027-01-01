import type { Product } from './catalog';

/*
  Busca do catálogo (4.5.0). Roda no navegador, sobre o catálogo que está no ar
  (inclusive o que foi editado no /admin), sem serviço externo.

  Como encontra:
  · sem acento e sem maiúscula: "ANÉIS" = "aneis";
  · palavra inteira, nunca pedaço do meio: "anel" não casa mais com "pAINEL";
  · plural e singular do português: anel/anéis, mancal/mancais, coxim/coxins,
    amortecedor/amortecedores, botão/botões;
  · palavra da mesma família: nivelar/nivelador, amortecimento/amortecedor;
  · começo de palavra enquanto digita: "rola" acha rolamento;
  · erro de digitação, letra trocada, invertida ou faltando: "rolamneto", "rolameto";
  · escrita pelo som: "xaveta" = chaveta, "parafuzo" = parafuso, "calso" = calço;
  · sinônimos do ramo (seeger, circlip, rolimã, alicate de pressão...) e os que
    as gestoras cadastrarem no /admin;
  · códigos e medidas com ou sem traço e espaço: "kf010", "KF-010", "kf 010", "6205";
  · trechos de outros campos: família, linha do menu, marca, material, acabamento,
    aplicação, norma, resumo e descrição.

  Como ordena: cada palavra vale mais quando aparece no nome ou no código, menos na
  descrição; palavra rara vale mais que palavra comum; encontro exato vale mais que
  aproximado; nome que começa com o que foi digitado e palavras em sequência sobem.
  Primeiro vêm as peças com todas as palavras; se nenhuma tiver todas, as que têm
  mais palavras (marcadas como "parecidas").
*/

export type Segment = { text: string; hl: boolean };
export type SearchLine = { id: string; name: string; visible: boolean; productIds: number[] };
export type SearchConfig = { lines?: SearchLine[]; synonyms?: string[][] };
type FieldKey = 'name' | 'code' | 'family' | 'brand' | 'attr' | 'summary' | 'desc';
type Quality = 'exato' | 'plural' | 'inicio' | 'familia' | 'som' | 'digitacao' | 'sinonimo' | 'codigo';

export type Hit = {
  product: Product;
  score: number;
  /** não tem todas as palavras da busca */
  partial: boolean;
  /** nome com os trechos encontrados destacados */
  name: Segment[];
  /** trecho de outro campo onde a busca foi encontrada */
  snippet?: { label: string; parts: Segment[] };
  /** medida encontrada pelo código: o produto abre já nela */
  variant?: string;
};
export type Group = { kind: 'familia' | 'linha'; id: string; name: string; count: number; parts: Segment[] };
export type SearchResult = {
  query: string;
  hits: Hit[];
  /** nenhuma peça tem todas as palavras: a lista mostra as mais parecidas */
  partial: boolean;
  /** busca corrigida ("rolamneto" → "rolamento"), quando a correção decidiu o resultado */
  corrected?: string;
  /** famílias e linhas do menu que combinam com a busca */
  groups: Group[];
};
export type Engine = {
  search: (query: string) => SearchResult;
  /** id → pontuação (null = busca vazia, sem filtro) */
  scores: (query: string) => Map<number, number> | null;
  /** monta o índice com antecedência (quando o navegador estiver livre) */
  warm: () => void;
};

// ---------------------------------------------------------------- texto
const MARKS = /[\u0300-\u036f]/g;
const foldChar = (c: string) => c.normalize('NFD').replace(MARKS, '').toLowerCase().replace(/[×✕]/g, 'x').replace(/[º°ª]/g, ' ');
/** Texto sem acento e minúsculo, com o mapa de cada letra para a posição no original. */
function foldMap(text: string) {
  const src = text.normalize('NFC');
  let folded = '';
  const map: number[] = [];
  for (let i = 0; i < src.length; i++) {
    const f = foldChar(src[i]);
    for (let k = 0; k < f.length; k++) { folded += f[k]; map.push(i); }
  }
  return { src, folded, map };
}
export const fold = (s: string) => foldMap(String(s || '')).folded;
const TOKEN = /[a-z]+|\d+(?:[.,]\d+)?/g;
type Tok = { t: string; s: number; e: number; num: boolean };
function tokens(folded: string): Tok[] {
  const out: Tok[] = [];
  for (const m of folded.matchAll(TOKEN)) {
    const num = /\d/.test(m[0][0]);
    // número sem zero à esquerda: "020" = "20", "KF-010" = "kf 10"; decimal com ponto: "0,4" = "0.4"
    const t = num ? m[0].replace(',', '.').replace(/^0+(?=\d)/, '') : m[0];
    out.push({ t, s: m.index!, e: m.index! + m[0].length, num });
  }
  return out;
}
const compact = (s: string) => fold(s).replace(/[^a-z0-9/]/g, '');

const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'as', 'os', 'em', 'no', 'na', 'nos', 'nas', 'para', 'pra', 'por', 'com', 'sem', 'um', 'uma', 'ao', 'aos', 'que', 'ou', 'p', 'c', 's']);

/** Formas de singular possíveis de uma palavra no plural (regras do português, aplicadas todas). */
function singulars(t: string): string[] {
  if (t.length < 3 || /\d/.test(t)) return [];
  const out = new Set<string>();
  const add = (s: string) => { if (s.length >= 2 && s !== t) out.add(s); };
  if (t.endsWith('ns')) add(t.slice(0, -2) + 'm');
  if (t.endsWith('oes') || t.endsWith('aes')) add(t.slice(0, -3) + 'ao');
  if (t.endsWith('ais')) add(t.slice(0, -3) + 'al');
  if (t.endsWith('eis')) add(t.slice(0, -3) + 'el');
  if (t.endsWith('ois')) add(t.slice(0, -3) + 'ol');
  if (t.endsWith('is') && t.length >= 5) add(t.slice(0, -2) + 'il');
  if (/(r|z|l|s)es$/.test(t)) add(t.slice(0, -2));
  if (t.endsWith('s')) add(t.slice(0, -1));
  return [...out];
}
const ROOT_SUFFIXES = ['amentos', 'imentos', 'amento', 'imento', 'mentos', 'mento', 'adoras', 'adores', 'edores', 'idores', 'izadas', 'izados', 'acoes', 'icoes', 'adora', 'ador', 'edor', 'idor', 'izada', 'izado', 'acao', 'icao', 'ancia', 'encia', 'aveis', 'iveis', 'avel', 'ivel', 'agens', 'agem', 'arios', 'arias', 'orios', 'orias', 'entes', 'antes', 'coes', 'cao', 'ario', 'aria', 'orio', 'oria', 'icos', 'icas', 'osos', 'osas', 'ados', 'adas', 'idos', 'idas', 'ante', 'ente', 'ico', 'ica', 'oso', 'osa', 'ado', 'ada', 'ido', 'ida', 'ar', 'er', 'ir', 'os', 'as', 'es', 'o', 'a', 'e', 's'];
/** Raiz da palavra para achar a mesma família (nivelar/nivelador, fixação/fixar). */
function rootOf(t: string): string | null {
  if (t.length < 4 || /\d/.test(t)) return null;
  for (const suf of ROOT_SUFFIXES) if (t.endsWith(suf) && t.length - suf.length >= 3) return t.slice(0, -suf.length);
  return null;
}
/** Chave pelo som (português do Brasil): ch=x, ç=ss=s=z, qu=k, ge=je, h mudo, letras dobradas. */
function phonetic(word: string): string {
  let s = word.toLowerCase().replace(/ç/g, 's').normalize('NFD').replace(MARKS, '');
  s = s.replace(/ph/g, 'f').replace(/th/g, 't').replace(/ch|sh/g, 'x').replace(/lh/g, 'li').replace(/nh/g, 'ni')
    .replace(/[sx]c(?=[ei])/g, 's').replace(/qu/g, 'k').replace(/gu(?=[ei])/g, 'g').replace(/g(?=[ei])/g, 'j')
    .replace(/c(?=[ei])/g, 's').replace(/[cq]/g, 'k').replace(/z/g, 's').replace(/y/g, 'i').replace(/w/g, 'v')
    .replace(/h/g, '').replace(/([a-z])\1+/g, '$1');
  return s;
}
/** Distância de edição com troca de letras vizinhas (Damerau, OSA), com teto e saída antecipada. */
function distance(a: string, b: string, cap: number): number {
  if (a === b) return 0;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > cap) return cap + 1;
  let prev2: number[] = [], prev = Array.from({ length: lb + 1 }, (_, j) => j);
  for (let i = 1; i <= la; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < best) best = v;
    }
    if (best > cap) return cap + 1;
    prev2 = prev; prev = cur;
  }
  return prev[lb];
}

// ---------------------------------------------------------------- sinônimos
// Grupos de termos equivalentes no ramo industrial. Cada termo leva aos outros do grupo.
export const BUILTIN_SYNONYMS: string[][] = [
  ['rolamento', 'rolimã', 'bearing'],
  ['anel de retenção', 'anel elástico', 'anel seeger', 'seeger', 'anel trava', 'circlip'],
  ['pino elástico', 'pino mola', 'pino tubular', 'spring pin'],
  ['pino extrator', 'pino ejetor', 'extrator'],
  ['mola prato', 'arruela belleville', 'belleville', 'mola disco'],
  ['amortecedor', 'antivibratório', 'isolador de vibração'],
  ['vibra stop', 'vibrastop'],
  ['pé nivelador', 'nivelador', 'pé de máquina', 'sapata niveladora', 'pé regulável', 'pé ajustável'],
  ['manípulo', 'manopla', 'knob', 'pomo'],
  ['puxador', 'alça', 'pegador', 'handle'],
  ['maçaneta', 'puxador de porta'],
  ['grampo', 'clamp', 'grampo rápido'],
  ['grampo tensor', 'grampo de engate', 'fecho tensor', 'latch'],
  ['grampo torpedo', 'grampo empurrador', 'push pull'],
  ['grampo sargento', 'sargento', 'grampo tipo c'],
  ['alicate de fixação', 'alicate de pressão', 'alicate grampo'],
  ['morsa', 'torno de bancada'],
  ['mesa de solda', 'mesa de soldagem'],
  ['mancal', 'pillow block', 'caixa de rolamento'],
  ['volante', 'handwheel', 'volante de manobra'],
  ['olhal', 'parafuso olhal', 'porca olhal', 'eye bolt', 'olhal de içamento', 'olhal de suspensão'],
  ['visor de óleo', 'nível de óleo', 'visor de nível'],
  ['esfera', 'bola'],
  ['batente', 'bumper', 'stopper'],
  ['posicionador', 'indexador', 'pino indexador', 'pino posicionador'],
  ['mordente', 'garra'],
  ['hvac', 'ar condicionado', 'climatização'],
  ['base de inércia', 'base inercial'],
  ['baquelite', 'termofixo', 'fenólico'],
  ['termoplástico', 'plástico'],
  ['inox', 'aço inoxidável'],
  ['zincado', 'galvanizado'],
  ['arruela de trava', 'arruela de travamento', 'arruela trava'],
];

// ---------------------------------------------------------------- índice
type Field = { key: FieldKey; label: string; src: string; folded: string; map: number[]; toks: Tok[]; variant?: string };
type Doc = { p: Product; fields: Field[]; nameFolded: string };
type Posting = { doc: number; field: number; tok: number };
type Cand = { term: string; q: number; how: Quality };

const WEIGHT: Record<FieldKey, number> = { name: 10, code: 8, family: 6, brand: 4, attr: 2.6, summary: 2, desc: 1.4 };
const SKIP_ATTR = /^(fabricante|categoria|fonte documental|pend[eê]ncia)/i;

class Index {
  docs: Doc[] = [];
  post = new Map<string, Posting[]>();
  df = new Map<string, number>();
  surface = new Map<string, string>();
  plural = new Map<string, Set<string>>();
  roots = new Map<string, Set<string>>();
  sound = new Map<string, Set<string>>();
  vocab: string[] = [];
  synonyms: { phrase: string[]; group: number }[][] = [];
  groups: string[][][] = [];
  families: { name: string; folded: string; toks: Tok[]; src: string; map: number[]; count: number }[] = [];
  lines: { id: string; name: string; folded: string; toks: Tok[]; src: string; map: number[]; count: number }[] = [];
  cache = new Map<string, SearchResult>();
  /** pedaços de código em sequência ("kf"+"10" = "kf10", "m"+"8" = "m8") → campos onde aparecem */
  seq = new Map<string, { doc: number; field: number }[]>();
  /** palavras dos nomes de família e linha (e o singular delas): existem no site mesmo sem peça */
  groupWords = new Set<string>();

  constructor(products: Product[], cfg: SearchConfig) {
    const famCount = new Map<string, number>();
    products.forEach((p) => {
      const fields: Field[] = [];
      const add = (key: FieldKey, text: string, label = '', variant?: string) => {
        const t = String(text || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
        if (!t) return;
        const { src, folded, map } = foldMap(t);
        fields.push({ key, label, src, folded, map, toks: tokens(folded), variant });
      };
      add('name', String(p.name || '').replace(/\s*\/\s*Merkbak/gi, '').replace(/\s*Merkbak$/i, '')); // o nome como aparece no site (shortName)
      const seenCodes = new Set<string>();
      const codeEntry = (text: string, variant?: string) => {
        const k = compact(text);
        if (!k || seenCodes.has(k) || garbled(text)) return;
        seenCodes.add(k);
        add('code', text, variant ? 'Medida' : 'Código', variant);
      };
      if (p.sku && compact(p.sku) !== compact(p.name)) codeEntry(p.sku);
      for (const v of p.variations || []) { codeEntry(v.label, v.label); if (v.sku && v.sku !== v.label) codeEntry(v.sku, v.label); }
      for (const c of p.categories || []) { add('family', c.name, 'Família'); famCount.set(c.name, (famCount.get(c.name) || 0) + 1); }
      add('brand', [...new Set([p.brand, p.supplier].filter(Boolean))].join(' · '), 'Marca');
      for (const a of p.attributes || []) if (a?.value && !SKIP_ATTR.test(a.name || '')) add('attr', a.value, (a.name || '').replace(/^./, (c) => c.toUpperCase()).toLowerCase().replace(/^./, (c) => c.toUpperCase()));
      add('summary', p.summary, 'Resumo');
      const desc = String(p.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      if (desc && fold(desc) !== fold(p.summary || '')) add('desc', desc, 'Descrição');
      this.docs.push({ p, fields, nameFolded: fields[0]?.folded || '' });
    });
    // códigos: toda sequência de até 6 pedaços seguidos no nome e nos códigos vira chave
    this.docs.forEach((d, di) => {
      d.fields.forEach((f, fi) => {
        if (f.key !== 'code' && f.key !== 'name') return;
        const keys = new Set<string>();
        for (let i = 0; i < f.toks.length; i++) { let k = ''; for (let j = i; j < Math.min(f.toks.length, i + 6); j++) { k += f.toks[j].t; if (/\d/.test(k)) keys.add(k); } }
        for (const c of expandCodes(f.src)) keys.add(tokens(c).map((t) => t.t).join(''));
        for (const k of keys) { let l = this.seq.get(k); if (!l) { l = []; this.seq.set(k, l); } l.push({ doc: di, field: fi }); }
      });
    });
    // listas invertidas
    this.docs.forEach((d, di) => {
      const seen = new Set<string>();
      d.fields.forEach((f, fi) => f.toks.forEach((tk, ti) => {
        if (!tk.num && tk.t.length < 2) return;
        let list = this.post.get(tk.t);
        if (!list) { list = []; this.post.set(tk.t, list); }
        list.push({ doc: di, field: fi, tok: ti });
        if (!seen.has(tk.t)) { seen.add(tk.t); this.df.set(tk.t, (this.df.get(tk.t) || 0) + 1); }
        if (!this.surface.has(tk.t) || f.key === 'name' || f.key === 'family') {
          const word = f.src.slice(f.map[tk.s], f.map[tk.e - 1] + 1).toLowerCase();
          if (!this.surface.has(tk.t) || (f.key === 'name' && !/[A-Z]{2}/.test(word))) this.surface.set(tk.t, word);
        }
      }));
    });
    this.vocab = [...this.post.keys()];
    const put = (m: Map<string, Set<string>>, k: string | null, term: string) => { if (!k) return; let s = m.get(k); if (!s) { s = new Set(); m.set(k, s); } s.add(term); };
    for (const term of this.vocab) {
      if (/\d/.test(term)) continue;
      put(this.plural, term, term);
      for (const s of singulars(term)) put(this.plural, s, term);
      put(this.roots, rootOf(term), term);
      put(this.sound, phonetic(this.surface.get(term) || term), term);
    }
    // sinônimos: frases já sem acento e sem palavras vazias, guardadas pela forma de singular
    const groups = [...BUILTIN_SYNONYMS, ...(cfg.synonyms || [])].map((g) => g.map((p) => tokens(fold(p)).map((t) => t.t).filter((t) => !STOP.has(t))).filter((p) => p.length));
    this.groups = groups.filter((g) => g.length > 1);
    for (const [name, count] of famCount) { const m = foldMap(name); this.families.push({ name, count, folded: m.folded, toks: tokens(m.folded), src: m.src, map: m.map }); }
    const exists = new Set(products.map((p) => p.id));
    for (const l of cfg.lines || []) if (l.visible) { const m = foldMap(l.name); this.lines.push({ id: l.id, name: l.name, count: l.productIds.filter((id) => exists.has(id)).length, folded: m.folded, toks: tokens(m.folded), src: m.src, map: m.map }); }
    for (const g of [...this.families, ...this.lines]) for (const t of g.toks) if (!t.num && t.t.length >= 3) { this.groupWords.add(t.t); for (const k of singulars(t.t)) this.groupWords.add(k); }
  }

  idf(term: string) {
    const n = this.docs.length || 1;
    return 1 + Math.log(n / (this.df.get(term) || n)) / Math.log(n + 1);
  }

  /**
   * Termos do catálogo que correspondem a uma palavra digitada, com a qualidade do encontro.
   * Camadas: exata e plural/singular; começo de palavra; mesma família de palavras;
   * e só quando a palavra não existe no catálogo, som parecido e erro de digitação.
   */
  expand(raw: string, word: string, last: boolean, numPrefix = true): Cand[] {
    const best = new Map<string, Cand>();
    const offer = (term: string, q: number, how: Quality) => { const c = best.get(term); if (!c || c.q < q) best.set(term, { term, q, how }); };
    const done = () => [...best.values()].sort((a, b) => b.q - a.q).slice(0, 60);
    if (this.post.has(word)) offer(word, 1, 'exato');
    if (/^\d/.test(word)) {
      if (last && numPrefix && word.length >= 2) for (const term of this.vocab) if (term !== word && term.startsWith(word) && /^\d/.test(term)) offer(term, 0.74, 'inicio');
      return done();
    }
    for (const k of [word, ...singulars(word)]) for (const term of this.plural.get(k) || []) if (term !== word) offer(term, 0.96, 'plural');
    const known = best.size > 0 || [word, ...singulars(word)].some((k) => this.groupWords.has(k));
    if (word.length >= 3 || (last && word.length >= 2)) {
      for (const term of this.vocab) if (term.length > word.length && term.startsWith(word) && !/^\d/.test(term)) offer(term, 0.72 + 0.22 * (word.length / term.length), 'inicio');
    }
    const r = word.length >= (known ? 6 : 4) ? rootOf(word) : null;
    if (r) for (const term of this.roots.get(r) || []) offer(term, 0.62, 'familia');
    if (known || [...best.values()].some((c) => c.how === 'inicio')) return done();
    // a palavra não existe no catálogo: som parecido e erro de digitação
    for (const term of this.sound.get(phonetic(raw)) || []) offer(term, 0.82, 'som');
    const cap = word.length <= 3 ? 0 : word.length <= 5 ? 1 : word.length <= 9 ? 2 : 3;
    if (cap) for (const term of this.vocab) {
      if (/^\d/.test(term)) continue;
      if (Math.abs(term.length - word.length) <= cap) {
        const d = distance(word, term, cap);
        if (d <= cap && (d === 1 || term[0] === word[0])) offer(term, d === 1 ? (term[0] === word[0] ? 0.7 : 0.62) : d === 2 ? 0.5 : 0.38, 'digitacao');
      }
      // começo de palavra com erro enquanto digita: "rolma" → "rolamento"
      if (last && word.length >= 4 && term.length > word.length + 1 && term[0] === word[0]) {
        const d = Math.min(distance(word, term.slice(0, word.length), 1), distance(word, term.slice(0, word.length + 1), 1));
        if (d <= 1) offer(term, 0.55, 'digitacao');
      }
    }
    // a palavra corrigida vale também no plural ou no singular
    for (const c of [...best.values()]) for (const k of [c.term, ...singulars(c.term)]) for (const term of this.plural.get(k) || []) offer(term, c.q * 0.98, c.how);
    return done();
  }

  /** Versões da busca com sinônimos trocados (no máximo 8): a original e uma por termo equivalente. */
  variants(words: string[]): { words: string[]; w: number; orig: boolean; span?: [number, number] }[] {
    const out: { words: string[]; w: number; orig: boolean; span?: [number, number] }[] = [{ words, w: 1, orig: true }];
    const keys = (t: string) => new Set([t, ...singulars(t)]);
    const same = (a: string, b: string) => { const kb = keys(b); for (const k of keys(a)) if (kb.has(k)) return true; return false; };
    const find = (phrase: string[]) => { for (let i = 0; i + phrase.length <= words.length; i++) if (phrase.every((t, k) => same(t, words[i + k]))) return i; return -1; };
    for (const group of this.groups) {
      let at = -1, used: string[] = [];
      for (const phrase of [...group].sort((a, b) => b.length - a.length)) { at = find(phrase); if (at >= 0) { used = phrase; break; } }
      if (at < 0) continue;
      for (const alt of group) {
        if (alt === used || out.length >= 8) continue;
        out.push({ words: [...words.slice(0, at), ...alt, ...words.slice(at + used.length)], w: 0.9, orig: false, span: [at, at + alt.length] });
      }
    }
    return out;
  }

  /** Campos com o código digitado (exato; ou começo de código, enquanto digita o último pedaço). */
  codeLookup(key: string, prefix: boolean): Map<number, { field: number; q: number }> {
    const out = new Map<number, { field: number; q: number }>();
    const put = (list: { doc: number; field: number }[], q: number) => {
      for (const { doc, field } of list) {
        const cur = out.get(doc);
        const better = !cur || cur.q < q || (cur.q === q && !this.docs[doc].fields[cur.field].variant && this.docs[doc].fields[field].variant);
        if (better) out.set(doc, { field, q });
      }
    };
    put(this.seq.get(key) || [], 1);
    if (prefix && key.length >= 2) for (const [k, list] of this.seq) if (k.length > key.length && k.startsWith(key)) put(list, 0.75);
    return out;
  }

  run(query: string): SearchResult {
    const hit = this.cache.get(query);
    if (hit) return hit;
    const result = this.compute(query);
    this.cache.set(query, result);
    if (this.cache.size > 40) this.cache.delete(this.cache.keys().next().value!);
    return result;
  }

  compute(query: string): SearchResult {
    const raw = String(query || '').slice(0, 120);
    const { src: qsrc, folded: qf, map: qmap } = foldMap(raw);
    const qtoks = tokens(qf);
    const none: SearchResult = { query: raw, hits: [], partial: false, groups: [] };
    if (!qtoks.length) return none;
    const rawOf = (tk: Tok) => qsrc.slice(qmap[tk.s], qmap[tk.e - 1] + 1);
    const typingLast = !/\s$/.test(raw);
    const lastTok = qtoks[qtoks.length - 1];

    // Pedaços separados por espaço. Pedaço com letra e número ("m8", "kf-010", "e-020") vale como um
    // código inteiro, e também letras curtas seguidas de número ("kf 010", "din 471").
    const chunks: Tok[][] = [];
    for (const m of qf.matchAll(/\S+/g)) {
      const a = m.index!, b = a + m[0].length;
      const toks = qtoks.filter((t) => t.s >= a && t.e <= b);
      if (toks.length) chunks.push(toks);
    }
    const keyOf = (c: Tok[]) => c.map((t) => t.t).join('');
    const hasNum = (c: Tok[]) => c.some((t) => t.num);
    const hasWord = (c: Tok[]) => c.some((t) => !t.num);
    type Code = { toks: Tok[]; hits: Map<number, { field: number; q: number }>; len: number };
    const codes: Code[] = [];
    const inCode = new Set<Tok>();
    // começo de código só enquanto digita o último pedaço, e nunca depois de número com zero à esquerda
    // ("kf010" está completo: não puxa o KF-102)
    const typing = (k: number) => {
      if (!typingLast || k !== chunks.length - 1) return false;
      const lastNum = [...chunks[k]].reverse().find((t) => t.num);
      return !lastNum || !/^0\d/.test(rawOf(lastNum));
    };
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i], next = chunks[i + 1];
      if (next && !hasNum(c) && c.length === 1 && c[0].t.length <= 4 && hasNum(next)) {
        const hits = this.codeLookup(keyOf([...c, ...next]), typing(i + 1));
        if (hits.size) { codes.push({ toks: [...c, ...next], hits, len: keyOf([...c, ...next]).length }); [...c, ...next].forEach((t) => inCode.add(t)); i++; continue; }
      }
      if (hasNum(c) && hasWord(c)) {
        const hits = this.codeLookup(keyOf(c), typing(i));
        if (hits.size) { codes.push({ toks: c, hits, len: keyOf(c).length }); c.forEach((t) => inCode.add(t)); }
      }
    }
    const required = qtoks.filter((tk) => !inCode.has(tk) && !STOP.has(tk.t) && (tk.num || tk.t.length >= 2 || qtoks.length === 1));
    const optional = qtoks.filter((tk) => !inCode.has(tk) && !required.includes(tk));
    const units = required.length + codes.length;
    if (!units) return none;
    // número digitado sozinho também acha a medida com esse código ("6205" abre o rolamento na 6205)
    const numCodes = required.filter((t) => t.num && t.t.length >= 3).map((t) => ({ hits: this.codeLookup(t.t, false), len: t.t.length }));

    type Acc = { n: number; s: number[]; how: (Quality | '')[]; best: ({ field: number; s: number } | undefined)[]; marks: Map<number, Set<number>>; orig: boolean };
    const mark = (marks: Map<number, Set<number>>, field: number, tok: number) => { let set = marks.get(field); if (!set) { set = new Set(); marks.set(field, set); } set.add(tok); };
    const chosen = new Map<number, Acc>();
    const allMarks = new Map<number, Map<number, Set<number>>>();
    const frac = (a: Acc) => a.s.filter((v) => v > 0).length / a.n;
    const sum = (a: Acc) => a.s.reduce((x, y) => x + y, 0);
    let origCands: Cand[][] = [];
    if (required.length) for (const vr of this.variants(required.map((t) => t.t))) {
      const cands = vr.words.map((w, i) => vr.orig
        ? this.expand(rawOf(required[i]), w, required[i] === lastTok && typingLast, units === 1 || w.length >= 3)
        : this.expand(w, w, false).filter((c) => c.how === 'exato' || c.how === 'plural').map((c) => ({ ...c, q: c.q * vr.w, how: 'sinonimo' as Quality })));
      if (vr.orig) origCands = cands;
      const local = new Map<number, Acc>();
      // sinônimo de várias palavras ("pino mola"): as palavras precisam estar juntas no mesmo campo
      const spanned = !vr.orig && vr.span && vr.span[1] - vr.span[0] > 1 ? vr.span : null;
      const spanPos = new Map<number, Map<number, Map<number, number[]>>>();
      cands.forEach((list, i) => {
        for (const c of list) {
          const idf = vr.orig ? this.idf(c.term) : 1;
          for (const pst of this.post.get(c.term) || []) {
            const f = this.docs[pst.doc].fields[pst.field];
            if (!vr.orig && f.key === 'brand') continue; // sinônimo ("seeger") não vale pela marca (Seeger-Orbis)
            const sc = c.q * WEIGHT[f.key] * idf;
            let a = local.get(pst.doc);
            if (!a) { a = { n: vr.words.length, s: Array(vr.words.length).fill(0), how: Array(vr.words.length).fill(''), best: [], marks: new Map(), orig: vr.orig }; local.set(pst.doc, a); }
            if (sc > a.s[i]) { a.s[i] = sc; a.how[i] = c.how; a.best[i] = { field: pst.field, s: sc }; }
            mark(a.marks, pst.field, pst.tok);
            if (spanned) { let byField = spanPos.get(pst.doc); if (!byField) { byField = new Map(); spanPos.set(pst.doc, byField); } let w = byField.get(pst.field); if (!w) { w = new Map(); byField.set(pst.field, w); } w.set(i, [...(w.get(i) || []), pst.tok]); }
          }
        }
      });
      if (spanned) for (const di of [...local.keys()]) {
        const together = [...(spanPos.get(di)?.values() || [])].some((w) => {
          let prev = w.get(spanned[0]) || [];
          for (let k = spanned[0] + 1; k < spanned[1]; k++) { const cur = (w.get(k) || []).filter((p) => prev.some((x) => p > x && p - x <= 2)); if (!cur.length) return false; prev = cur; }
          return prev.length > 0;
        });
        if (!together) local.delete(di);
      }
      for (const [di, a] of local) {
        let m = allMarks.get(di);
        if (!m) { m = new Map(); allMarks.set(di, m); }
        for (const [fi, set] of a.marks) for (const t of set) mark(m, fi, t);
        const prev = chosen.get(di);
        if (!prev || frac(a) > frac(prev) || (frac(a) === frac(prev) && sum(a) > sum(prev))) chosen.set(di, a);
      }
    }

    const scored: { di: number; score: number; cover: number; codeField: number }[] = [];
    const q = qf.trim();
    const ids = new Set<number>([...chosen.keys(), ...codes.flatMap((c) => [...c.hits.keys()])]);
    for (const di of ids) {
      const d = this.docs[di];
      const a = chosen.get(di);
      const codeHits = codes.map((c) => c.hits.get(di)).filter((h): h is { field: number; q: number } => !!h);
      const cover = ((a ? frac(a) * required.length : 0) + codeHits.length) / units;
      let score = (a ? sum(a) : 0) + codeHits.reduce((x, h) => x + 60 * h.q * (d.fields[h.field].variant ? 1 : 0.92), 0);
      // medida que abre o produto: o código mais específico (mais longo) entre os encontrados
      const pickable: { field: number; q: number; len: number }[] = [];
      codes.forEach((c) => { const h = c.hits.get(di); if (h) pickable.push({ ...h, len: c.len }); });
      for (const nc of numCodes) { const h = nc.hits.get(di); if (h) { score += 12; pickable.push({ ...h, len: nc.len }); } }
      pickable.sort((x, y) => Number(!!d.fields[y.field].variant) - Number(!!d.fields[x.field].variant) || y.len - x.len || y.q - x.q);
      const codeField = pickable[0]?.field ?? -1;
      const marks = allMarks.get(di) || new Map<number, Set<number>>();
      if (a && a.best.length && a.best.filter(Boolean).length === a.n && a.best.every((b) => !b || b.field === 0)) score *= 1.22;
      if (d.nameFolded.startsWith(q)) score *= 1.3;
      else if (d.fields[0]?.toks[0] && (origCands[0] || []).some((c) => c.term === d.fields[0].toks[0].t)) score *= 1.2;
      if (d.nameFolded === q) score *= 1.5;
      const inName = marks.get(0);
      if (inName && inName.size) { const first = Math.min(...inName); score *= first === 0 ? 1.1 : first === 1 ? 1.05 : 1; }
      if (a && a.n > 1) for (const [, set] of marks) {
        const arr = [...set].sort((x, y) => x - y);
        let run = 1, top = 1;
        for (let k = 1; k < arr.length; k++) { run = arr[k] === arr[k - 1] + 1 ? run + 1 : 1; top = Math.max(top, run); }
        if (top >= 2) { score *= 1.12; break; }
      }
      for (const o of optional) if (d.fields[0]?.toks.some((t) => t.t === o.t)) score += 2;
      if (a && !a.orig) score *= 0.97;
      if (cover < 1) score *= 0.5 * cover * cover;
      if (score > 0) scored.push({ di, score, cover, codeField });
    }
    let pool = scored.filter((x) => x.cover >= 0.999);
    let partial = false;
    if (!pool.length && scored.length) {
      const top = Math.max(...scored.map((x) => x.cover));
      if (top >= 0.5) { pool = scored.filter((x) => x.cover === top); partial = true; }
    }
    pool.sort((x, y) => y.score - x.score || this.docs[x.di].p.name.localeCompare(this.docs[y.di].p.name, 'pt-BR'));

    // correção ("rolamneto" → "rolamento") quando as melhores peças só vieram por aproximação
    let corrected: string | undefined;
    const lead = pool.slice(0, 5).map((x) => ({ di: x.di, a: chosen.get(x.di) })).filter((x): x is { di: number; a: Acc } => !!x.a && x.a.orig);
    if (lead.length) {
      const fixes = required.map((tk, i) => {
        if (!lead.every(({ a }) => a.how[i] === 'digitacao' || a.how[i] === 'som')) return null;
        const votes = new Map<string, number>();
        for (const { di, a } of lead) {
          const b = a.best[i];
          if (!b) continue;
          const f = this.docs[di].fields[b.field];
          for (const ti of a.marks.get(b.field) || []) {
            const t = f.toks[ti]?.t;
            if (t && (origCands[i] || []).some((c) => c.term === t && (c.how === 'digitacao' || c.how === 'som'))) votes.set(t, (votes.get(t) || 0) + 1);
          }
        }
        const top = [...votes.entries()].sort((x, y) => distance(tk.t, x[0], 9) - distance(tk.t, y[0], 9) || y[1] - x[1])[0];
        return top ? this.surface.get(top[0]) || top[0] : null;
      });
      if (fixes.some(Boolean)) corrected = qtoks.map((tk) => { const i = required.indexOf(tk); return i >= 0 && fixes[i] ? fixes[i] : rawOf(tk); }).join(' ');
    }

    const hits = pool.map((x) => this.hit(x.di, allMarks.get(x.di) || new Map(), chosen.get(x.di)?.best || [], x.codeField, x.score, partial));
    return { query: raw, hits, partial, corrected, groups: this.matchGroups(required, typingLast ? lastTok : undefined) };
  }

  hit(di: number, marks: Map<number, Set<number>>, best: ({ field: number; s: number } | undefined)[], codeField: number, score: number, partial: boolean): Hit {
    const d = this.docs[di];
    const name = segments(d.fields[0], marks.get(0));
    // trecho de outro campo só quando acrescenta algo: o código encontrado, ou o campo
    // onde estava uma palavra que não está no nome (a família já aparece embaixo do nome)
    let pick = codeField > 0 ? codeField : -1;
    if (pick < 0) { let top = 0; for (const b of best) if (b && b.field > 0 && d.fields[b.field].key !== 'family' && b.s > top) { pick = b.field; top = b.s; } }
    if (pick < 0) return { product: d.p, score, partial, name };
    const f = d.fields[pick];
    if (pick === codeField && !f.variant && compact(d.fields[0].src).includes(compact(f.src))) return { product: d.p, score, partial, name };
    const hl = pick === codeField ? new Set(f.toks.map((_, i) => i)) : marks.get(pick);
    return { product: d.p, score, partial, name, snippet: { label: f.label, parts: excerpt(f, hl) }, variant: pick === codeField ? f.variant : undefined };
  }

  /** Famílias e linhas do menu cujo nome tem todas as palavras da busca (inclusive linha ainda sem peças). */
  matchGroups(required: Tok[], last?: Tok): Group[] {
    if (!required.length) return [];
    const keys = (t: string) => new Set([t, ...singulars(t)]);
    const quality = (tk: Tok, word: string) => {
      const t = tk.t;
      if (t === word) return 1;
      const kt = keys(t);
      for (const k of keys(word)) if (kt.has(k)) return 0.96;
      if (word.startsWith(t) && (t.length >= 3 || (tk === last && t.length >= 2))) return 0.8;
      if (t.length >= 5 && distance(t, word, 1) <= 1) return 0.65;
      if (t.length >= 4 && phonetic(t) === phonetic(word)) return 0.7;
      return 0;
    };
    const test = (toks: Tok[]) => {
      const marks = new Set<number>();
      let total = 0;
      for (const tk of required) {
        let best = 0;
        toks.forEach((g, gi) => { const q = quality(tk, g.t); if (q > 0) { marks.add(gi); if (q > best) best = q; } });
        if (!best) return null;
        total += best;
      }
      return { s: total, marks };
    };
    const out: (Group & { s: number })[] = [];
    for (const l of this.lines) { const r = test(l.toks); if (r) out.push({ kind: 'linha', id: l.id, name: l.name, count: l.count, parts: segments(l, r.marks), s: r.s + 0.1 }); }
    for (const f of this.families) { const r = test(f.toks); if (r) out.push({ kind: 'familia', id: f.name, name: f.name, count: f.count, parts: segments(f, r.marks), s: r.s }); }
    return out.sort((a, b) => b.s - a.s || b.count - a.count).slice(0, 4).map((g) => ({ kind: g.kind, id: g.id, name: g.name, count: g.count, parts: g.parts }));
  }
}

/** Medida com texto embaralhado na extração do PDF (letras soltas repetidas, números colados). */
function garbled(text: string) {
  return text.length > 48 || (text.match(/(?:^|[^A-Za-zÀ-ÿ])[A-Za-zÀ-ÿ](?=[^A-Za-zÀ-ÿ]|$)/g) || []).length >= 6 || /\d{14,}/.test(text);
}
/** Códigos que valem para a busca por código: "KF-010/012/017" vira kf010, kf012 e kf017. */
function expandCodes(text: string): string[] {
  const out = new Set<string>();
  const parts = text.split('/').map((s) => s.trim()).filter(Boolean);
  if (parts.length <= 1) { const whole = compact(text); if (whole.length >= 2) out.add(whole); }
  if (parts.length > 1) {
    const head = compact(parts[0]);
    const prefix = (head.match(/^[a-z]+/) || [''])[0];
    out.add(head);
    for (const p of parts.slice(1)) { const c = compact(p); if (!c) continue; out.add(/^\d/.test(c) && prefix ? prefix + c : c); }
  }
  return [...out].filter((c) => /\d/.test(c) || c.length >= 3);
}

/** Texto em pedaços, com destaque nas palavras encontradas. */
function segments(f: Pick<Field, 'src' | 'folded' | 'map' | 'toks'>, marks?: Set<number>): Segment[] {
  if (!marks || !marks.size) return [{ text: f.src, hl: false }];
  const out: Segment[] = [];
  let at = 0;
  [...marks].sort((a, b) => a - b).forEach((ti) => {
    const tk = f.toks[ti];
    if (!tk) return;
    const s = f.map[tk.s], e = f.map[tk.e - 1] + 1;
    if (s < at) return;
    if (s > at) out.push({ text: f.src.slice(at, s), hl: false });
    out.push({ text: f.src.slice(s, e), hl: true });
    at = e;
  });
  if (at < f.src.length) out.push({ text: f.src.slice(at), hl: false });
  // destaques vizinhos separados só por traço, espaço ou barra viram um só ("KF-010 DB")
  const merged: Segment[] = [];
  for (let i = 0; i < out.length; i++) {
    const cur = out[i], prev = merged[merged.length - 1], next = out[i + 1];
    if (!cur.hl && prev?.hl && next?.hl && /^[\s\-/.,×]{1,3}$/.test(cur.text)) { prev.text += cur.text + next.text; i++; continue; }
    if (cur.hl && prev?.hl) { prev.text += cur.text; continue; }
    merged.push({ ...cur });
  }
  return merged;
}
/** Trecho curto em volta da primeira palavra encontrada. */
function excerpt(f: Field, marks?: Set<number>, size = 92): Segment[] {
  const segs = segments(f, marks);
  if (f.src.length <= size) return segs;
  const first = marks && marks.size ? f.map[f.toks[Math.min(...marks)]?.s ?? 0] : 0;
  const start = Math.max(0, Math.min(first - 28, f.src.length - size));
  const from = start > 0 ? f.src.indexOf(' ', start) + 1 || start : 0;
  const to = Math.min(f.src.length, from + size);
  const cut = f.src.lastIndexOf(' ', to) > from + size * 0.6 && to < f.src.length ? f.src.lastIndexOf(' ', to) : to;
  const out: Segment[] = [];
  let pos = 0;
  for (const s of segs) {
    const a = pos, b = pos + s.text.length;
    pos = b;
    const x = Math.max(a, from), y = Math.min(b, cut);
    if (x < y) out.push({ text: s.text.slice(x - a, y - a), hl: s.hl });
  }
  if (from > 0) out.unshift({ text: '…', hl: false });
  if (cut < f.src.length) out.push({ text: '…', hl: false });
  return out;
}

// ---------------------------------------------------------------- uso
const engines = new WeakMap<Product[], { key: string; engine: Engine }>();
/** Motor de busca para o catálogo atual (refeito só quando produtos, linhas ou sinônimos mudam). */
export function searchEngine(products: Product[], cfg: SearchConfig = {}): Engine {
  const key = JSON.stringify([(cfg.lines || []).map((l) => [l.id, l.name, l.visible, l.productIds.length]), cfg.synonyms || []]);
  const cached = engines.get(products);
  if (cached && cached.key === key) return cached.engine;
  let index: Index | null = null;
  const get = () => (index ||= new Index(products, cfg));
  const engine: Engine = {
    search: (q) => (String(q || '').trim() ? get().run(q) : { query: q, hits: [], partial: false, groups: [] }),
    scores: (q) => {
      if (!String(q || '').trim()) return null;
      const r = get().run(q);
      return new Map(r.hits.map((h) => [h.product.id, h.score]));
    },
    warm: () => { get(); },
  };
  engines.set(products, { key, engine });
  return engine;
}
