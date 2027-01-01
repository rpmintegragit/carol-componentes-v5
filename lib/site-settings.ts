// Configurações do site que as gestoras mantêm pelo /admin (V4).
// Linhas do menu, catálogo PDF, marcas e catálogos, contato, horários e textos.
// O site começa com estes padrões e troca pelo que estiver salvo no servidor
// (ou, no GitHub Pages, no navegador: lib/static-backend.ts).
import { cleanDeep } from './brand';
import type { CatalogIndex } from './pdf-pages';
// Índice "produto → página" do PDF que acompanha o site (scripts/catalog-pages.mjs --gravar).
import bundledPdfIndex from '../data/catalog-pages.json';

export type SiteFile = { url: string; name?: string; size?: number; updatedAt?: number };
/**
 * Grupo (linha) da faixa azul do topo. Desde a 4.5.0 o grupo guarda as famílias que pertencem a ele
 * (todas as peças da família aparecem, inclusive as cadastradas depois) e as peças avulsas
 * (productIds: peça que entra sem a família inteira). Use resolveLines() para ter as peças do grupo.
 */
export type ProductLine = { id: string; name: string; visible: boolean; productIds: number[]; emptyMessage: string; families?: string[] };
/** Um quadro "Consultar tabelas" da seção Catálogo técnico: abre o PDF na página da família. */
export type TechnicalChapter = { name: string; text: string; page: number; /** falso = escondido no site sem apagar */ visible?: boolean };
/** Textos da seção Catálogo técnico da página inicial (aba "Catálogo técnico" do /admin, desde a 4.5.0). */
export type TechnicalTexts = { eyebrow: string; title: string; text: string; cta: string; note: string };
export type BrandEntry = { id: string; name: string; logo: string; pdf: SiteFile | null; visible: boolean };
export type HoursRow = { days: string; hours: string };
export type Milestone = { year: string; title: string; text: string };
/**
 * Uma das três peças que giram em volta do anel no topo da página inicial.
 * A imagem já vem preparada (recorte, fundo transparente, quadro quadrado): lib/hero-image.ts.
 */
export type HeroPiece = {
  image: string;
  /** produto aberto ao clicar na peça (sem produto: abre o catálogo) */
  productId: number | null;
  /** palavra em destaque, ex.: Flexionar */
  verb: string;
  /** frase curta da legenda */
  line: string;
  /** escala da peça no centro e em volta do anel (calculadas ao preparar a imagem) */
  main: number;
  sat: number;
  /** área clicável da peça dentro do quadro (inset CSS) */
  hit: string;
  /** ajuste fino de tamanho feito pela gestora: 0,8 a 1,2 */
  scale: number;
  origin: 'padrao' | 'envio' | 'catalogo';
  /** de onde veio a imagem, para mostrar no admin */
  note: string;
  /** lado maior da peça em pixels (0 = imagem original do site) */
  px: number;
};
export type SiteSettings = {
  version: 1;
  hero: { pieces: HeroPiece[] };
  lines: ProductLine[];
  catalog: {
    pdf: SiteFile; cover: string; caption: string; note: string; chapters: TechnicalChapter[];
    /** página de cada produto no PDF atual (refeito no admin quando o PDF muda): lib/pdf-pages.ts */
    index: CatalogIndex | null;
    /** PDFs anteriores do catálogo: produtos que apontam para eles continuam reconhecidos */
    history: string[];
  };
  technical: TechnicalTexts;
  brands: BrandEntry[];
  contact: {
    salesEmail: string; virtualEmail: string; phone: string; whatsapp: string;
    street: string; district: string; city: string; state: string; zip: string;
    hours: HoursRow[];
  };
  texts: { topbar: string; heroTitle: string; heroText: string; history: Milestone[] };
};

type CatalogLike = { id: number; slug?: string; categories: { name: string }[] }[];

const EMPTY_LINE_MESSAGE = 'Linha disponível sob consulta. Fale com a nossa equipe para conhecer as opções e medidas.';

// Divisão inicial das linhas (feita pela RPM Integra em 29/12/2026, ajustável no admin).
const LINE_RULES: { id: string; name: string; families: string[]; ids: number[] }[] = [
  { id: 'rolamentos-mancais-buchas', name: 'Rolamentos, Mancais e Buchas', families: ['Rolamentos de esferas', 'Mancais industriais', 'Buchas para rolamento'], ids: [200075] },
  { id: 'terminais-rotulas', name: 'Terminais de Rótulas e Rótulas', families: [], ids: [] },
  { id: 'aneis-pinos-elasticos', name: 'Anéis e Pinos Elásticos', families: ['Anéis de retenção'], ids: [200081, 200080] },
  { id: 'linha-ferramentarias', name: 'Linha para Ferramentarias', families: [], ids: [200082, 200083, 200084, 200079, 200085] },
  { id: 'chavetas', name: 'Chavetas', families: [], ids: [] },
  { id: 'grampos-fixacao-fechos', name: 'Grampos de Fixação e Fechos', families: ['Grampos verticais', 'Grampos horizontais', 'Grampos pneumáticos', 'Grampos tensores', 'Grampos torpedo', 'Grampos C e sargentos', 'Alicates de fixação', 'Morsas de aperto rápido', 'Posicionadores e indexadores', 'Ponteiras e mordentes', 'Mesas de solda e fusos', 'Manípulos, puxadores e fechos', 'Chaves de Fecho'], ids: [] },
  { id: 'amortecedores-impacto', name: 'Amortecedores de Impacto', families: ['Amortecedores de borracha', 'Amortecedores de mola', 'Bases antivibratórias', 'Batentes industriais', 'Coxins amortecedores', 'Calços, ventosas e arruelas', 'Pendurais e amortecedores HVAC'], ids: [] },
  { id: 'termoplasticos-termofixos', name: 'Termoplásticos e Termofixos', families: ['Volantes', 'Manípulos', 'Alavancas', 'Maçanetas', 'Knobs', 'Manivelas', 'Puxadores', 'Cabos', 'Botões', 'Chaves de Fecho', 'Dobradiças', 'Engrenagens', 'Esferas de Baquelite', 'Pés Niveladores', 'Visores de Óleo'], ids: [] },
];

// As três peças entregues em 29/12/2026 (fotos reais recortadas em public/images/hero).
// Ordem inicial da referência das gestoras: Flexionar no centro, Nivelar no alto, Amortecer embaixo.
const DEFAULT_HERO: (Omit<HeroPiece, 'productId'> & { slug: string })[] = [
  { slug: 'vibra-stop-flex-com-2-chapas', verb: 'Flexionar', line: 'Molas e suportes para absorção de vibrações', image: '/images/hero/flex-com-2-chapas.webp', main: 1, sat: 0.31, hit: '24% 22%', scale: 1, origin: 'padrao', note: '', px: 0 },
  { slug: 'merkbak-pna-pe-nivelador-articulado', verb: 'Nivelar', line: 'Base articulada firme em qualquer piso', image: '/images/hero/pna-pe-nivelador.webp', main: 0.66, sat: 0.25, hit: '8% 30%', scale: 1, origin: 'padrao', note: '', px: 0 },
  { slug: 'vibra-stop-tradicional-com-chapa', verb: 'Amortecer', line: 'Absorve vibração e impacto da operação', image: '/images/hero/tradicional-com-chapa.webp', main: 0.9, sat: 0.34, hit: '24% 15% 18% 25%', scale: 1, origin: 'padrao', note: '', px: 0 },
];
export const HERO_SCALE = { min: 0.8, max: 1.2 };
/** As três peças originais do site, ligadas aos produtos do catálogo atual. */
export function defaultHeroPieces(products: CatalogLike): HeroPiece[] {
  return DEFAULT_HERO.map(({ slug: s, ...piece }) => ({ ...piece, productId: products.find((p) => p.slug === s)?.id ?? null }));
}

export const DEFAULT_TECHNICAL: TechnicalTexts = {
  eyebrow: 'Para quem projeta, compra e mantém',
  title: 'Detalhes que ajudam\na decidir.',
  text: 'Consulte desenhos, códigos e tabelas dimensionais. Navegue por família ou leve o catálogo completo com você.',
  cta: 'Consultar tabelas',
  note: 'Precisa de CAD ou ficha atualizada? Solicite o arquivo específico à equipe.',
};
// Quadros originais da seção. "Químicos industriais" saiu na 4.5.0 a pedido das gestoras (31/12/2026).
// Páginas da edição 01/2027 do catálogo (50 páginas, 4.7.0): cada quadro abre no início da família.
export const DEFAULT_CHAPTERS: TechnicalChapter[] = [
  { name: 'Rolamentos e mancais', page: 3, text: 'Esferas, eixos, buchas e conjuntos de apoio.', visible: true },
  { name: 'Fixação e retenção', page: 13, text: 'Anéis elásticos, arruelas e pinos.', visible: true },
  { name: 'Ferramentaria', page: 20, text: 'Pinos, punções, molas e chavetas.', visible: true },
  { name: 'Grampos e fechos', page: 31, text: 'Fixação vertical, horizontal e pneumática.', visible: true },
  { name: 'Elementos de máquinas', page: 41, text: 'Manípulos, alavancas, cabos e volantes.', visible: true },
];
/** Quadro tirado do site na 4.5.0: some também de configurações salvas antes dessa versão. */
const REMOVED_CHAPTERS = ['quimicos-industriais'];

export const DEFAULT_HISTORY: Milestone[] = [
  { year: '1984', title: 'O início de uma história', text: 'Em 1984, nascia em Joinville, um dos maiores polos industriais de Santa Catarina, a Carol Rolamentos. Com foco no fornecimento de rolamentos para a indústria, iniciou sua trajetória no mercado local, expandindo gradualmente sua atuação regional e estadual. O primeiro capítulo de uma história marcada pela evolução e pelo compromisso com a indústria.' },
  { year: '1994', title: 'Fortalecimento e expansão', text: 'Sob nova direção, a Carol Rolamentos iniciou uma fase de crescimento e consolidação no mercado industrial. Ampliou seu portfólio com linhas de fixação e componentes para máquinas, estabeleceu parcerias com marcas tradicionais e fortaleceu sua presença em feiras industriais. Sua atuação ultrapassou gradualmente as fronteiras de Santa Catarina, conquistando novos mercados e ampliando seu reconhecimento como distribuidora.' },
  { year: '2007', title: 'Estrutura para crescer', text: 'Com a conquista da sede própria, a Carol Rolamentos iniciou uma nova etapa de expansão e fortalecimento de sua estrutura. A ampliação da capacidade de armazenagem e o investimento em importações possibilitaram estoques mais robustos, maior poder de negociação e competitividade. Um passo decisivo para consolidar sua atuação como distribuidora de componentes industriais.' },
  { year: '2026', title: 'Evolução sem perder a essência', text: 'Com mais de 40 anos de história e uma gestão que reúne 30 anos de experiência na empresa, a Carol inicia um novo capítulo de transformação e renovação. A Carol Rolamentos evolui para Carol Componentes Industriais, uma identidade que reflete a diversidade de seu portfólio, com mais de 16 mil itens. Evoluímos sem perder a essência, com o propósito de atender cada vez melhor nossos clientes, acompanhar as necessidades da indústria brasileira e fortalecer parcerias. Preservamos nossa história enquanto construímos um novo capítulo, marcado pela inovação e pelo compromisso com o futuro.' },
];

export function defaultSettings(products: CatalogLike): SiteSettings {
  const lines: ProductLine[] = LINE_RULES.map((rule) => {
    // famílias do grupo (peças atuais e futuras) + peças avulsas que não vêm pela família
    const fam = new Set(rule.families.map(familyKey));
    const ids = rule.ids.filter((id) => products.some((p) => p.id === id && !p.categories.some((c) => fam.has(familyKey(c.name)))));
    return { id: rule.id, name: rule.name, visible: true, families: [...rule.families], productIds: ids, emptyMessage: EMPTY_LINE_MESSAGE };
  });
  return {
    version: 1,
    hero: { pieces: defaultHeroPieces(products) },
    lines,
    catalog: {
      pdf: { url: '/downloads/catalogo-carol-componentes.pdf', name: 'catalogo-carol-componentes.pdf', size: 10843960 },
      cover: '/images/catalog/capa-catalogo-2027.webp',
      caption: 'PDF · 50 páginas · Tabelas técnicas por família',
      note: 'Tabelas originais, com identidade Carol Componentes.',
      chapters: DEFAULT_CHAPTERS.map((c) => ({ ...c })),
      index: { ...(bundledPdfIndex as CatalogIndex), fixed: [] },
      history: [],
    },
    brands: [
      { id: 'hch', name: 'HCH', logo: '/images/brands/hch.jpg', pdf: null, visible: true },
      { id: 'vibra-stop', name: 'Vibra-Stop', logo: '/images/brands/vibra-stop.jpg', pdf: null, visible: true },
      { id: 'kifix', name: 'Kifix', logo: '/images/brands/kifix.jpg', pdf: { url: '/downloads/suppliers/kifix/2026/catalogo-kifix-2026-distribuidor-carol.pdf', name: 'Catálogo Kifix 2026.pdf', size: 7193339 }, visible: true },
      { id: 'merkbak', name: 'Merkbak', logo: '/images/brands/merkbak.jpg', pdf: null, visible: true },
    ],
    contact: {
      salesEmail: 'vendas@carolcomponentes.com.br',
      virtualEmail: 'lojavirtual@carolcomponentes.com.br',
      phone: '(47) 3435-0101',
      whatsapp: '(47) 99618-0088',
      street: 'Rua Carlos Willy Boehm, 537',
      district: 'Santo Antônio',
      city: 'Joinville',
      state: 'SC',
      zip: '89218-301',
      hours: [
        { days: 'Segunda a quinta', hours: '08h–12h · 13h–17h30' },
        { days: 'Sexta-feira', hours: '08h–12h · 13h–17h' },
      ],
    },
    technical: { ...DEFAULT_TECHNICAL },
    texts: {
      topbar: 'De Joinville para todo o Brasil',
      heroTitle: 'Conectando\n*peças*,\nsoluções\ne indústrias.',
      heroText: 'Da manutenção ao próximo projeto, componentes que acompanham a evolução da indústria.',
      history: DEFAULT_HISTORY.map((m) => ({ ...m })),
    },
  };
}

// ---------- validação e normalização (servidor, navegador e admin) ----------
const str = (v: unknown, max = 300) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max).trim();
const longStr = (v: unknown, max = 4000) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max);
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
// Endereços aceitos: arquivos do próprio site, https e arquivos enviados no modo demonstração.
export function safeAsset(v: unknown, allowBlob = false): string {
  const url = String(v ?? '').trim().slice(0, 2000);
  // blob: só na exibição do modo demonstração (arquivo guardado neste navegador); nunca é gravado.
  if (allowBlob && /^blob:https?:\/\/[^\s"'<>]+$/i.test(url)) return url;
  if (/^https:\/\/[^\s"'<>]+$/i.test(url)) return url;
  if (/^demo-file:[a-f0-9-]{36}$/.test(url)) return url;
  if (/^\/(?!\/)[A-Za-z0-9_.~%\/-]+(?:#page=\d+)?$/.test(url) && !url.includes('..')) return url;
  return '';
}
const fileOf = (v: unknown, allowBlob: boolean): SiteFile | null => {
  if (!v || typeof v !== 'object') return null;
  const f = v as SiteFile; const url = safeAsset(f.url, allowBlob);
  if (!url) return null;
  return { url, name: str(f.name, 160) || undefined, size: Number.isFinite(Number(f.size)) && Number(f.size) > 0 ? Math.round(Number(f.size)) : undefined, updatedAt: Number.isFinite(Number(f.updatedAt)) && Number(f.updatedAt) > 0 ? Math.round(Number(f.updatedAt)) : undefined };
};

/** Confere e limpa as configurações recebidas. Lança erro com mensagem em português. */
export function sanitizeSettings(input: unknown, fallback: SiteSettings, opts: { allowBlob?: boolean } = {}): SiteSettings {
  if (!input || typeof input !== 'object') throw Error('Configurações inválidas.');
  const asset = (v: unknown) => safeAsset(v, !!opts.allowBlob);
  const file = (v: unknown) => fileOf(v, !!opts.allowBlob);
  const raw = input as Partial<SiteSettings>;
  const ids = new Set<string>();
  const lines = (Array.isArray(raw.lines) ? raw.lines : fallback.lines).slice(0, 24).map((l, i) => {
    const name = str(l?.name, 80);
    if (!name) throw Error(`Dê um nome para a linha ${i + 1} do menu.`);
    let id = slug(str(l?.id, 60)) || slug(name) || 'linha-' + (i + 1);
    while (ids.has(id)) id += '-' + (i + 1);
    ids.add(id);
    const productIds = [...new Set((Array.isArray(l?.productIds) ? l.productIds : []).map(Number).filter((n) => Number.isSafeInteger(n) && n > 0))].slice(0, 5000);
    const seenFam = new Set<string>();
    const families = (Array.isArray(l?.families) ? l.families : []).map((f) => str(f, 80)).filter((f) => { const k = familyKey(f); if (!f || seenFam.has(k)) return false; seenFam.add(k); return true; }).slice(0, 80);
    const line: ProductLine = { id, name, visible: l?.visible !== false, productIds, emptyMessage: str(l?.emptyMessage, 300) || EMPTY_LINE_MESSAGE };
    // configurações antigas (antes da 4.5.0) não têm a lista de famílias: o grupo continua só com as peças
    if (Array.isArray(l?.families)) line.families = families;
    return line;
  });
  const c = (raw.catalog || fallback.catalog) as SiteSettings['catalog'];
  const pdf = file(c?.pdf) || fallback.catalog.pdf;
  // Sem o bloco "technical", as configurações foram salvas antes da 4.5.0: o quadro retirado sai também delas.
  const legacy = !(raw as { technical?: unknown }).technical;
  const chapters = (Array.isArray(c?.chapters) ? c.chapters : fallback.catalog.chapters).slice(0, 12).map((ch) => ({
    name: str(ch?.name, 80), text: str(ch?.text, 200), page: Math.min(2000, Math.max(1, Math.round(Number(ch?.page) || 1))),
    visible: ch?.visible !== false,
  })).filter((ch) => ch.name && !(legacy && REMOVED_CHAPTERS.includes(slug(ch.name))));
  const tr = ((raw as { technical?: Partial<TechnicalTexts> }).technical || fallback.technical || DEFAULT_TECHNICAL) as Partial<TechnicalTexts>;
  const technical: TechnicalTexts = {
    eyebrow: str(tr.eyebrow, 60),
    title: longStr(tr.title, 90).split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 3).join('\n') || DEFAULT_TECHNICAL.title,
    text: str(tr.text, 240),
    cta: str(tr.cta, 28) || DEFAULT_TECHNICAL.cta,
    note: str(tr.note, 180),
  };
  // Índice de páginas: só números inteiros, páginas dentro do PDF; configurações antigas sem índice
  // ficam com o índice do PDF que acompanha o site quando o PDF continua o mesmo.
  const pageMap = (v: unknown, total: number) => {
    const out: Record<string, number> = {};
    if (!v || typeof v !== 'object') return out;
    for (const [k, n] of Object.entries(v as Record<string, unknown>).slice(0, 6000)) {
      const page = Math.round(Number(n));
      if (/^\d{1,9}$/.test(k) && Number.isSafeInteger(page) && page >= 0 && page <= total) out[k] = page;
    }
    return out;
  };
  const rawIndex = (c && 'index' in c ? c.index : fallback.catalog.index) as CatalogIndex | null | undefined;
  let index: CatalogIndex | null = null;
  if (rawIndex && typeof rawIndex === 'object') {
    const url = asset(rawIndex.url);
    const total = Math.round(Number(rawIndex.total));
    if (url && Number.isSafeInteger(total) && total >= 1 && total <= 5000) {
      index = {
        url, total,
        at: Number.isFinite(Number(rawIndex.at)) && Number(rawIndex.at) > 0 ? Math.round(Number(rawIndex.at)) : 0,
        pages: pageMap(rawIndex.pages, total),
        fixed: (Array.isArray(rawIndex.fixed) ? rawIndex.fixed : []).map(Number).filter((n) => Number.isSafeInteger(n) && n > 0).slice(0, 6000),
        also: pageMap(rawIndex.also, total),
      };
    }
  }
  const pdfHistory = [...new Set((Array.isArray(c?.history) ? c.history : []).map((u) => asset(u)).filter((u) => u && u !== pdf.url))].slice(0, 20);
  const brandIds = new Set<string>();
  const brands = (Array.isArray(raw.brands) ? raw.brands : fallback.brands).slice(0, 60).map((b, i) => {
    const name = str(b?.name, 60);
    if (!name) throw Error(`Informe o nome da marca ${i + 1}.`);
    let id = slug(str(b?.id, 60)) || slug(name) || 'marca-' + (i + 1);
    while (brandIds.has(id)) id += '-' + (i + 1);
    brandIds.add(id);
    return { id, name, logo: asset(b?.logo), pdf: file(b?.pdf), visible: b?.visible !== false };
  });
  const k = (raw.contact || fallback.contact) as SiteSettings['contact'];
  const fc = fallback.contact;
  const hours = (Array.isArray(k?.hours) ? k.hours : fc.hours).slice(0, 10).map((h) => ({ days: str(h?.days, 60), hours: str(h?.hours, 80) })).filter((h) => h.days || h.hours);
  const email = (v: unknown, d: string) => { const e = str(v, 120); if (!e) return ''; if (!/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(e)) throw Error(`O e-mail ${e} não parece válido.`); return e; };
  const phone = (v: unknown, label: string) => { const p = str(v, 40); if (p && (p.replace(/\D/g, '').length < 10 || p.replace(/\D/g, '').length > 13)) throw Error(`Confira o ${label}: use DDD e número, por exemplo (47) 3435-0101.`); return p; };
  const contact = {
    salesEmail: email(k?.salesEmail, fc.salesEmail), virtualEmail: email(k?.virtualEmail, fc.virtualEmail),
    phone: phone(k?.phone, 'telefone'), whatsapp: phone(k?.whatsapp, 'WhatsApp'),
    street: str(k?.street, 120), district: str(k?.district, 80), city: str(k?.city, 80), state: str(k?.state, 2).toUpperCase(), zip: str(k?.zip, 12),
    hours,
  };
  if (!contact.whatsapp) throw Error('O WhatsApp é obrigatório: é por ele que chegam as cotações do site.');
  const t = (raw.texts || fallback.texts) as SiteSettings['texts'];
  const history = (Array.isArray(t?.history) ? t.history : fallback.texts.history).slice(0, 8).map((m) => ({ year: str(m?.year, 12), title: str(m?.title, 90), text: longStr(m?.text, 1400).trim() })).filter((m) => m.year || m.title || m.text);
  const texts = {
    topbar: str(t?.topbar, 90),
    heroTitle: longStr(t?.heroTitle, 140).split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 5).join('\n') || fallback.texts.heroTitle,
    heroText: str(t?.heroText, 260),
    history,
  };
  const heroRaw = (raw as { hero?: { pieces?: unknown } }).hero;
  const heroList = Array.isArray(heroRaw?.pieces) ? (heroRaw.pieces as Partial<HeroPiece>[]) : fallback.hero.pieces;
  const num = (v: unknown, min: number, max: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
  const pieces: HeroPiece[] = [0, 1, 2].map((i) => {
    const d = fallback.hero.pieces[i];
    const h = heroList[i] || d;
    const image = asset(h?.image);
    if (!image) return { ...d };
    const id = Number(h?.productId);
    const hit = String(h?.hit ?? '').trim();
    const origin = h?.origin === 'envio' || h?.origin === 'catalogo' ? h.origin : 'padrao';
    return {
      image,
      productId: Number.isSafeInteger(id) && id > 0 ? id : null,
      verb: str(h?.verb, 24) || d.verb,
      line: str(h?.line, 90),
      main: num(h?.main, 0.2, 2, d.main),
      sat: num(h?.sat, 0.08, 0.8, d.sat),
      hit: /^(?:\d{1,2}(?:\.\d+)?%\s*){1,4}$/.test(hit) ? hit : d.hit,
      scale: num(h?.scale, HERO_SCALE.min, HERO_SCALE.max, 1),
      origin,
      note: str(h?.note, 160),
      px: Math.round(num(h?.px, 0, 100000, 0)),
    };
  });
  // Marca única: nenhum texto, nome de arquivo ou link salvo pelo admin cita o nome antigo (lib/brand.ts).
  return cleanDeep({
    version: 1 as const,
    hero: { pieces },
    lines,
    catalog: { pdf, cover: asset(c?.cover) || fallback.catalog.cover, caption: str(c?.caption, 120), note: str(c?.note, 200), chapters, index, history: pdfHistory },
    technical,
    brands,
    contact,
    texts,
  });
}

/** Completa configurações antigas ou parciais com os padrões, sem lançar erro. */
export function normalizeSettings(input: unknown, fallback: SiteSettings): SiteSettings {
  try { return sanitizeSettings(input, fallback, { allowBlob: true }); } catch { return fallback; }
}

// ---------- ajudantes de exibição ----------
export const digits = (s: string) => String(s || '').replace(/\D/g, '');
/** tel:+55DDDNUMERO */
export const telHref = (phone: string) => { const d = digits(phone); return d ? 'tel:+' + (d.length <= 11 ? '55' + d : d) : ''; };
/** número internacional para wa.me / api.whatsapp.com */
export const waNumber = (phone: string) => { const d = digits(phone); return d.length <= 11 ? '55' + d : d; };
export const addressQuery = (c: SiteSettings['contact']) => encodeURIComponent([c.street, c.district, c.city, c.state].filter(Boolean).join(' '));
/** Frase do hero: cada linha do texto vira uma linha; o trecho entre *asteriscos* fica em laranja. */
export type TitlePart = { text: string; hl: boolean };
export function titleLines(title: string): TitlePart[][] {
  return String(title || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(/(\*[^*]+\*)/).filter(Boolean).map((part) => (/^\*[^*]+\*$/.test(part) ? { text: part.slice(1, -1), hl: true } : { text: part.replace(/\*/g, ''), hl: false })));
}
export const plainTitle = (title: string) => titleLines(title).map((line) => line.map((p) => p.text).join('')).join(' ');
export const formatBytes = (n?: number) => !n ? '' : n >= 1048576 ? (n / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';

/** Chave de família: sem acento, sem maiúscula e sem espaço sobrando ("Anéis  de Retenção" = "aneis de retencao"). */
export const familyKey = (name: string) => String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
type LineProduct = { id: number; categories: { name: string }[] };
/** Peças de um grupo: todas as peças das famílias vinculadas (em qualquer categoria) mais as avulsas. */
export function lineMembers(line: ProductLine, products: LineProduct[]): number[] {
  const fam = new Set((line.families || []).map(familyKey));
  const ids = new Set(line.productIds);
  return products.filter((p) => ids.has(p.id) || (fam.size > 0 && p.categories.some((c) => fam.has(familyKey(c.name))))).map((p) => p.id);
}
/** Grupos com productIds = peças do grupo (famílias + avulsas). É o que o site e as contas usam. */
export function resolveLines(lines: ProductLine[], products: LineProduct[]): ProductLine[] {
  return lines.map((l) => (l.families?.length ? { ...l, productIds: lineMembers(l, products) } : l));
}

export type LineFamily = { name: string; productIds: number[] };
/**
 * Famílias que aparecem dentro de um grupo, com as peças do grupo: primeiro as famílias vinculadas,
 * na ordem escolhida no admin; depois as famílias das peças avulsas, em ordem alfabética.
 */
export function lineFamilies(line: ProductLine, products: { id: number; name: string; categories: { name: string }[] }[]): LineFamily[] {
  const ids = new Set(lineMembers(line, products));
  const map = new Map<string, number[]>();
  for (const p of products) {
    if (!ids.has(p.id)) continue;
    const family = p.categories[0]?.name || 'Outros';
    map.set(family, [...(map.get(family) || []), p.id]);
  }
  const order = (line.families || []).map(familyKey);
  const pos = (name: string) => { const i = order.indexOf(familyKey(name)); return i < 0 ? Infinity : i; };
  return [...map.entries()].map(([name, productIds]) => ({ name, productIds })).sort((a, b) => pos(a.name) - pos(b.name) || a.name.localeCompare(b.name, 'pt-BR'));
}
