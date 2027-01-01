"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Download,
  MapPin,
} from "lucide-react";
import { SearchBox } from "./search-box";
import { HeroBearing } from "./hero-bearing";
import type { Group, SearchLine } from "@/lib/search";
import { shortName, type Product } from "@/lib/catalog";
import { titleLines, defaultHeroPieces, type HeroPiece } from "@/lib/site-settings";

/*
  Hero da V4 no visual da referência das gestoras (29/12/2026): fundo azul-marinho,
  letras brancas e destaques em laranja. As três peças são fotos reais recortadas
  (public/images/hero). Elas trocam de lugar girando em volta do anel: a do alto
  vem para o centro em espiral, a do centro sai para baixo e a de baixo sobe pelo
  arco laranja. Todo o movimento usa transform, opacity e variáveis CSS (app/hero.css).
*/
// As três peças vêm das configurações do site (aba "Peças da abertura" do /admin).
// Sem configuração salva, valem as três originais (lib/site-settings.ts DEFAULT_HERO).

// Ângulo de cada posição em volta do anel (graus, sentido horário a partir das 3 horas).
// Posição 0 = centro, 1 = alto à direita, 2 = embaixo à esquerda.
const SLOT_ANGLE = [0, -34, 147];
const START_ANGLES = [56, 326, 147];
const ROTATE_MS = 6500;

const slotOf = (i: number, active: number) => (i - active + 3) % 3;

/** Novo ângulo acumulado de cada peça: o conjunto gira sempre no mesmo sentido. */
function nextAngles(prev: number[], from: number, to: number) {
  return prev.map((angle, i) => {
    const before = slotOf(i, from);
    const after = slotOf(i, to);
    if (before === after) return angle;
    if (after === 0) return angle + 90; // entra no centro em espiral
    let delta = (((SLOT_ANGLE[after] - angle) % 360) + 360) % 360;
    if (before === 0 && delta > 180) delta -= 360; // sai do centro pelo caminho curto
    return angle + delta;
  });
}

const SWOOSH = "M 800 770 C 1010 700, 1230 650, 1500 470";
const LOW_RUN = "M -60 610 C 160 540, 400 570, 660 720";

const SPARKS = [
  [18, 22, 0],
  [74, 12, 1.4],
  [90, 46, 2.6],
  [62, 84, 0.8],
  [30, 70, 3.2],
  [8, 48, 2],
  [52, 6, 4.1],
  [84, 74, 1.1],
];

export function HeroV4({
  products,
  pieces,
  title,
  text,
  catalogPdf,
  query,
  onQuery,
  onProduct,
  onBrowse,
  menuLines,
  synonyms,
  onGroup,
  onHelp,
}: {
  products: Product[];
  pieces: HeroPiece[];
  title: string;
  text: string;
  catalogPdf: string;
  query: string;
  onQuery: (s: string) => void;
  onProduct: (p: Product, variant?: string) => void;
  onBrowse: () => void;
  /** linhas do menu (a busca sugere linha e família) */
  menuLines: SearchLine[];
  synonyms?: string[][];
  onGroup: (g: Group) => void;
  onHelp: (q: string) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const visible = useRef(true),
    [still, setStill] = useState(false);

  // Movimento reduzido: sem troca automática, sem parallax.
  useEffect(() => {
    const m = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setStill(m.matches);
    sync();
    m.addEventListener("change", sync);
    return () => m.removeEventListener("change", sync);
  }, []);


  // Animações paradas quando o hero sai da tela (economiza bateria e deixa a rolagem leve).
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      ([e]) => {
        visible.current = e.isIntersecting;
        el.toggleAttribute("data-paused", !e.isIntersecting);
      },
      { rootMargin: "80px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Rolagem: as camadas andam em velocidades diferentes (profundidade).
  useEffect(() => {
    const el = ref.current;
    if (!el || still) return;
    let frame = 0;
    const tick = () => {
      frame = 0;
      if (!visible.current) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty(
        "--sy",
        Math.min(1, Math.max(0, -r.top / Math.max(1, r.height))).toFixed(4),
      );
    };
    const run = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };
    run();
    window.addEventListener("scroll", run, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", run);
    };
  }, [still]);

  // Parallax com o mouse, suavizado quadro a quadro (só mouse; toque não tem).
  useEffect(() => {
    const el = ref.current;
    if (!el || still || !matchMedia("(pointer: fine)").matches) return;
    let tx = 0,
      ty = 0,
      x = 0,
      y = 0,
      raf = 0,
      box = el.getBoundingClientRect();
    const loop = () => {
      x += (tx - x) * 0.075;
      y += (ty - y) * 0.075;
      el.style.setProperty("--mx", x.toFixed(4));
      el.style.setProperty("--my", y.toFixed(4));
      raf =
        Math.abs(tx - x) + Math.abs(ty - y) > 0.0008
          ? requestAnimationFrame(loop)
          : 0;
    };
    const start = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const enter = () => {
      box = el.getBoundingClientRect();
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = Math.max(-1, Math.min(1, ((e.clientX - box.left) / box.width) * 2 - 1));
      ty = Math.max(-1, Math.min(1, ((e.clientY - box.top) / box.height) * 2 - 1));
      start();
    };
    const leave = () => {
      tx = 0;
      ty = 0;
      start();
    };
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    window.addEventListener("scroll", enter, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      window.removeEventListener("scroll", enter);
    };
  }, [still]);

  const lines = titleLines(title);

  return (
    <section
      id="inicio"
      className={`hx${still ? " hx-still" : ""}`}
      ref={ref}
      aria-label="Apresentação"
    >
      <div className="hx-bg" aria-hidden="true">
        <svg
          className="hx-lines"
          viewBox="0 0 1440 720"
          preserveAspectRatio="xMaxYMax slice"
        >
          <defs>
            <linearGradient id="hx-fiber" x1="1" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#8cc4ff" stopOpacity="0" />
              <stop offset=".35" stopColor="#8cc4ff" stopOpacity=".42" />
              <stop offset="1" stopColor="#8cc4ff" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="hx-swoosh" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#f39a16" stopOpacity="0" />
              <stop offset=".35" stopColor="#f08a0c" stopOpacity=".95" />
              <stop offset=".72" stopColor="#ffb238" />
              <stop offset="1" stopColor="#ffd37a" stopOpacity=".9" />
            </linearGradient>
            <linearGradient id="hx-blue" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#5aa8ff" stopOpacity="0" />
              <stop offset=".5" stopColor="#5aa8ff" stopOpacity=".38" />
              <stop offset="1" stopColor="#5aa8ff" stopOpacity="0" />
            </linearGradient>
            <filter id="hx-soft" x="-20%" y="-50%" width="140%" height="200%">
              <feGaussianBlur stdDeviation="12" />
            </filter>
          </defs>
          <g className="hx-fibers" fill="none" stroke="url(#hx-fiber)">
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <path
                key={i}
                d={`M ${1500 - i * 6} ${-20 + i * 18} C ${1290 - i * 14} ${110 + i * 22}, ${1225 + i * 6} ${330 + i * 12}, ${985 + i * 34} 760`}
                strokeWidth={i % 3 === 0 ? 1.4 : 0.8}
              />
            ))}
          </g>
          <g className="hx-swoosh" fill="none" strokeLinecap="round">
            <path
              className="hx-swoosh-glow"
              d={SWOOSH}
              stroke="url(#hx-swoosh)"
              strokeWidth="34"
            />
            <path d={SWOOSH} stroke="url(#hx-swoosh)" strokeWidth="9" />
          </g>
          <g className="hx-low" fill="none" stroke="url(#hx-blue)">
            <path d="M -60 640 C 180 575, 420 610, 690 735" strokeWidth="1.2" />
            <path d="M -60 676 C 210 620, 470 650, 720 760" strokeWidth="0.8" />
            <path d={LOW_RUN} strokeWidth="1" />
          </g>
        </svg>
        {/* brilhos que correm pelas linhas: SVG separado e sem filtro, para não redesenhar o desfoque */}
        <svg
          className="hx-run"
          viewBox="0 0 1440 720"
          preserveAspectRatio="xMaxYMax slice"
        >
          <path d={SWOOSH} stroke="#ffe7b8" strokeWidth="2.4" pathLength="100" />
          <path
            className="hx-low-run"
            d={LOW_RUN}
            stroke="#9fd0ff"
            strokeWidth="1.6"
            pathLength="100"
          />
        </svg>
        <div className="hx-bearing-wrap">
          <HeroBearing hero={ref} still={still} />
        </div>
      </div>

      <div className="container hx-grid">
        <div className="hx-copy">
          <h1 className="hx-title">
            <span className="hx-bar" aria-hidden="true" />
            {lines.map((line, i) => (
              <span className="hx-line" key={i}>
                <span
                  className="hx-line-in"
                  style={{ "--i": i } as CSSProperties}
                >
                  {line.map((part, j) =>
                    part.hl ? (
                      <em className="hx-hl" key={j}>
                        {part.text}
                      </em>
                    ) : (
                      <span key={j}>{part.text}</span>
                    ),
                  )}
                </span>
              </span>
            ))}
          </h1>
          {text && <p className="hx-text hx-in">{text}</p>}
          <SearchBox
            className="hx-search hx-in"
            fieldClassName="hx-field"
            placeholder="Qual peça move o seu projeto?"
            products={products}
            lines={menuLines}
            synonyms={synonyms}
            query={query}
            onQuery={onQuery}
            onProduct={onProduct}
            onGroup={onGroup}
            onBrowse={onBrowse}
            onHelp={onHelp}
          />
          <div className="hx-actions hx-in">
            <button type="button" className="hx-cta" onClick={onBrowse}>
              Explorar componentes <ArrowUpRight size={19} />
            </button>
            <a href={catalogPdf} download className="hx-pdf">
              <Download size={19} /> Catálogo técnico
            </a>
          </div>
          <p className="hx-sign hx-in">
            <MapPin size={16} /> Atendimento próximo. Envio para todo o Brasil.
          </p>
        </div>

        <HeroOrbit
          pieces={pieces}
          products={products}
          still={still}
          visibleRef={visible}
          onProduct={onProduct}
          onBrowse={onBrowse}
        />
      </div>

      <div className="container hx-bottom">
        <span>Peças para quem mantém a indústria em movimento.</span>
        <a href="#catalogo" aria-label="Descer para o catálogo">
          <span>Continue explorando</span>
          <ArrowRight size={18} />
        </a>
      </div>
    </section>
  );
}

type HeroItem = HeroPiece & { p?: Product; k: number };

/**
 * Palco das três peças em volta do anel: usado no topo do site e na prévia do /admin.
 * Imagem que não carregar volta sozinha para a peça original daquela posição.
 */
export function HeroOrbit({
  pieces,
  products,
  still,
  visibleRef,
  onProduct,
  onBrowse,
}: {
  pieces: HeroPiece[];
  products: Product[];
  still: boolean;
  visibleRef?: RefObject<boolean>;
  onProduct: (p: Product) => void;
  onBrowse: () => void;
}) {
  const defaults = useMemo(() => defaultHeroPieces(products), [products]);
  const [failed, setFailed] = useState<string[]>([]);
  const trio: HeroItem[] = [0, 1, 2].map((k) => {
    const own = pieces[k];
    const piece = own && !failed.includes(own.image) ? own : defaults[k];
    return { ...piece, k, p: piece.productId ? products.find((p) => p.id === piece.productId) : undefined };
  });
  const fail = (image: string) => setFailed((f) => (f.includes(image) ? f : [...f, image]));
  const [orbit, setOrbit] = useState({ active: 0, angles: START_ANGLES });
  const paused = useRef(false);
  const go = (to: number) =>
    setOrbit((o) =>
      o.active === to
        ? o
        : { active: to, angles: nextAngles(o.angles, o.active, to) },
    );
  const label = (t: HeroItem) => (t.p ? shortName(t.p) : t.verb);
  const open = (t: HeroItem) => (t.p ? onProduct(t.p) : onBrowse());

  // Troca automática das peças (para com o mouse em cima, foco, aba oculta ou hero fora da tela).
  useEffect(() => {
    if (still) return;
    let t = 0;
    const tick = () => {
      if (paused.current || document.hidden || !(visibleRef?.current ?? true)) {
        t = window.setTimeout(tick, 1200);
        return;
      }
      setOrbit((o) => {
        const to = (o.active + 1) % 3;
        return { active: to, angles: nextAngles(o.angles, o.active, to) };
      });
    };
    t = window.setTimeout(tick, ROTATE_MS);
    return () => clearTimeout(t);
  }, [orbit.active, still]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = trio[orbit.active];
  const occupant = (slot: number) => trio[(orbit.active + slot) % 3];
  return (
    <div
      className="hx-stage"
      aria-label="Componentes em destaque"
      onPointerEnter={() => {
        paused.current = true;
      }}
      onPointerLeave={() => {
        paused.current = false;
      }}
      onFocus={() => {
        paused.current = true;
      }}
      onBlur={() => {
        paused.current = false;
      }}
    >
      <div className="hx-orbit">
        <div className="hx-glow" aria-hidden="true" />
        <div className="hx-ring hx-ring-glow" aria-hidden="true" />
        <div className="hx-ring hx-ring-line" aria-hidden="true" />
        <div className="hx-ring hx-comet" aria-hidden="true" />
        <svg className="hx-dots" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="49" pathLength="360" />
        </svg>
        <div className="hx-sparks" aria-hidden="true">
          {SPARKS.map(([x, y, d], i) => (
            <i
              key={i}
              style={
                { left: `${x}%`, top: `${y}%`, "--d": `${d}s` } as CSSProperties
              }
            />
          ))}
        </div>
        {trio.map((t, i) => {
            const slot = slotOf(i, orbit.active);
            return (
              <button
                type="button"
                key={i}
                className="hx-piece"
                data-slot={slot}
                style={
                  {
                    "--hx-a": `${orbit.angles[i]}deg`,
                    "--km": t.main * t.scale,
                    "--ks": t.sat * t.scale,
                    "--n": i,
                  } as CSSProperties
                }
                onClick={() => (slot === 0 ? open(t) : go(i))}
                aria-label={
                  slot === 0
                    ? `Conhecer ${label(t)}`
                    : `Destacar ${label(t)}`
                }
              >
                <span className="hx-par">
                  <span className="hx-enter">
                    <span className="hx-float">
                      <span className="hx-tilt">
                        <img
                          className="hx-img"
                          src={t.image}
                          decoding="async"
                          onError={() => fail(t.image)}
                          alt=""
                          draggable={false}
                          fetchPriority={i === 0 ? "high" : undefined}
                        />
                      </span>
                    </span>
                  </span>
                </span>
                <span className="hx-hit" style={{ inset: t.hit }} />
              </button>
            );
          })}
        {[1, 2].map((slot) => {
            const t = occupant(slot);
            return (
              <button
                type="button"
                key={slot}
                className="hx-tag"
                data-pos={slot}
                onClick={() => go((orbit.active + slot) % 3)}
                aria-label={`Destacar ${label(t)}`}
              >
                <span className="hx-tag-in" key={t.k}>
                  {t.verb} <ArrowUpRight size={15} />
                </span>
              </button>
            );
          })}
        {current && (
          <button
            type="button"
            className="hx-cap"
            onClick={() => open(current)}
            aria-label={`Conhecer ${label(current)}`}
          >
            <span className="hx-cap-line" aria-hidden="true" />
            <span className="hx-cap-in" key={current.k}>
              <strong>{current.verb}</strong>
              {current.line && <small>{current.line}</small>}
            </span>
            <ArrowUpRight size={20} className="hx-cap-arrow" />
          </button>
        )}
      </div>
    </div>
  );
}
