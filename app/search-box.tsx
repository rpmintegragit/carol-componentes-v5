"use client";
// Caixa de busca do topo do site (4.5.0): sugestões enquanto digita, com linhas e famílias, peças com o
// trecho encontrado destacado, correção de digitação ("Mostrando resultados para…") e ajuda da equipe
// quando não acha nada. O motor é lib/search.ts, sobre o catálogo que está no ar.
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, ChevronRight, Layers, MessageCircle, Search, Shapes, X } from "lucide-react";
import { Pic } from "./pic";
import type { Product } from "@/lib/catalog";
import { searchEngine, type Group, type Hit, type SearchLine, type Segment } from "@/lib/search";

export function Marked({ parts }: { parts: Segment[] }) {
  return <>{parts.map((p, i) => (p.hl ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))}</>;
}

const MAX_HITS = 6;
const MAX_GROUPS = 3;

type Props = {
  products: Product[];
  lines: SearchLine[];
  synonyms?: string[][];
  query: string;
  onQuery: (q: string) => void;
  onProduct: (p: Product, variant?: string) => void;
  onGroup: (g: Group) => void;
  /** ver todos os resultados no catálogo */
  onBrowse: () => void;
  /** falar com a equipe sobre o que não achou */
  onHelp: (q: string) => void;
  placeholder: string;
  className?: string;
  fieldClassName?: string;
};

type Item = { kind: "grupo"; g: Group } | { kind: "peca"; h: Hit };

export function SearchBox({ products, lines, synonyms, query, onQuery, onProduct, onGroup, onBrowse, onHelp, placeholder, className = "", fieldClassName = "" }: Props) {
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const engine = useMemo(() => searchEngine(products, { lines, synonyms }), [products, lines, synonyms]);
  const q = query.trim();
  const result = useMemo(() => (q ? engine.search(query) : null), [engine, query, q]);
  const groups = (result?.groups || []).slice(0, MAX_GROUPS);
  const hits = (result?.hits || []).slice(0, MAX_HITS);
  const items: Item[] = [...groups.map((g) => ({ kind: "grupo" as const, g })), ...hits.map((h) => ({ kind: "peca" as const, h }))];
  const show = open && !!q;

  useEffect(() => {
    const close = (e: PointerEvent) => { if (!form.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  // item ativo pelo teclado sempre à vista dentro da lista
  useEffect(() => {
    if (active < 0) return;
    list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = (it: Item) => {
    setOpen(false);
    setActive(-1);
    if (it.kind === "grupo") onGroup(it.g);
    else onProduct(it.h.product, it.h.variant);
  };
  const browse = () => { setOpen(false); onBrowse(); };
  const count = (g: Group) => (g.count ? `${g.count} ${g.count === 1 ? "peça" : "peças"}` : "sob consulta");

  return (
    <form
      ref={form}
      className={`sx ${className}`}
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (active >= 0 && items[active]) choose(items[active]);
        else if (q) browse();
        else input.current?.focus();
      }}
    >
      <div className={`sx-field ${fieldClassName}`}>
        <Search size={20} aria-hidden="true" />
        <input
          ref={input}
          aria-label="Buscar componente por nome, código, medida ou material"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={show}
          aria-controls="sx-lista"
          aria-activedescendant={active >= 0 ? `sx-op-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          placeholder={placeholder}
          value={query}
          onFocus={() => { engine.warm(); setOpen(true); }}
          onChange={(e) => { onQuery(e.target.value); setActive(-1); setOpen(true); }}
          onKeyDown={(e) => {
            if (e.key === "Escape") { if (show) { e.preventDefault(); setOpen(false); } else if (query) onQuery(""); }
            if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((i) => (items.length ? (i + 1) % items.length : -1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => (items.length ? (i <= 0 ? items.length - 1 : i - 1) : -1)); }
          }}
        />
        {query && (
          <button type="button" className="sx-clear" aria-label="Limpar a busca" onClick={() => { onQuery(""); setActive(-1); input.current?.focus(); }}>
            <X size={17} />
          </button>
        )}
        <button className="sx-go" aria-label="Ver os resultados no catálogo">
          <ArrowRight size={21} />
        </button>
      </div>
      {show && result && (
        <div className="sx-panel" id="sx-lista" role="listbox" aria-label="Sugestões da busca" ref={list}>
          {result.corrected && (
            <p className="sx-note">
              Mostrando resultados para <strong>{result.corrected}</strong>
            </p>
          )}
          {!result.corrected && result.partial && hits.length > 0 && (
            <p className="sx-note">Nenhuma peça tem todas as palavras. Estas são as mais parecidas.</p>
          )}
          {groups.length > 0 && (
            <div className="sx-section" role="group" aria-label="Linhas e famílias">
              <span className="sx-label">Linhas e famílias</span>
              {groups.map((g, i) => (
                <button
                  type="button"
                  role="option"
                  id={`sx-op-${i}`}
                  data-i={i}
                  aria-selected={active === i}
                  key={g.kind + g.id}
                  className="sx-group"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose({ kind: "grupo", g })}
                >
                  <span className="sx-group-icon" aria-hidden="true">{g.kind === "linha" ? <Layers size={17} /> : <Shapes size={17} />}</span>
                  <span className="sx-group-name"><Marked parts={g.parts} /></span>
                  <small>{g.kind === "linha" ? "Linha" : "Família"} · {count(g)}</small>
                  <ChevronRight size={17} aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
          {hits.length > 0 ? (
            <div className="sx-section" role="group" aria-label="Peças">
              {groups.length > 0 && <span className="sx-label">Peças</span>}
              {hits.map((h, k) => {
                const i = groups.length + k;
                const p = h.product;
                return (
                  <button
                    type="button"
                    role="option"
                    id={`sx-op-${i}`}
                    data-i={i}
                    aria-selected={active === i}
                    key={p.id}
                    className="sx-hit"
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose({ kind: "peca", h })}
                  >
                    <span className="sx-thumb"><Pic src={p.image} alt="" loading="lazy" /></span>
                    <span className="sx-hit-text">
                      <strong><Marked parts={h.name} /></strong>
                      <small>{p.categories[0]?.name}{p.variations.length ? ` · ${p.variations.length} ${p.variations.length === 1 ? "medida" : "medidas"}` : ""}</small>
                      {h.snippet && (
                        <em className="sx-snippet">
                          {h.snippet.label && <b>{h.snippet.label}: </b>}
                          <Marked parts={h.snippet.parts} />
                        </em>
                      )}
                    </span>
                    <ArrowUpRight size={18} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          ) : (
            groups.length === 0 && (
              <div className="sx-empty">
                <p><strong>Nenhuma peça encontrada para “{q}”.</strong> Confira a escrita ou tente o código, a medida ou o material.</p>
                <button type="button" className="sx-help" onClick={() => { setOpen(false); onHelp(q); }}>
                  <MessageCircle size={17} /> Pedir ajuda à equipe
                </button>
              </div>
            )
          )}
          {hits.length === 0 && groups.length > 0 && (
            <p className="sx-note sx-note-end">A linha ainda não tem peças no site. Abra a linha para falar com a equipe.</p>
          )}
          {result.hits.length > 0 && (
            <button type="button" className="sx-all" onClick={browse}>
              <span>{result.hits.length > MAX_HITS ? `Ver todas as ${result.hits.length} peças no catálogo` : "Ver no catálogo"}</span>
              <ChevronRight size={17} />
            </button>
          )}
        </div>
      )}
    </form>
  );
}

/** Nome do produto para os cartões do catálogo, com o que foi buscado destacado. */
export function useSearchMarks(products: Product[], lines: SearchLine[], query: string, synonyms?: string[][]) {
  const engine = useMemo(() => searchEngine(products, { lines, synonyms }), [products, lines, synonyms]);
  return useMemo(() => {
    if (!query.trim()) return null;
    const r = engine.search(query);
    return { result: r, scores: new Map(r.hits.map((h) => [h.product.id, h.score])), names: new Map(r.hits.map((h) => [h.product.id, h.name])), variants: new Map(r.hits.map((h) => [h.product.id, h.variant])) };
  }, [engine, query]);
}

