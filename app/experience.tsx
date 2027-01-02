"use client";
import { Fragment, useDeferredValue, useMemo, useState, useEffect, useRef, lazy, Suspense } from "react";
import { HeroV4 } from "./hero";
import {
  MotionStory,
  NationalPresence,
} from "./movement";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Search,
  Menu,
  X,
  Plus,
  Minus,
  Check,
  SlidersHorizontal,
  LayoutGrid,
  List,
  Download,
  MapPin,
  Phone,
  FileText,
  Package,
  Layers,
  Truck,
  MessageCircle,
  Bookmark,
  Columns3,
  ChevronRight,
  ChevronLeft,
  ExternalLink,
  Clock,
  ShieldCheck,
  ZoomIn,
  CheckCircle2,
  LoaderCircle,
  Building2,
  Wrench,
  Mail,
  Gauge,
  Tags,
} from "lucide-react";
import {
  products as initialProducts,
  categories as initialCategories,
  shortName,
  code,
  normalize,
  hasMeasures,
  type Product,
} from "@/lib/catalog";
import { BrandPartners, ContactDetails } from "./showcase";
import { Pic } from "./pic";
import { FamiliesIndex } from "./families-index";
import { LinesBar } from "./lines-bar";
import { Marked, useSearchMarks } from "./search-box";
import type { Group } from "@/lib/search";
import { useSiteSettings } from "@/lib/use-site";
import { cleanList } from "@/lib/brand";
import { resolveLines, telHref, waNumber } from "@/lib/site-settings";
import { WhatsAppIcon } from "./whatsapp-icon";
import {
  validCnpj,
  normalizedPhone,
  maskCnpj,
  maskPhone,
} from "@/lib/validation";
import { apiFetch, DEMO_MODE } from "@/lib/api-client";
import { friendlyError, installPortugueseValidation } from "@/lib/friendly-error";
import { CompanyLookup } from "./company-lookup";
import { ProductMeasures } from "./product-measures";
import { buildSelection } from "@/lib/selection";
import { catalogPage, citesCatalog, isCatalogUrl, pageInUrl, pageLabel } from "@/lib/pdf-pages";
import type { CatalogViewerProps } from "./catalog-viewer";
// Visualizador do PDF (pdf.js): só baixa quando alguém abre o catálogo.
const CatalogViewer = lazy(() => import("./catalog-viewer"));
type ViewerState = Omit<CatalogViewerProps, "onClose" | "onProduct" | "products">;
import LoadFinder, { LoadHelper, type LoadState } from "./load-finder";
import { loadFamilies } from "@/lib/load-select";
import { readReplenish, replenishText, type Replenish } from "@/lib/replenish";
// Etiqueta de reposição (QR Code e impressão): só baixa quando alguém abre.
const LabelMaker = lazy(() => import("./labels"));
type Quote = { key: string; id: number; variant: string; qty: number };
const currency = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function Brand({ light = false }: { light?: boolean }) {
  return (
    <a
      href="/"
      className="brand official-brand"
      aria-label="Carol Componentes Industriais, início"
    >
      <img
        src={light ? "/images/brand/carol-symbol-light.png" : "/images/brand/carol-symbol.png"}
        alt=""
        width="52"
        height="60"
      />
      <span>
        <strong>
          Carol<span>Componentes Industriais</span>
        </strong>
      </span>
    </a>
  );
}
function Freight() {
  const [cep, setCep] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [result, setResult] = useState<{
      name: string;
      price: number;
      days: string;
    } | null>(null);
  async function calculate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setResult(null);
    if (cep.replace(/\D/g, "").length !== 8) {
      setError("Informe um CEP com 8 dígitos.");
      return;
    }
    setBusy(true);
    try {
      const r = await fetch(`/api/frete?cep=${cep.replace(/\D/g, "")}`);
      const d = (await r.json().catch(() => ({ error: "Não foi possível simular o frete agora. Tente novamente em instantes." }))) as {
        error?: string;
        name: string;
        price: number;
        days: string;
      };
      if (!r.ok) throw Error(d.error);
      setResult(d);
    } catch (e) {
      setError(friendlyError(e, "Não foi possível simular. Tente novamente."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="freight">
      <div className="freight-heading">
        <Truck size={20} />
        <strong>Simule a entrega</strong>
        <span className="pill">Estimativa</span>
      </div>
      <form onSubmit={calculate}>
        <input
          aria-label="CEP para simulação de frete"
          inputMode="numeric"
          placeholder="Seu CEP"
          maxLength={9}
          value={cep}
          onChange={(e) => setCep(e.target.value.replace(/[^\d-]/g, ""))}
        />
        <button className="button secondary" disabled={busy}>
          {busy ? <LoaderCircle className="spin" size={17} /> : "Calcular"}
        </button>
      </form>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {result && (
        <div className="freight-result" aria-live="polite">
          <small>Destino: {result.name}</small>
          <table>
            <thead>
              <tr>
                <th>Modalidade</th>
                <th>Valor</th>
                <th>Transporte</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Econômico</td>
                <td>{currency(result.price)}</td>
                <td>{result.days}</td>
              </tr>
              <tr>
                <td>Retirada em Joinville</td>
                <td>Grátis</td>
                <td>Após confirmação</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <p className="micro">
        Estimativa de referência. Confirme valor e prazo com a equipe. O preparo
        da peça é contado separadamente.
      </p>
    </div>
  );
}
export default function Experience({
  initialProduct,
}: {
  initialProduct?: string;
}) {
  const [products, setProducts] = useState(initialProducts);
  const site = useSiteSettings();
  const [catalogTick, setCatalogTick] = useState(0);
  useEffect(() => {
    // Modo demonstração: o admin aberto em outra aba avisa quando salva o catálogo.
    if (!DEMO_MODE || typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("carol-demo:" + (import.meta.env.BASE_URL || "/"));
    channel.onmessage = (e) => { if (e.data === "catalog") setCatalogTick((n) => n + 1); };
    return () => channel.close();
  }, []);
  useEffect(() => {
    installPortugueseValidation();
    apiFetch("/api/catalog")
      .then((r) =>
        r.ok ? (r.json() as Promise<{ products: Product[]; source?: string }>) : null,
      )
      .then((d) => {
        // No site de demonstração (Pages) o catálogo editado no /admin deste
        // navegador vale mesmo com menos produtos que o catálogo original.
        if (Array.isArray(d?.products) && d.products.length && (d.products.length >= initialProducts.length || d.source === "demo")) {
          // Marca única: dados editados no admin nunca mostram o nome antigo (lib/brand.ts).
          d.products = cleanList(d.products);
          setProducts(d.products);
          setQuotes((q) =>
            q.filter((i) =>
              d.products.some(
                (p) =>
                  p.id === i.id &&
                  (!p.variations.length ||
                    !i.variant ||
                    p.variations.some((v) => v.label === i.variant)),
              ),
            ),
          );
          setCompare((ids) =>
            ids.filter((id) => d.products.some((p) => p.id === id)),
          );
          setSaved((ids) =>
            ids.filter((id) => d.products.some((p) => p.id === id)),
          );
        }
      })
      .catch(() => {});
  }, [catalogTick]);
  const [productSlug, setProductSlug] = useState(initialProduct || ""),
    [productOpen, setProductOpen] = useState(false),
    [activeSection, setActiveSection] = useState(""),
    [scrolled, setScrolled] = useState(false),
    [pastHero, setPastHero] = useState(false);
  const detail = products.find((p) => p.slug === productSlug);
  const productPanel = useRef<HTMLDivElement>(null),
    productTrigger = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState(""),
    [cat, setCat] = useState("Todas"),
    [line, setLine] = useState(""),
    [linesHidden, setLinesHidden] = useState(false),
    [supplier, setSupplier] = useState("Todos"),
    [view, setView] = useState("grid"),
    [page, setPage] = useState(1),
    [sort, setSort] = useState("name"),
    [onlySaved, setOnlySaved] = useState(false),
    [saved, setSaved] = useState<number[]>([]),
    [compare, setCompare] = useState<number[]>([]),
    [compareOpen, setCompareOpen] = useState(false),
    [quotes, setQuotes] = useState<Quote[]>([]),
    [quoteOpen, setQuoteOpen] = useState(false),
    [contact, setContact] = useState(false),
    [source, setSource] = useState("Contato geral"),
    [menu, setMenu] = useState(false),
    [tab, setTab] = useState("Descrição"),
    [variant, setVariant] = useState(""),
    [qty, setQty] = useState(1),
    [zoom, setZoom] = useState(false),
    [toast, setToast] = useState(""),
    [privacy, setPrivacy] = useState(false),
    [viewer, setViewer] = useState<ViewerState | null>(null),
    [loadFinder, setLoadFinder] = useState<Partial<LoadState> | null>(null),
    [labelItems, setLabelItems] = useState<{ p: Product; variant: string; qty: number }[] | null>(null),
    [replenish, setReplenish] = useState<Replenish | null>(null),
    [hydrated, setHydrated] = useState(false);
  // grupos do menu com as peças já resolvidas: famílias vinculadas (atuais e futuras) + peças avulsas
  const menuLines = useMemo(() => resolveLines(site.lines, products), [site.lines, products]);
  const activeLine = menuLines.find((l) => l.id === line && l.visible) || null;
  // Quadros "Consultar tabelas" visíveis (aba Catálogo técnico do /admin).
  const technicalBoxes = site.catalog.chapters.filter((c) => c.visible !== false);
  const lineIds = activeLine ? new Set(activeLine.productIds) : null;
  const inScope = (p: Product) =>
    (!lineIds || lineIds.has(p.id)) &&
    (supplier === "Todos" || (p.supplier || p.brand) === supplier);
  const scoped = products.filter(inScope);
  const categories = Array.from(
    new Map(scoped.flatMap((p) => p.categories).map((c) => [c.name, c])).values(),
  )
    .map((c) => ({
      ...c,
      count: scoped.filter((p) => p.categories.some((x) => x.name === c.name)).length,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const selection = buildSelection(products, quotes, saved);
  // Famílias com dados de carga (calculadora "Qual peça aguenta?").
  const clampFamilyNames = new Set(loadFamilies(products, "fixacao").map((f) => f.name));
  const loadFamilyNames = new Set([
    ...loadFamilies(products, "apoio").map((f) => f.name),
    ...loadFamilies(products, "suspenso").map((f) => f.name),
    ...clampFamilyNames,
  ]);
  const [cnpj, setCnpj] = useState(""),
    [phone, setPhone] = useState(""),
    [name, setName] = useState(""),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [success, setSuccess] = useState<{
      whatsappUrl: string;
      simulated: boolean;
      id: string;
    } | null>(null);
  const requestId = useRef("");
  const [cnpjTouched, setCnpjTouched] = useState(false),
    [phoneTouched, setPhoneTouched] = useState(false);
  const cnpjCheck =
      cnpjTouched || cnpj.replace(/[^A-Z0-9]/gi, "").length === 14,
    phoneCheck =
      phoneTouched ||
      phone.replace(/\D/g, "").length ===
        (phone.replace(/\D/g, "")[2] === "9" ? 11 : 10);
  const cnpjError = cnpjCheck && !validCnpj(cnpj),
    phoneError = phoneCheck && !normalizedPhone(phone);
  function masked(
    e: React.ChangeEvent<HTMLInputElement>,
    mask: (s: string) => string,
    set: (s: string) => void,
  ) {
    const input = e.currentTarget,
      raw = input.value,
      position = input.selectionStart ?? raw.length;
    const count = raw.slice(0, position).replace(/[^A-Z0-9]/gi, "").length;
    const next = mask(raw);
    set(next);
    requestAnimationFrame(() => {
      if (document.activeElement !== input) return;
      let seen = 0,
        caret = 0;
      while (caret < next.length && seen < count) {
        if (/[A-Z0-9]/i.test(next[caret])) seen++;
        caret++;
      }
      input.setSelectionRange(caret, caret);
    });
  }
  useEffect(() => {
    try {
      const favorites = JSON.parse(
        localStorage.getItem("carol-favorites") || "[]",
      );
      const draft = JSON.parse(
        localStorage.getItem("carol-quote-draft") || "[]",
      );
      if (Array.isArray(favorites))
        setSaved(favorites.filter((id) => products.some((p) => p.id === id)));
      if (Array.isArray(draft))
        setQuotes(
          draft
            .filter(
              (q) =>
                products.some(
                  (p) =>
                    p.id === q.id &&
                    (!p.variations.length ||
                      !q.variant ||
                      p.variations.some((v) => v.label === q.variant)),
                ) &&
                typeof q.key === "string" &&
                Number.isFinite(q.qty) &&
                q.qty >= 1 &&
                q.qty <= 9999,
            )
            .slice(0, 100),
        );
    } catch {}
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (hydrated) {
      localStorage.setItem("carol-favorites", JSON.stringify(saved));
      localStorage.setItem("carol-quote-draft", JSON.stringify(quotes));
    }
  }, [saved, quotes, hydrated]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 2800);
      return () => clearTimeout(t);
    }
  }, [toast]);
  const [selectedPhoto, setSelectedPhoto] = useState("");
  const chosen = detail?.variations.find((v) => v.label === variant);
  const currentImage = selectedPhoto || chosen?.image || detail?.image;
  // Busca (lib/search.ts) sobre o catálogo que está no ar, inclusive o editado no /admin.
  // useDeferredValue: a lista acompanha a digitação sem travar o campo.
  const deferredQuery = useDeferredValue(query);
  const search = useSearchMarks(products, menuLines, deferredQuery);
  const queryScores = search?.scores ?? null;
  const found = products
    .filter(
      (p) =>
        (cat === "Todas" || p.categories.some((c) => c.name === cat)) &&
        inScope(p) &&
        (!onlySaved || saved.includes(p.id)) &&
        (!queryScores || queryScores.has(p.id)),
    )
    .sort((a, b) =>
      sort === "variants"
        ? b.variations.length - a.variations.length
        : (queryScores
            ? queryScores.get(b.id)! - queryScores.get(a.id)!
            : 0) ||
          (!query &&
          cat === "Todas" &&
          !line &&
          !onlySaved &&
          products.filter((p) => p.homepage).length === 12
            ? Number(!!b.homepage) - Number(!!a.homepage)
            : 0) || a.name.localeCompare(b.name, "pt-BR"),
    );
  const pages = Math.ceil(found.length / 12);
  function favorite(id: number) {
    setSaved((v) => (v.includes(id) ? v.filter((i) => i !== id) : [...v, id]));
    setToast(
      saved.includes(id)
        ? "Produto removido dos salvos."
        : "Produto salvo e incluído na sua seleção.",
    );
  }
  function comparison(id: number) {
    setCompare((v) => {
      if (v.includes(id)) return v.filter((i) => i !== id);
      if (v.length >= 3) {
        setToast("Compare até 3 componentes por vez.");
        return v;
      }
      return [...v, id];
    });
  }
  function add(p: Product, v = "", count = 1) {
    if (p.variations.length && !v) {
      setToast("Selecione uma medida.");
      return;
    }
    const key = `${p.id}:${v}`;
    setQuotes((prev) =>
      prev.some((i) => i.key === key)
        ? prev.map((i) =>
            i.key === key ? { ...i, qty: Math.min(9999, i.qty + count) } : i,
          )
        : [...prev, { key, id: p.id, variant: v, qty: count }],
    );
    setToast("Componente adicionado à sua cotação.");
  }
  function openContact(s = "Contato geral") {
    setSource(s);
    setSuccess(null);
    setError("");
    setCnpjTouched(false);
    setPhoneTouched(false);
    requestId.current = crypto.randomUUID();
    setContact(true);
  }
  function openFamily(n: number) {
    setViewer({
      url: site.catalog.pdf.url,
      fileName: site.catalog.pdf.name,
      page: n,
      catalog: site.catalog,
      note: site.catalog.note,
    });
  }
  /** Abre o catálogo da Carol na página do produto, com os códigos dele destacados. */
  function openCatalogPage(p: Product) {
    setViewer({
      url: site.catalog.pdf.url,
      fileName: site.catalog.pdf.name,
      page: catalogPage(p, site.catalog) || 1,
      product: p,
      catalog: site.catalog,
    });
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setCnpjTouched(true);
    setPhoneTouched(true);
    if (!validCnpj(cnpj) || !normalizedPhone(phone)) {
      document
        .getElementById(!validCnpj(cnpj) ? "contact-cnpj" : "contact-phone")
        ?.focus();
      return;
    }
    setBusy(true);
    try {
      const items = selection.map((q) => {
        const p = products.find((p) => p.id === q.id)!;
        return {
          id: q.id,
          name: shortName(p),
          variant: q.variant || (p.variations.length ? "Medida a definir" : ""),
          qty: q.qty,
        };
      });
      // O texto do WhatsApp e montado aqui, SEM dados do cliente (CNPJ,
      // telefone, nome): eles ficam apenas no registro interno da solicitacao.
      const waText = [
        "Olá! Gostaria de uma cotação com a Carol Componentes — Joinville.",
        `Interesse: ${source || "Contato geral"}`,
        ...items.map(
          (i) => `${i.qty} × ${i.name}${i.variant ? " | " + i.variant : ""}`,
        ),
        message ? `Mensagem: ${message}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      const waUrl = `https://api.whatsapp.com/send?phone=${waNumber(site.contact.whatsapp)}&text=${encodeURIComponent(waText)}`;
      // Tenta registrar a solicitacao; indisponibilidade de rede/servidor
      // nao bloqueia o cliente: o atendimento segue pelo WhatsApp.
      let serverMsg = "";
      try {
        const r = await apiFetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: requestId.current,
            cnpj,
            phone,
            name,
            message,
            source,
            items,
            website: "",
          }),
        });
        const d = (await r.json().catch(() => ({}))) as { error?: string };
        if (!r.ok)
          serverMsg = d.error || "Não foi possível registrar. Tente novamente.";
      } catch {
        /* registro indisponível — segue direto para o WhatsApp */
      }
      if (serverMsg) {
        setError(serverMsg);
        return;
      }
      setSuccess({ id: requestId.current, simulated: true, whatsappUrl: waUrl });
      window.location.assign(waUrl);
    } catch (e) {
      setError(friendlyError(e, "Não foi possível registrar. Tente novamente."));
    } finally {
      setBusy(false);
    }
  }
  function Card({ p }: { p: Product }) {
    return (
      <article className="product-card">
        <div className="product-image">
          <a
            href={`/produto/${p.slug}`}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              openProduct(p, search?.variants.get(p.id));
            }}
          >
            <Pic src={p.image} alt={shortName(p)} loading="lazy" />
          </a>
          <button
            className={`favorite ${saved.includes(p.id) ? "active" : ""}`}
            aria-label={`${saved.includes(p.id) ? "Remover" : "Salvar"} ${shortName(p)}`}
            aria-pressed={saved.includes(p.id)}
            onClick={() => favorite(p.id)}
          >
            <Bookmark size={17} />
          </button>
          {p.variations.length > 0 && (
            <span className="variant-count">{p.variations.length} medidas</span>
          )}
        </div>
        <div className="card-body">
          <small>{p.categories[0]?.name} · {p.supplier || p.brand}</small>
          <a
            href={`/produto/${p.slug}`}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              openProduct(p, search?.variants.get(p.id));
            }}
          >
            <h3>{search?.names.get(p.id) ? <Marked parts={search.names.get(p.id)!} /> : shortName(p)}</h3>
          </a>
          <p>
            {p.brand}{" "}
            {p.price ? (
              <span>{currency(p.price)}</span>
            ) : (
              <span className="quote-hint">Cotação pelo WhatsApp</span>
            )}
          </p>
          <div className="card-actions">
            <a
              className="text-action"
              href={`/produto/${p.slug}`}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                openProduct(p, search?.variants.get(p.id));
              }}
            >
              Ver componente <ChevronRight size={16} />
            </a>
            <button
              className={`compare-select ${compare.includes(p.id) ? "compare-active" : ""}`}
              aria-describedby="comparison-guide"
              onClick={() => comparison(p.id)}
              aria-pressed={compare.includes(p.id)}
              aria-label={`Comparar ${shortName(p)}`}
            >
              <MessageCircle size={18} />
              <span>{compare.includes(p.id) ? "Selecionado" : "Comparar"}</span>
            </button>
          </div>
        </div>
      </article>
    );
  }

  function chooseFamily(name: string) {
    setMenu(false);
    if (initialProduct) {
      window.location.assign("/#linha=&familia=" + encodeURIComponent(name));
      return;
    }
    setSupplier("Todos");
    setQuery("");
    setOnlySaved(false);
    setLine("");
    setCat(name);
    setPage(1);
    goSection("catalogo");
  }
  function chooseGroup(g: Group) {
    if (g.kind === "linha") chooseLine(g.id);
    else chooseFamily(g.name);
  }
  function chooseLine(id: string, family = "Todas") {
    setMenu(false);
    if (initialProduct) {
      window.location.assign(
        "/#linha=" + encodeURIComponent(id) + (family !== "Todas" ? "&familia=" + encodeURIComponent(family) : ""),
      );
      return;
    }
    setSupplier("Todos");
    setQuery("");
    setOnlySaved(false);
    setLine(id);
    setCat(family);
    setPage(1);
    goSection("catalogo");
  }
  function goSection(id: string) {
    setMenu(false);
    if (initialProduct) {
      window.location.assign("/#" + id);
      return;
    }
    document
      .getElementById(id)
      ?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
  }
  function openProduct(p: Product, medida = "") {
    setCompareOpen(false);
    setQuoteOpen(false);
    setViewer(null);
    setLoadFinder(null);
    setZoom(false);
    if (initialProduct) {
      window.location.assign(`/produto/${p.slug}/` + (medida ? `?medida=${encodeURIComponent(medida)}` : ""));
      return;
    }
    if (!productOpen)
      productTrigger.current = document.activeElement as HTMLElement;
    setProductSlug(p.slug);
    setVariant(p.variations.some((v) => v.label === medida) ? medida : "");
    setSelectedPhoto("");
    setQty(1);
    setTab("Descrição");
    setProductOpen(true);
    const url = "#peca=" + encodeURIComponent(p.slug);
    if (productOpen)
      history.replaceState({ ...history.state, carolProduct: true }, "", url);
    else history.pushState({ ...history.state, carolProduct: true }, "", url);
    requestAnimationFrame(() =>
      productPanel.current?.scrollTo({ top: 0, behavior: "instant" }),
    );
  }
  function closeProduct() {
    setProductOpen(false);
    if (location.hash.startsWith("#peca=") && history.state?.carolProduct)
      history.back();
    else if (location.hash.startsWith("#peca="))
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search,
      );
  }
  useEffect(() => {
    if (initialProduct) return;
    const pop = () => {
      if (location.hash.startsWith("#peca=")) {
        const slug = decodeURIComponent(location.hash.slice(6));
        if (products.some((p) => p.slug === slug)) {
          setProductSlug(slug);
          setProductOpen(true);
          return;
        }
      }
      setProductOpen(false);
    };
    pop();
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, [initialProduct]);
  useEffect(() => {
    // Vindo da página de um produto: #linha=<id>&familia=<nome> abre o catálogo filtrado.
    if (initialProduct || !location.hash.startsWith("#linha=")) return;
    const params = new URLSearchParams(location.hash.slice(1));
    const id = params.get("linha") || "";
    history.replaceState(history.state, "", location.pathname + location.search);
    setLine(id);
    setCat(params.get("familia") || "Todas");
    setPage(1);
    const t = setTimeout(() => goSection("catalogo"), 120);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // Página do produto aberta pela calculadora (?medida=) ou pelo QR de uma etiqueta (?repor=).
    if (!initialProduct) return;
    const params = new URLSearchParams(location.search);
    const r = readReplenish(location.search);
    const here = products.find((p) => p.slug === initialProduct);
    if (!here) {
      // Produto renomeado depois de impressa a etiqueta: acha pelo id.
      const moved = r && products.find((p) => p.id === r.id);
      if (moved) location.replace(`/produto/${moved.slug}/` + location.search);
      return;
    }
    const medida = r?.id === here.id ? r.variant : params.get("medida") || "";
    // Depois da primeira pintura (a página já aparece; a medida e o pedido entram em seguida).
    const t = setTimeout(() => {
      if (medida && here.variations.some((v) => v.label === medida)) setVariant(medida);
      if (r && r.id === here.id) {
        setReplenish(r);
        setQty(r.qty);
      }
    }, 0);
    return () => clearTimeout(t);
  }, [initialProduct, products]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // #carga abre a calculadora "Qual peça aguenta?" (link para enviar a clientes).
    if (initialProduct || !location.hash.startsWith("#carga")) return;
    const mode = location.hash.slice(7);
    const t = setTimeout(() => {
      history.replaceState(history.state, "", location.pathname + location.search);
      setLoadFinder(mode === "fixacao" || mode === "suspenso" ? { mode } : { mode: "apoio" });
    }, 0);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const lastY = useRef(0);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      setScrolled(window.scrollY > 40);
      setPastHero(window.scrollY > 420);
      const y = window.scrollY;
      if (Math.abs(y - lastY.current) > 6) {
        setLinesHidden(y > lastY.current && y > 260);
        lastY.current = y;
      }
      let current = "";
      for (const id of ["catalogo", "tecnico", "empresa", "localizacao"]) {
        const section = document.getElementById(id);
        if (
          section &&
          section.getBoundingClientRect().top <=
            Math.max(190, window.innerHeight * 0.35)
        )
          current = id;
      }
      setActiveSection(current);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      document
        .querySelector<HTMLElement>(".reading-progress")
        ?.style.setProperty(
          "--reading",
          String(max > 0 ? window.scrollY / max : 0),
        );
    };
    const run = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    run();
    window.addEventListener("scroll", run, { passive: true });
    window.addEventListener("resize", run);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", run);
      window.removeEventListener("resize", run);
    };
  }, [initialProduct]);
  function renderDetail() {
    if (!detail) return null;
    const availableDocuments=(detail.documents||[]).filter(document=>document.kind!=='restricted'&&(document.url.startsWith('/downloads/')||isCatalogUrl(document.url,site.catalog)));
    // Catálogo técnico da Carol: a página vem do índice do PDF atual (lib/pdf-pages.ts).
    const cites=citesCatalog(detail,site.catalog);
    const pdfPage=cites?catalogPage(detail,site.catalog):0;
    const pageText=(text:string)=>cites?pageLabel(text,pdfPage):text;
    return (
      <main className="detail-main container">
        <div className="breadcrumb">
          <a href="/">Início</a>
          <ChevronRight size={14} />
          <button
            onClick={() =>
              initialProduct
                ? window.location.assign("/#catalogo")
                : closeProduct()
            }
          >
            Produtos
          </button>
          <ChevronRight size={14} />
          <span>{detail.categories[0]?.name}</span>
        </div>
        {replenish && replenish.id === detail.id && typeof window !== "undefined" && (() => {
              // Pedido montado com a medida e a quantidade que estão na tela (o cliente pode ajustar antes).
              const link = new URL(`produto/${detail.slug}/`, location.origin + (import.meta.env.BASE_URL || "/")).href;
              const text = replenishText(detail, { ...replenish, variant: variant || replenish.variant, qty }, link);
              return (
                <div className="replenish-card" role="region" aria-label="Pedido de reposição pela etiqueta">
                  <p className="replenish-kicker"><Tags size={16} /> Reposição pela etiqueta</p>
                  <strong>{qty} × {variant || replenish.variant || code(detail)}</strong>
                  {(replenish.place || replenish.company) && (
                    <span>{[replenish.place && `Local: ${replenish.place}`, replenish.company && `Empresa: ${replenish.company}`].filter(Boolean).join(" · ")}</span>
                  )}
                  <a
                    className="button primary replenish-send"
                    href={`https://api.whatsapp.com/send?phone=${waNumber(site.contact.whatsapp)}&text=${encodeURIComponent(text)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <WhatsAppIcon width={20} height={20} /> Pedir reposição no WhatsApp
                  </a>
                  <small>Confira a medida e a quantidade abaixo. Se mudar algo, o pedido acompanha.</small>
                </div>
              );
            })()}
        <div className="detail-layout">
          <div className="detail-gallery">
            <div className="detail-image">
              <Pic large src={currentImage || detail.image} alt={shortName(detail)} />
              <button onClick={() => setZoom(true)} aria-label="Ampliar imagem">
                <ZoomIn size={23} />
              </button>
              <span className="detail-image-label">
                {detail.brand} / {code(detail)}
              </span>
            </div>
            {Array.from(new Set([detail.image, ...detail.images])).length >
              1 && (
              <div className="product-thumbnails" aria-label="Fotos do produto">
                {Array.from(new Set([detail.image, ...detail.images])).map(
                  (image, i) => (
                    <button
                      key={image}
                      aria-label={`Ver foto ${i + 1} de ${shortName(detail)}`}
                      aria-pressed={currentImage === image}
                      onClick={() => setSelectedPhoto(image)}
                    >
                      <Pic
                        src={image}
                        alt={`Foto ${i + 1} de ${shortName(detail)}`}
                        loading="lazy"
                      />
                    </button>
                  ),
                )}
              </div>
            )}
            <div className="detail-meta">
              <span>
                <ShieldCheck size={18} /> Informações técnicas preservadas
              </span>
              <button onClick={() => favorite(detail.id)}>
                <Bookmark size={17} />
                {saved.includes(detail.id) ? "Salvo" : "Salvar componente"}
              </button>
              <button onClick={() => setLabelItems([{ p: detail, variant, qty }])}>
                <Tags size={17} /> Etiqueta de reposição
              </button>
            </div>
          </div>
          <div className="detail-summary">
            <p className="eyebrow">{detail.categories[0]?.name} / {detail.supplier || detail.brand}</p>
            <h1>{shortName(detail)}</h1>
            <p className="product-code">Referência: {code(detail)}</p>
            <div className="consult-price">
              <strong>
                {detail.price ? currency(detail.price) : "Preço sob consulta"}
              </strong>
              <span>Condições e disponibilidade confirmadas pela equipe.</span>
            </div>
            {detail.variations.length > 0 && (
              <label className="field">
                Selecione a medida
                <select
                  value={variant}
                  onChange={(e) => {
                    setVariant(e.target.value);
                    setSelectedPhoto("");
                  }}
                >
                  <option value="">
                    Escolha entre {detail.variations.length} medidas
                  </option>
                  {detail.variations.map((v) => (
                    <option key={v.id} value={v.label}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <LoadHelper
              key={detail.id}
              product={detail}
              onPick={(label) => {
                setVariant(label);
                setSelectedPhoto("");
                setToast("Medida selecionada.");
              }}
              onFinder={(st) => setLoadFinder(st)}
            />
            <div className="purchase-row">
              <div className="quantity">
                <button
                  aria-label="Diminuir quantidade"
                  disabled={qty <= 1}
                  onClick={() => setQty(qty - 1)}
                >
                  <Minus size={16} />
                </button>
                <input
                  aria-label="Quantidade"
                  type="number"
                  min={1}
                  max={9999}
                  value={qty}
                  onChange={(e) =>
                    setQty(Math.min(9999, Math.max(1, Number(e.target.value))))
                  }
                />
                <button
                  aria-label="Aumentar quantidade"
                  disabled={qty >= 9999}
                  onClick={() => setQty(qty + 1)}
                >
                  <Plus size={16} />
                </button>
              </div>
              <button
                className="button primary"
                disabled={detail.variations.length > 0 && !variant}
                onClick={() => add(detail, variant, qty)}
              >
                <Plus size={18} /> Adicionar à cotação
              </button>
            </div>
            <button
              className="button outline full"
              disabled={detail.variations.length > 0 && !variant}
              onClick={() =>
                openContact(
                  `${shortName(detail)}${variant ? " / " + variant : ""} / ${qty} unidade(s)`,
                )
              }
            >
              <Columns3 size={19} /> Cotar este componente
            </button>
            <p className="micro">Preço, disponibilidade e condições comerciais serão informados pela Carol Componentes na cotação.</p>
          </div>
        </div>
        <div className="detail-tabs">
          <div className="tabs" role="tablist">
            {[
              "Descrição",
              "Informação adicional",
              "Medidas disponíveis",
              ...(detail.technicalSections?.length ? ["Dados técnicos"] : []),
              ...(availableDocuments.length ? ["Materiais técnicos"] : []),
              ...(detail.videos?.length ? ["Vídeo"] : []),
            ].map((t) => (
              <button
                key={t}
                role="tab"
                id={`tab-${t}`}
                aria-selected={tab === t}
                aria-controls="product-tabpanel"
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <div
            className="tab-content"
            id="product-tabpanel"
            role="tabpanel"
            aria-labelledby={`tab-${tab}`}
          >
            {tab === "Descrição" && (
              <>
                <h2>Conheça o componente</h2>
                <p className="detail-short-description">{pageText(detail.summary)}</p>
                <div
                  className="technical-html"
                  dangerouslySetInnerHTML={{ __html: cites && pdfPage ? pageLabel(detail.description, pdfPage) : detail.description }}
                />
              </>
            )}
            {tab === "Informação adicional" && (
              <>
                <h2>Especificações</h2>
                <table className="spec-table">
                  <tbody>
                    {detail.attributes.map((a) => (
                      <tr key={a.name}>
                        <th>{a.name}</th>
                        <td>
                          {a.name === "Peso"
                            ? chosen
                              ? chosen.weight || "Sob consulta"
                              : a.value
                            : a.name === "Dimensões"
                              ? chosen
                                ? chosen.dimensions || "Sob consulta"
                                : a.value
                              : cites && /fonte documental/i.test(a.name)
                                ? (
                                  <button
                                    type="button"
                                    className="doc-page-link"
                                    onClick={() => openCatalogPage(detail)}
                                    title={pdfPage ? `Abrir o catálogo na página ${pdfPage}` : "Abrir o catálogo técnico"}
                                  >
                                    <FileText size={16} />
                                    <span>{pageText(a.value)}</span>
                                    <small>{pdfPage ? "Ver a página" : "Abrir o catálogo"} <ChevronRight size={14} /></small>
                                  </button>
                                )
                                : a.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="micro">
                  {chosen
                    ? `Medida selecionada: ${chosen.label}.`
                    : "Selecione uma medida para consultar os dados específicos."}
                </p>
              </>
            )}
            {tab === "Medidas disponíveis" && (
              <>
                <h2>
                  {detail.variations.length
                    ? "Escolha a referência"
                    : "Referência única"}
                </h2>
                {hasMeasures(detail) || detail.measures?.drawing ? (
                  <ProductMeasures
                    product={detail}
                    variant={variant}
                    onSelect={(label) => {
                      setVariant(label);
                      setSelectedPhoto("");
                      setToast("Medida selecionada.");
                    }}
                  />
                ) : (
                <div className="variant-table-wrap">
                  <table className="spec-table">
                    <thead>
                      <tr>
                        <th>Medida</th>
                        <th>Peso</th>
                        <th>Dimensões de envio</th>
                        <th>Seleção</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.variations.length ? (
                        detail.variations.map((v) => (
                          <tr
                            key={v.id}
                            className={variant === v.label ? "chosen-row" : ""}
                          >
                            <td>{v.label}</td>
                            <td>{v.weight || "Sob consulta"}</td>
                            <td>{v.dimensions || "Sob consulta"}</td>
                            <td>
                              <button
                                className="text-action"
                                onClick={() => {
                                  setVariant(v.label);
                                  setSelectedPhoto("");
                                  setToast("Medida selecionada.");
                                }}
                              >
                                {variant === v.label ? (
                                  <>
                                    <Check size={15} /> Selecionada
                                  </>
                                ) : (
                                  "Selecionar"
                                )}
                              </button>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td>{code(detail)}</td>
                          <td>{detail.weight}</td>
                          <td>{detail.dimensions}</td>
                          <td>Única</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                )}
              </>
            )}
            {tab === "Materiais técnicos" && (
              <>
                <h2>Para seu projeto</h2>
                {availableDocuments.map((document) => {
                  // Catálogo da Carol: abre o PDF atual na página atual. PDF de fornecedor com #page: abre na página dele.
                  const own = isCatalogUrl(document.url, site.catalog);
                  const page = own ? pdfPage : pageInUrl(document.url);
                  const file = own ? site.catalog.pdf.url : document.url.split("#")[0];
                  const href = page ? `${file}#page=${page}` : file;
                  return (
                    <div className="document-card" key={document.url}>
                      <FileText size={30} />
                      <div><strong>{own ? pageLabel(document.title, pdfPage) : document.title}</strong>{document.note && <p>{document.note}</p>}</div>
                      <div className="document-actions">
                        {(own || page > 0) && (
                          <button
                            type="button"
                            className="button primary"
                            onClick={() =>
                              own
                                ? openCatalogPage(detail)
                                : setViewer({ url: file, page, product: detail, title: document.title })
                            }
                          >
                            <FileText size={17} /> {page ? `Ver a página ${page}` : "Ver o catálogo"}
                          </button>
                        )}
                        <a className="button secondary" href={href} target="_blank" rel="noreferrer"><Download size={17} /> Abrir arquivo</a>
                      </div>
                    </div>
                  );
                })}
                <button
                  className="text-action"
                  onClick={() =>
                    openContact(`Arquivo CAD: ${shortName(detail)} ${variant}`)
                  }
                >
                  Solicitar material técnico <MessageCircle size={17} />
                </button>
              </>
            )}
            {tab === "Dados técnicos" && (
              <>
                <h2>Dados técnicos do fabricante</h2>
                {chosen?.attributes?.length ? <table className="spec-table"><tbody>{chosen.attributes.map(a=><tr key={a.name}><th>{a.name}</th><td>{a.value}</td></tr>)}</tbody></table> : <p>Selecione uma referência para ver suas dimensões específicas.</p>}
                {detail.technicalSections?.map((section,index)=><div className="technical-section-product" key={index}><h3>{pageText(section.title)}{cites&&pdfPage>0&&/p[áa]gina/i.test(section.title)&&<button type="button" className="doc-page-chip" onClick={()=>openCatalogPage(detail)}><FileText size={14}/> Ver no catálogo</button>}</h3>{section.note&&<p className="micro">{section.note}</p>}{(section.items?.length||0)>0&&<table className="spec-table"><tbody>{section.items?.map(a=><tr key={a.name+a.value}><th>{a.name}</th><td>{a.value}</td></tr>)}</tbody></table>}{(section.columns?.length||0)>0&&(section.rows?.length||0)>0&&<div className="variant-table-wrap"><table className="spec-table"><thead><tr>{section.columns?.map((column,i)=><th key={i}>{column}</th>)}</tr></thead><tbody>{section.rows?.map((row,i)=><tr key={i}>{row.map((value,j)=><td key={j}>{value}</td>)}</tr>)}</tbody></table></div>}{section.images?.map(image=><img className="technical-illustration" key={image} src={image} alt={`${section.title} de ${shortName(detail)}`} loading="lazy" />)}</div>)}
              </>
            )}
            {tab === "Vídeo" && <><h2>Vídeos do produto</h2>{detail.videos?.map(video=><div className="video-card" key={video.url}><h3>{video.title}</h3><video controls playsInline preload="metadata" src={video.url}>Seu navegador não consegue reproduzir este vídeo.</video></div>)}</>}
          </div>
        </div>
        <section className="related-section section">
          <div className="section-head">
            <h2>Na mesma família.</h2>
            <a className="text-action" href="/#catalogo">
              Explorar catálogo <ChevronRight size={17} />
            </a>
          </div>
          <div className="featured-grid">
            {products
              .filter(
                (p) =>
                  p.id !== detail.id &&
                  p.categories.some((c) =>
                    detail.categories.some((d) => d.id === c.id),
                  ),
              )
              .slice(0, 4)
              .map((p) => (
                <Card key={p.id} p={p} />
              ))}
          </div>
        </section>
      </main>
    );
  }
  return (
    <>
      <div className="topbar">
        <div className="container">
          <span className="topbar-place">
            <MapPin size={13} /> {site.texts.topbar}
          </span>
          <span className="topbar-reach">
            {site.contact.phone && (
              <a href={telHref(site.contact.phone)}>
                <Phone size={13} /> {site.contact.phone}
              </a>
            )}
            {site.contact.salesEmail && (
              <a href={`mailto:${site.contact.salesEmail}`}>
                <Mail size={13} /> {site.contact.salesEmail}
              </a>
            )}
          </span>
          <a href="/admin" className="preview-link">
            Área da equipe
          </a>
        </div>
      </div>
      <header className={`site-header v4-header ${scrolled ? "is-scrolled" : ""}`}>
        <div className="reading-progress" aria-hidden="true" />
        <div className="container header-inner">
          <Brand light />
          <nav
            aria-label="Navegação principal"
            id="main-navigation"
            className={menu ? "open" : ""}
          >
            {(
              [
                ["tecnico", "Catálogo técnico"],
                ["empresa", "A Carol"],
                ["localizacao", "Onde estamos"],
              ] as const
            ).map(([id, label]) => (
              <a
                key={id}
                href={`/#${id}`}
                aria-current={activeSection === id ? "location" : undefined}
                onClick={(e) => {
                  if (!initialProduct) e.preventDefault();
                  goSection(id);
                }}
              >
                {label}
              </a>
            ))}
            <div className="mobile-lines" aria-label="Linhas de produtos">
              <strong>Linhas de produtos</strong>
              {menuLines
                .filter((l) => l.visible)
                .map((l) => (
                  <button key={l.id} type="button" onClick={() => chooseLine(l.id)}>
                    {l.name}
                    <ChevronRight size={16} />
                  </button>
                ))}
            </div>
            <div className="mobile-reach">
              {site.contact.phone && (
                <a href={telHref(site.contact.phone)}>
                  <Phone size={17} /> {site.contact.phone}
                </a>
              )}
              {site.contact.salesEmail && (
                <a href={`mailto:${site.contact.salesEmail}`}>
                  <Mail size={17} /> {site.contact.salesEmail}
                </a>
              )}
            </div>
          </nav>
          <div className="header-actions">
            <div className="header-reach">
              {site.contact.phone && (
                <a href={telHref(site.contact.phone)}>
                  <Phone size={16} /> <span>{site.contact.phone}</span>
                </a>
              )}
              {site.contact.salesEmail && (
                <a href={`mailto:${site.contact.salesEmail}`}>
                  <Mail size={16} /> <span>{site.contact.salesEmail}</span>
                </a>
              )}
            </div>
            <button
              className="quote-toggle"
              onClick={() => setQuoteOpen(true)}
              aria-label={`Sua seleção, ${selection.length} itens`}
            >
              <Layers size={19} />
              <span>Sua seleção</span>
              <b aria-live="polite" aria-atomic="true">
                {selection.length}
              </b>
            </button>
            <button
              className="button primary header-contact"
              onClick={() => openContact()}
              aria-label={`Falar pelo WhatsApp ${site.contact.whatsapp}`}
            >
              <WhatsAppIcon width={22} height={22} />
              <span className="header-contact-text">
                <small>WhatsApp</small>
                <strong>{site.contact.whatsapp}</strong>
              </span>
            </button>
            <button
              className="mobile-menu"
              aria-label={menu ? "Fechar menu" : "Abrir menu"}
              aria-expanded={menu}
              aria-controls="main-navigation"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        <LinesBar
          lines={menuLines}
          products={products}
          activeLine={line}
          hidden={linesHidden && scrolled}
          onLine={(id) => chooseLine(id)}
          onFamily={(id, family) => chooseLine(id, family)}
          onProduct={openProduct}
          onContact={openContact}
        />
      </header>
      <div className="lines-spacer" aria-hidden="true" />
      {!initialProduct ? (
        <main>
          <HeroV4
            products={products}
            pieces={site.hero.pieces}
            title={site.texts.heroTitle}
            text={site.texts.heroText}
            catalogPdf={site.catalog.pdf.url}
            query={query}
            onQuery={(v) => {
              setQuery(v);
              setPage(1);
            }}
            onProduct={openProduct}
            onBrowse={() => goSection("catalogo")}
            menuLines={menuLines}
            onGroup={chooseGroup}
            onHelp={(q) => openContact(`Não encontrei no site: ${q}`)}
          />

          <section id="catalogo" className="catalog-section section">
            <div className="container">
              <div className="section-head">
                <div>
                  <p className="eyebrow">Seleção técnica</p>
                  <h2>Explore os componentes.</h2>
                </div>
                <a className="text-action" href="#tecnico">
                  Outras famílias no catálogo técnico <ChevronRight size={17} />
                </a>
              </div>
              <div className="catalog-layout">
                <aside className="filters">
                  {activeLine && (
                    <div className="line-filter">
                      <span>Linha selecionada</span>
                      <strong>{activeLine.name}</strong>
                      <button
                        onClick={() => {
                          setLine("");
                          setCat("Todas");
                          setPage(1);
                        }}
                      >
                        <X size={14} /> Ver todas as linhas
                      </button>
                    </div>
                  )}
                  <div className="filter-title families-filter-title">
                    <Layers size={18} />
                    <strong>Famílias</strong>
                  </div>
                  <button
                    className={cat === "Todas" ? "selected" : ""}
                    onClick={() => {
                      setCat("Todas");
                      setPage(1);
                    }}
                  >
                    {activeLine
                      ? "Toda a linha"
                      : supplier === "Todos"
                        ? "Todas as famílias"
                        : `Todas de ${supplier}`}{" "}
                    <span>{scoped.length}</span>
                  </button>
                  {categories.map((c) => (
                    <button
                      key={c.name}
                      className={cat === c.name ? "selected" : ""}
                      onClick={() => {
                        setCat(c.name);
                        setPage(1);
                      }}
                    >
                      {c.name}
                      <span>{c.count}</span>
                    </button>
                  ))}
                  <div className="filter-help">
                    <Wrench size={23} />
                    <strong>Não achou a peça?</strong>
                    <p>
                      Envie o código ou a aplicação. Nossa equipe ajuda na
                      seleção.
                    </p>
                    <button
                      onClick={() =>
                        openContact("Ajuda para encontrar componente")
                      }
                    >
                      Pedir orientação
                    </button>
                  </div>
                </aside>
                <div className="catalog-results">
                  <div className="catalog-toolbar">
                    <label className="catalog-search">
                      <Search size={18} />
                      <input
                        placeholder="Nome, código ou medida"
                        aria-label="Filtrar catálogo"
                        value={query}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setPage(1);
                        }}
                      />
                      {query && (
                        <button
                          aria-label="Limpar busca"
                          onClick={() => {
                            setQuery("");
                            setPage(1);
                          }}
                        >
                          <X size={16} />
                        </button>
                      )}
                    </label>
                    <select
                      aria-label="Ordenar componentes"
                      value={sort}
                      onChange={(e) => {
                        setSort(e.target.value);
                        setPage(1);
                      }}
                    >
                      <option value="name">Nome A–Z</option>
                      <option value="variants">Mais medidas</option>
                    </select>
                    <div className="view-toggle">
                      <button
                        aria-label="Grade"
                        aria-pressed={view === "grid"}
                        onClick={() => setView("grid")}
                      >
                        <LayoutGrid size={18} />
                      </button>
                      <button
                        aria-label="Lista"
                        aria-pressed={view === "list"}
                        onClick={() => setView("list")}
                      >
                        <List size={18} />
                      </button>
                    </div>
                  </div>
                  <details className="comparison-guide" id="comparison-guide">
                    <summary>
                      <Columns3 size={22} />
                      <span>
                        <strong>Qual componente escolher?</strong> Compare até 3
                        peças lado a lado.
                      </span>
                      <span className="guide-toggle">
                        Como funciona <Plus size={16} />
                      </span>
                    </summary>
                    <div>
                      <p>
                        1. Toque em <strong>Comparar</strong> nos componentes
                        que deseja avaliar.
                      </p>
                      <p>
                        2. Escolha duas ou três peças e abra{" "}
                        <strong>Ver comparação</strong> na barra inferior.
                      </p>
                      <p>
                        3. Consulte família, fabricante, peso, dimensões e
                        quantidade de medidas lado a lado. Para a especificação
                        de uma medida, abra o produto.
                      </p>
                    </div>
                  </details>
                  {(cat === "Todas" || loadFamilyNames.has(cat)) && (
                    <div className="load-entry">
                      <Gauge size={26} aria-hidden="true" />
                      <p>
                        <strong>Qual peça aguenta?</strong> Informe o peso da máquina ou a força de fixação e veja os coxins, amortecedores e grampos que atendem.
                      </p>
                      <button
                        type="button"
                        className="button primary"
                        onClick={() => setLoadFinder({ mode: clampFamilyNames.has(cat) ? "fixacao" : "apoio" })}
                      >
                        Calcular pela carga
                      </button>
                    </div>
                  )}
                  <div className="results-info">
                    <p>
                      <strong>{found.length}</strong> componentes{" "}
                      {cat !== "Todas" ? `em ${cat}` : activeLine ? `em ${activeLine.name}` : ""}
                      {cat !== "Todas" && activeLine ? ` · ${activeLine.name}` : ""}
                      {supplier !== "Todos" && ` · ${supplier}`}
                      {query.trim() && search?.result.corrected && (
                        <span className="results-fix"> · resultados para “{search.result.corrected}”</span>
                      )}
                      {query.trim() && search?.result.partial && !search.result.corrected && (
                        <span className="results-fix"> · nenhuma peça tem todas as palavras, estas são as mais parecidas</span>
                      )}
                    </p>
                    <button
                      className={
                        onlySaved ? "saved-filter active" : "saved-filter"
                      }
                      onClick={() => {
                        setOnlySaved(!onlySaved);
                        setPage(1);
                      }}
                    >
                      <Bookmark size={15} /> Salvos ({saved.length})
                    </button>
                  </div>
                  {activeLine && !scoped.length ? (
                    <div className="empty-state line-empty-state">
                      <Package size={32} />
                      <h3>{activeLine.name}</h3>
                      <p>{activeLine.emptyMessage}</p>
                      <button
                        className="button primary"
                        onClick={() => openContact(`Linha ${activeLine.name}`)}
                      >
                        <WhatsAppIcon width={19} height={19} /> Consultar pelo WhatsApp
                      </button>
                    </div>
                  ) : found.length ? (
                    <div
                      className={`product-grid ${view === "list" ? "list-view" : ""}`}
                    >
                      {found.slice((page - 1) * 12, page * 12).map((p) => (
                        <Card key={p.id} p={p} />
                      ))}
                    </div>
                  ) : (
                    <div className="empty-state">
                      <Search size={32} />
                      <h3>Vamos encontrar juntos?</h3>
                      <p>
                        {query.trim()
                          ? `Nenhuma peça encontrada para “${query.trim()}”. Confira a escrita, tente o código ou a medida, ou fale com a nossa equipe.`
                          : "Tente um código mais curto ou fale com nossa equipe."}
                      </p>
                      {!!search?.result.groups.length && (
                        <div className="empty-groups">
                          {search.result.groups.map((g) => (
                            <button key={g.kind + g.id} className="chip" onClick={() => chooseGroup(g)}>
                              {g.kind === "linha" ? "Linha" : "Família"}: <Marked parts={g.parts} />
                            </button>
                          ))}
                        </div>
                      )}
                      {query.trim() && (
                        <button className="button primary" onClick={() => openContact(`Não encontrei no site: ${query.trim()}`)}>
                          <WhatsAppIcon width={19} height={19} /> Pedir ajuda pelo WhatsApp
                        </button>
                      )}
                      <button
                        className="button secondary"
                        onClick={() => {
                          setQuery("");
                          setCat("Todas");
                          setLine("");
                          setSupplier("Todos");
                          setOnlySaved(false);
                          setPage(1);
                        }}
                      >
                        Limpar filtros
                      </button>
                    </div>
                  )}
                  {pages > 1 && (
                    <div className="pagination">
                      <button
                        aria-label="Página anterior"
                        disabled={page === 1}
                        onClick={() => setPage(page - 1)}
                      >
                        <ChevronLeft size={18} />
                      </button>
                      {Array.from({ length: pages }, (_, i) => (
                        <button
                          key={i}
                          aria-current={page === i + 1 ? "page" : undefined}
                          onClick={() => setPage(i + 1)}
                        >
                          {i + 1}
                        </button>
                      ))}
                      <button
                        aria-label="Próxima página"
                        disabled={page === pages}
                        onClick={() => setPage(page + 1)}
                      >
                        <ChevronRight size={18} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
          <section id="tecnico" className="technical-section section">
            <div className="container">
              <div className="technical-heading">
                <div>
                  {site.technical.eyebrow && <p className="eyebrow">{site.technical.eyebrow}</p>}
                  <h2>
                    {site.technical.title.split("\n").map((l, i) => (
                      <Fragment key={i}>
                        {i > 0 && <br />}
                        {l}
                      </Fragment>
                    ))}
                  </h2>
                  {site.technical.text && <p>{site.technical.text}</p>}
                  <div className="technical-actions">
                    <a className="button yellow" href={site.catalog.pdf.url} download={site.catalog.pdf.name || "catalogo-carol-componentes.pdf"}>
                      <Download size={19} /> Baixar catálogo completo
                    </a>
                    <a className="text-action technical-open" href={site.catalog.pdf.url} target="_blank" rel="noreferrer">
                      <ExternalLink size={17} /> Abrir em outra aba
                    </a>
                  </div>
                  {site.catalog.caption && <small>{site.catalog.caption}</small>}
                </div>
                <button
                  className="catalog-book"
                  onClick={() => openFamily(1)}
                  aria-label="Abrir catálogo técnico"
                >
                  <img
                    src={site.catalog.cover}
                    alt="Capa do catálogo técnico Carol Componentes"
                    loading="lazy"
                  />
                  <span>
                    <FileText size={18} /> Catálogo técnico
                  </span>
                </button>
              </div>
              {technicalBoxes.length > 0 && (
                <div className="family-grid" data-count={technicalBoxes.length}>
                  {technicalBoxes.map((f, i) => (
                    <button key={f.name + i} onClick={() => openFamily(f.page)}>
                      <span className="family-number">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <h3>{f.name}</h3>
                      {f.text ? <p>{f.text}</p> : <p aria-hidden="true" />}
                      <span className="family-bottom">
                        {site.technical.cta} <Plus size={20} />
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {site.technical.note && <p className="technical-note">{site.technical.note}</p>}
            </div>
          </section>
          <MotionStory
            milestones={site.texts.history}
            onContact={() => openContact("Conhecer atendimento Carol")}
          />
          <NationalPresence
            contact={site.contact}
            onContact={() => openContact("Entrega para todo o Brasil")}
          />
          <FamiliesIndex
            lines={menuLines}
            products={products}
            onFamily={(lineId, name) => chooseLine(lineId, name)}
            onFreeFamily={(name) => {
              setSupplier("Todos");
              setLine("");
              setCat(name);
              setPage(1);
              goSection("catalogo");
            }}
            onContact={openContact}
          />
          <BrandPartners brands={site.brands} />
        </main>
      ) : (
        renderDetail()
      )}
      <section className="contact-band">
        <div className="container">
          <div>
            <p>Um código, uma medida ou uma ideia.</p>
            <h2>Vamos encontrar a sua solução?</h2>
          </div>
          <button
            className="button whatsapp-cta"
            onClick={() => openContact("Contato rodapé")}
          >
            <WhatsAppIcon width={21} height={21} /> Fale pelo WhatsApp
          </button>
        </div>
      </section>
      <ContactDetails contact={site.contact} onContact={openContact} />
      <footer className="footer">
        <div className="container footer-grid">
          <div>
            <a
              href="/"
              className="official-logo"
              aria-label="Carol Componentes Industriais, início"
            >
              <img
                src="/images/brand/carol-logo-light.png"
                alt="Carol Componentes Industriais"
                width="220"
                height="220"
                loading="lazy"
              />
            </a>
            <p>
              Componentes que conectam
              <br />
              projetos à indústria.
            </p>
          </div>
          <div>
            <strong>Explore</strong>
            <a href="/#catalogo">Produtos</a>
            <a href="/#tecnico">Catálogo técnico</a>
            <a href="/#empresa">A Carol</a>
            <a href="/#localizacao">Onde estamos</a>
            <a href="/#marcas">Marcas e catálogos</a>
          </div>
          <div>
            <strong>{site.contact.city || "Joinville"}</strong>
            {site.contact.salesEmail && (
              <a href={`mailto:${site.contact.salesEmail}`}>
                {site.contact.salesEmail}
              </a>
            )}
            <p>
              {site.contact.street}
              <br />
              {[site.contact.district, [site.contact.city, site.contact.state].filter(Boolean).join(" – ")].filter(Boolean).join(", ")}
            </p>
            {site.contact.phone && <a href={telHref(site.contact.phone)}>{site.contact.phone}</a>}
            <button onClick={() => openContact("Contato rodapé")}>
              WhatsApp: {site.contact.whatsapp}
            </button>
          </div>
          <div>
            <strong>Carol Componentes</strong>
            <span>carolcomponentes.com.br</span>
            <button onClick={() => setPrivacy(true)}>Privacidade</button>
            <a href="/admin">Administrar catálogo</a>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© 2026 Carol Componentes Industriais</span>
          <div className="creator-credit">
            <span>Feito por</span>
            <a href="mailto:ramon@rpmintegra.com.br">RPM Integra</a>
            <a href="mailto:ramon@rpmintegra.com.br" className="creator-email">
              ramon@rpmintegra.com.br
            </a>
            <a
              href="https://wa.me/5541999751171"
              target="_blank"
              rel="noreferrer"
              aria-label="WhatsApp da RPM Integra, (41) 99975-1171"
            >
              <WhatsAppIcon width={16} height={16} />
              <span>(41) 99975-1171</span>
            </a>
          </div>
        </div>
      </footer>
      <button
        className={`whatsapp${!initialProduct && !pastHero ? " is-tucked" : ""}`}
        onClick={() =>
          openContact(detail ? shortName(detail) : "WhatsApp do site")
        }
        aria-label="Iniciar contato pelo WhatsApp"
      >
        <WhatsAppIcon width={27} height={27} />
        <span>Chamar no WhatsApp</span>
      </button>
      {compare.length > 0 && (
        <div className="compare-dock">
          <Columns3 size={19} />
          <span>
            {compare.length === 1
              ? "Selecione mais uma peça"
              : `${compare.length} peças selecionadas`}
          </span>
          <button
            onClick={() => setCompareOpen(true)}
            disabled={compare.length < 2}
          >
            Ver comparação
          </button>
          <button aria-label="Limpar comparação" onClick={() => setCompare([])}>
            <X size={18} />
          </button>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          {toast}
        </div>
      )}
      <Dialog
        open={productOpen && !initialProduct}
        onOpenChange={(v) => {
          if (!v) closeProduct();
        }}
      >
        <DialogContent
          ref={productPanel}
          className="product-explorer"
          overlayClassName="product-explorer-backdrop"
          showCloseButton={false}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            productTrigger.current?.focus({ preventScroll: true });
          }}
        >
          <DialogTitle className="sr-only">
            {detail ? shortName(detail) : "Componente"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Consulte a peça sem perder a posição no catálogo.
          </DialogDescription>
          <div className="explorer-bar">
            <button onClick={closeProduct}>
              <ChevronLeft size={19} /> Voltar à sua seleção
            </button>
            <span>Carol Componentes</span>
            <div>
              {detail && (
                <a
                  href={`/produto/${detail.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Abrir página deste produto em outra aba"
                >
                  <ExternalLink size={18} />
                </a>
              )}
              <button aria-label="Fechar produto" onClick={closeProduct}>
                <X size={22} />
              </button>
            </div>
          </div>
          {renderDetail()}
        </DialogContent>
      </Dialog>
      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="wide-dialog comparison-dialog">
          <DialogTitle>Compare os componentes</DialogTitle>
          <DialogDescription>
            Dados técnicos lado a lado para apoiar sua escolha.
          </DialogDescription>
          <div className="comparison-mobile">
            {compare.map((id, i) => {
              const p = products.find((p) => p.id === id)!;
              return (
                <article className="comparison-product" key={id}>
                  <div className="comparison-product-heading">
                    <span>
                      Componente {i + 1} de {compare.length}
                    </span>
                    <button
                      aria-label={`Retirar ${shortName(p)} da comparação`}
                      onClick={() =>
                        setCompare((v) => v.filter((x) => x !== id))
                      }
                    >
                      <X size={18} />
                    </button>
                  </div>
                  <Pic src={p.image} alt={shortName(p)} />
                  <h3>{shortName(p)}</h3>
                  <dl>
                    <div>
                      <dt>Família</dt>
                      <dd>{p.categories[0]?.name}</dd>
                    </div>
                    <div>
                      <dt>Fabricante</dt>
                      <dd>{p.brand}</dd>
                    </div>
                    <div>
                      <dt>Peso</dt>
                      <dd>{p.weight || "Sob consulta"}</dd>
                    </div>
                    <div>
                      <dt>Dimensões</dt>
                      <dd>{p.dimensions || "Sob consulta"}</dd>
                    </div>
                    <div>
                      <dt>Medidas</dt>
                      <dd>
                        {p.variations.length
                          ? `${p.variations.length} opções`
                          : "Referência única"}
                      </dd>
                    </div>
                  </dl>
                  <button
                    className="button secondary full"
                    onClick={() => openProduct(p)}
                  >
                    Ver medidas e detalhes
                  </button>
                </article>
              );
            })}
            {compare.length < 2 && (
              <p className="comparison-empty">
                Selecione outro componente no catálogo para continuar
                comparando.
              </p>
            )}
          </div>
          <div className="comparison-wrap">
            <table className="comparison-table">
              <thead>
                <tr>
                  <th>Componente</th>
                  {compare.map((id) => {
                    const p = products.find((p) => p.id === id)!;
                    return (
                      <th key={id}>
                        <Pic src={p.image} alt="" />
                        <a
                          href={`/produto/${p.slug}`}
                          onClick={(e) => {
                            if (
                              e.metaKey ||
                              e.ctrlKey ||
                              e.shiftKey ||
                              e.altKey
                            )
                              return;
                            e.preventDefault();
                            openProduct(p);
                          }}
                        >
                          {shortName(p)}
                        </a>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {["Família", "Fabricante", "Peso", "Dimensões", "Medidas"].map(
                  (label) => (
                    <tr key={label}>
                      <th>{label}</th>
                      {compare.map((id) => {
                        const p = products.find((p) => p.id === id)!;
                        return (
                          <td key={id}>
                            {label === "Família"
                              ? p.categories[0]?.name
                              : label === "Fabricante"
                                ? p.brand
                                : label === "Peso"
                                  ? p.weight || "Sob consulta"
                                  : label === "Dimensões"
                                    ? p.dimensions || "Sob consulta"
                                    : p.variations.length
                                      ? `${p.variations.length} opções`
                                      : "Referência única"}
                          </td>
                        );
                      })}
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={quoteOpen} onOpenChange={setQuoteOpen}>
        <DialogContent className="quote-dialog">
          <DialogTitle>Sua seleção de componentes</DialogTitle>
          <DialogDescription>
            Produtos salvos e itens da cotação, reunidos para conversar com a
            equipe.
          </DialogDescription>
          {selection.length ? (
            <>
              <div className="quote-items">
                {selection.map((q) => {
                  const p = products.find((p) => p.id === q.id)!;
                  return (
                    <div className="quote-item" key={q.key}>
                      <Pic src={p.image} alt="" />
                      <div>
                        <strong>{shortName(p)}</strong>
                        <small>
                          {q.variant ||
                            (p.variations.length
                              ? "Medida a definir"
                              : "Referência única")}
                        </small>
                        <label>
                          Quantidade{" "}
                          <input
                            aria-label={`Quantidade de ${shortName(p)}`}
                            type="number"
                            min={1}
                            max={9999}
                            value={q.qty}
                            onChange={(e) =>
                              setQuotes((items) => {
                                const qty = Math.min(
                                  9999,
                                  Math.max(1, Number(e.target.value)),
                                );
                                return items.some((i) => i.key === q.key)
                                  ? items.map((i) =>
                                      i.key === q.key ? { ...i, qty } : i,
                                    )
                                  : [...items, { ...q, qty }];
                              })
                            }
                          />
                        </label>
                      </div>
                      <button
                        aria-label={`Remover ${shortName(p)}`}
                        onClick={() => {
                          setQuotes((items) =>
                            items.filter((i) => i.key !== q.key),
                          );
                          setSaved((ids) => ids.filter((id) => id !== q.id));
                        }}
                      >
                        <X size={17} />
                      </button>
                    </div>
                  );
                })}
              </div>
              <button
                className="button primary full"
                onClick={() => {
                  setQuoteOpen(false);
                  openContact("Lista de cotação");
                }}
              >
                Solicitar cotação de {selection.length} item
                {selection.length > 1 ? "s" : ""}
              </button>
              <button
                className="button outline full quote-labels"
                onClick={() => {
                  setQuoteOpen(false);
                  setLabelItems(
                    selection.map((q) => ({
                      p: products.find((p) => p.id === q.id)!,
                      variant: q.variant || "",
                      qty: q.qty,
                    })),
                  );
                }}
              >
                <Tags size={18} /> Gerar etiquetas de reposição
              </button>
              <p className="micro">
                Seleção salva neste dispositivo. Medidas pendentes serão
                confirmadas com a equipe; não representa pedido ou reserva.
              </p>
            </>
          ) : (
            <div className="empty-state">
              <Layers size={32} />
              <h3>Sua seleção começa no catálogo.</h3>
              <p>
                Salve um componente ou selecione uma medida e adicione à
                cotação.
              </p>
              <a
                className="button primary"
                href="/#catalogo"
                onClick={() => setQuoteOpen(false)}
              >
                Explorar componentes
              </a>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={contact} onOpenChange={setContact}>
        <DialogContent className="contact-dialog">
          <DialogTitle>Encontre a solução para sua indústria.</DialogTitle>
          <DialogDescription>
            Atendimento próximo, para projetos em todo o Brasil.
          </DialogDescription>
          {success ? (
            <div className="contact-success">
              <CheckCircle2 size={44} />
              <h3>
                {success.simulated
                  ? "Sua conversa está pronta."
                  : "Contato encaminhado."}
              </h3>
              <p>
                {success.simulated
                  ? "Continue no WhatsApp com seus dados e sua seleção de componentes já preenchidos."
                  : "Os dados foram encaminhados por e-mail. Continue no WhatsApp."}
              </p>
              <a className="button primary full" href={success.whatsappUrl}>
                Abrir WhatsApp com meus dados
              </a>
              <small>
                Toque em “Enviar” no WhatsApp para iniciar a conversa.
              </small>
              <p className="micro">Protocolo {success.id.slice(0, 8)}</p>
            </div>
          ) : (
            <form onSubmit={submit} noValidate>
              <div className="contact-context">
                <Package size={18} />
                <span>{source}</span>
              </div>
              {selection.length > 0 && (
                <div className="contact-selection">
                  <strong>
                    {selection.length} componente
                    {selection.length > 1 ? "s" : ""} na sua mensagem
                  </strong>
                  <ul>
                    {selection.map((q) => {
                      const p = products.find((p) => p.id === q.id)!;
                      return (
                        <li key={q.key}>
                          <span>{q.qty} ×</span>
                          <div>
                            <strong>{shortName(p)}</strong>
                            <small>
                              {q.variant ||
                                (p.variations.length
                                  ? "Medida a definir"
                                  : "Referência única")}
                            </small>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <p>
                    Estes itens acompanham seus dados no WhatsApp. Você poderá
                    revisar a mensagem antes de enviar.
                  </p>
                </div>
              )}
              <label
                className={`field validated-field ${cnpjError ? "field-invalid" : cnpjCheck ? "field-valid" : ""}`}
              >
                CNPJ <span>obrigatório</span>
                <input
                  id="contact-cnpj"
                  aria-label="CNPJ"
                  aria-invalid={cnpjError}
                  aria-describedby="cnpj-feedback"
                  required
                  maxLength={18}
                  autoComplete="off"
                  placeholder="00.000.000/0000-00"
                  value={cnpj}
                  onChange={(e) => masked(e, maskCnpj, setCnpj)}
                  onBlur={() => setCnpjTouched(true)}
                />
                <small
                  id="cnpj-feedback"
                  className="field-feedback"
                  aria-live="polite"
                >
                  {cnpjError ? (
                    <>
                      <X size={15} />
                      {cnpj
                        ? "Confira os caracteres e os dígitos verificadores do CNPJ."
                        : "Informe o CNPJ da empresa."}
                    </>
                  ) : cnpjCheck ? (
                    <>
                      <CheckCircle2 size={15} />
                      Formato e dígitos verificadores válidos.
                    </>
                  ) : (
                    "Informe o CNPJ completo da sua empresa."
                  )}
                </small>
              </label>
              <CompanyLookup cnpj={cnpj} />
              <label
                className={`field validated-field ${phoneError ? "field-invalid" : phoneCheck ? "field-valid" : ""}`}
              >
                Telefone com DDD <span>obrigatório</span>
                <input
                  id="contact-phone"
                  aria-label="Telefone com DDD"
                  aria-invalid={phoneError}
                  aria-describedby="phone-feedback"
                  required
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  maxLength={20}
                  placeholder="(47) 99999-9999"
                  value={phone}
                  onChange={(e) => masked(e, maskPhone, setPhone)}
                  onBlur={() => setPhoneTouched(true)}
                />
                <small
                  id="phone-feedback"
                  className="field-feedback"
                  aria-live="polite"
                >
                  {phoneError ? (
                    <>
                      <X size={15} />
                      Use um DDD válido e o número completo: celular com 9 ou
                      telefone fixo.
                    </>
                  ) : phoneCheck ? (
                    <>
                      <CheckCircle2 size={15} />
                      Formato de telefone válido.
                    </>
                  ) : (
                    "Celular ou telefone fixo, incluindo o DDD."
                  )}
                </small>
              </label>
              <label className="field">
                Como podemos chamar você? <span>opcional</span>
                <input
                  maxLength={80}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className="field">
                Sua necessidade <span>opcional</span>
                <textarea
                  maxLength={1000}
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </label>
              <p className="micro">
                Ao continuar, você solicita retorno e o uso dos dados para
                atender sua cotação.{" "}
                <button
                  type="button"
                  className="inline-button"
                  onClick={() => setPrivacy(true)}
                >
                  Privacidade
                </button>
                .
              </p>
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <button className="button primary full" disabled={busy}>
                {busy ? (
                  <>
                    <LoaderCircle className="spin" size={18} /> Preparando
                    conversa…
                  </>
                ) : (
                  <>
                    <WhatsAppIcon width={20} height={20} />
                    Continuar no WhatsApp
                  </>
                )}
              </button>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={zoom} onOpenChange={setZoom}>
        <DialogContent className="image-dialog">
          <DialogTitle className="sr-only">
            {detail && shortName(detail)}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Imagem ampliada do componente
          </DialogDescription>
          <img src={currentImage} alt={detail ? shortName(detail) : ""} />
        </DialogContent>
      </Dialog>
      {viewer && (
        <Suspense
          fallback={
            <div className="pdfv-boot" role="status">
              <LoaderCircle className="spin" size={22} /> Abrindo o catálogo…
            </div>
          }
        >
          <CatalogViewer
            {...viewer}
            products={products}
            onClose={() => setViewer(null)}
            onProduct={(p) => {
              setViewer(null);
              openProduct(p);
            }}
          />
        </Suspense>
      )}
      {loadFinder && (
        <LoadFinder
          products={products}
          start={loadFinder}
          onClose={() => setLoadFinder(null)}
          onProduct={(p, medida) => openProduct(p, medida)}
          onAdd={(p, medida, n) => add(p, medida, n)}
          onHelp={(text) => {
            setLoadFinder(null);
            openContact(text);
          }}
        />
      )}
      {labelItems && (
        <Suspense
          fallback={
            <div className="pdfv-boot" role="status">
              <LoaderCircle className="spin" size={22} /> Preparando a etiqueta…
            </div>
          }
        >
          <LabelMaker
            items={labelItems}
            site={{
              base: location.origin + (import.meta.env.BASE_URL || "/"),
              whatsapp: site.contact.whatsapp,
            }}
            onClose={() => setLabelItems(null)}
          />
        </Suspense>
      )}
      <Dialog open={privacy} onOpenChange={setPrivacy}>
        <DialogContent>
          <DialogTitle>Seus dados, com clareza.</DialogTitle>
          <DialogDescription>
            Como usamos os dados do seu contato.
          </DialogDescription>
          <div className="privacy-copy">
            <p>
              CNPJ, telefone e informações da solicitação ficam registrados para
              apoiar seu atendimento. O contato continua pelo WhatsApp; não há
              envio automático de e-mail nesta versão.
            </p>
            <p>
              A mensagem no WhatsApp só é enviada com sua confirmação no
              aplicativo. Você pode revisar os dados e a seleção antes de
              enviar.
            </p>
            <p>
              Favoritos e a lista de cotação ficam neste dispositivo. O mapa é
              carregado pelo Google. Não há compra, pagamento ou reserva de
              estoque nesta versão.
            </p>
            <p>
              Solicite correção ou exclusão de dados pelo atendimento de
              Joinville. A política definitiva será validada antes do lançamento
              público.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
