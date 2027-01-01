"use client";
import { useEffect, useRef, type RefObject } from "react";

/*
  Rolamento do fundo do topo (4.5.0), no lugar da engrenagem: desenho técnico em linhas finas,
  em 3D, com corte mostrando esferas e gaiola, como na referência que o Ramon mandou. É desenhado
  em código (nenhuma imagem de banco nem foto gerada), nas proporções reais de um 6205.

  Movimento com a cinemática de um rolamento de esferas com o anel externo parado:
  · anel interno gira (as linhas dele correm);
  · a gaiola e o conjunto de esferas giram a ~40% da velocidade do anel interno;
  · cada esfera gira em torno do próprio eixo, ~2,3 vezes mais rápido que o anel interno.
  O conjunto balança devagar, inclina com o mouse (profundidade de verdade, não só deslocamento)
  e a rolagem da página acelera o giro. Para quando o topo sai da tela, quando a aba fica oculta e
  com "movimento reduzido" (aí desenha um quadro só, parado).
*/

type V = [number, number, number];
type P = [number, number]; // (r, z) do perfil

// ---------- geometria (raio externo = 1) ----------
const H = 0.2885; // meia largura
const RO = 1, RI = 0.481; // externo e furo
const LO = 0.846, LI = 0.635; // ressaltos dos anéis
const RP = 0.74, RB = 0.153, RG = 0.159; // primitivo, esfera, raio da pista
const BALLS = 9;
const GAMMA = (2 * RB) / (2 * RP);
const CAGE_K = (1 - GAMMA) / 2; // gaiola / anel interno
const SPIN_K = (RP / (2 * RB)) * (1 - GAMMA * GAMMA); // esfera / anel interno
const CUT_A = (-165 * Math.PI) / 180, CUT_B = (-75 * Math.PI) / 180; // janela do corte (no alto, à esquerda, como na referência)

function arc(cr: number, cz: number, r: number, a0: number, a1: number, n: number): P[] {
  const out: P[] = [];
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; out.push([cr + r * Math.cos(a), cz + r * Math.sin(a)]); }
  return out;
}
const zgO = Math.sqrt(RG * RG - (LO - RP) ** 2), zgI = Math.sqrt(RG * RG - (RP - LI) ** 2);
const fO = Math.asin(zgO / RG), fI = Math.asin(zgI / RG);
const C = 0.028; // chanfro
// perfil do anel externo (fechado), em (r, z)
const OUTER: P[] = [
  [LO + 0.018, H], [RO - C, H], [RO, H - C], [RO, -H + C], [RO - C, -H], [LO + 0.018, -H], [LO, -H + 0.018], [LO, -zgO],
  ...arc(RP, 0, RG, -fO, fO, 10).slice(1, -1),
  [LO, zgO], [LO, H - 0.018],
];
// perfil do anel interno (fechado)
const INNER: P[] = [
  [RI + C, H], [LI - 0.018, H], [LI, H - 0.018], [LI, zgI],
  ...arc(RP, 0, RG, Math.PI - fI, Math.PI + fI, 10).slice(1, -1),
  [LI, -zgI], [LI, -H + 0.018], [LI - 0.018, -H], [RI + C, -H], [RI, -H + C], [RI, H - C],
];

// ---------- câmera ----------
function rot(v: V, yaw: number, pitch: number, roll: number): V {
  let [x, y, z] = v;
  // eixo do rolamento = z. Primeiro gira em torno de z (roll), depois inclina (pitch em x), depois yaw (y)
  let c = Math.cos(roll), s = Math.sin(roll);
  [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(pitch); s = Math.sin(pitch);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(yaw); s = Math.sin(yaw);
  [x, z] = [x * c + z * s, -x * s + z * c];
  return [x, y, z];
}

type Frame = { t: number; mx: number; my: number; sy: number };

export function HeroBearing({ hero, still }: { hero: RefObject<HTMLElement | null>; still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = canvas.current;
    const host = hero.current;
    if (!cv || !host) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const fine = matchMedia("(pointer: fine)").matches;
    let W = 0, Hh = 0, S = 0, dpr = 1;
    const resize = () => {
      const r = cv.getBoundingClientRect();
      dpr = Math.min(fine ? 2 : 1.5, window.devicePixelRatio || 1);
      W = Math.max(1, Math.round(r.width * dpr));
      Hh = Math.max(1, Math.round(r.height * dpr));
      cv.width = W; cv.height = Hh;
      S = Math.min(W, Hh) / 2.5;
    };
    resize();
    const ro = "ResizeObserver" in window ? new ResizeObserver(() => { resize(); if (still) draw({ t: 0, mx: 0, my: 0, sy: 0 }); }) : null;
    ro?.observe(cv);

    // camadas de transparência: cada traço cai num balde pela profundidade (6 traços por cor)
    const BUCKETS = 6;
    const paths: Path2D[] = [];
    const strong: Path2D[] = [];
    const cagePaths: Path2D[] = [];
    let faces: { path: Path2D; z: number }[] = [];
    const reset = () => { faces = []; for (let i = 0; i < BUCKETS; i++) { paths[i] = new Path2D(); strong[i] = new Path2D(); cagePaths[i] = new Path2D(); } };
    // arestas do perfil que viram círculo: todas as retas e 3 pontos do miolo da pista
    const keep = (prof: P[], idx: number) => { const a = prof[idx], b = prof[(idx + prof.length - 1) % prof.length]; return Math.abs(a[0] - b[0]) < 1e-6 || Math.abs(a[1] - b[1]) < 1e-6 || idx % 3 === 0; };
    let yaw = 0, pitch = 0, roll = 0;
    const F = 7; // distância da câmera (perspectiva leve)
    const proj = (v: V): [number, number, number] => {
      const [x, y, z] = rot(v, yaw, pitch, roll);
      const k = F / (F + z);
      return [W / 2 + x * S * k, Hh / 2 + y * S * k, z];
    };
    const bucket = (z: number) => Math.max(0, Math.min(BUCKETS - 1, Math.floor(((z + 1.15) / 2.3) * BUCKETS)));
    const seg = (set: Path2D[], a: [number, number, number], b: [number, number, number]) => {
      const p = set[bucket((a[2] + b[2]) / 2)];
      p.moveTo(a[0], a[1]); p.lineTo(b[0], b[1]);
    };
    const inCut = (th: number) => { let a = th; while (a < -Math.PI) a += 2 * Math.PI; while (a > Math.PI) a -= 2 * Math.PI; return a > CUT_A && a < CUT_B; };
    const P3 = (r: number, z: number, th: number): V => [r * Math.cos(th), r * Math.sin(th), z];

    function ring(prof: P[], phase: number, meridians: number, main: number[]) {
      // círculos das arestas, sem a janela do corte; as arestas principais vão para o traço forte
      const N = 110;
      prof.forEach(([r, z], idx) => {
        if (!keep(prof, idx)) return;
        const set = main.includes(idx) ? strong : paths;
        let prev: [number, number, number] | null = null;
        for (let i = 0; i <= N; i++) {
          const th = (i / N) * 2 * Math.PI;
          if (inCut(th)) { prev = null; continue; }
          const cur = proj(P3(r, z, th));
          if (prev) seg(set, prev, cur);
          prev = cur;
        }
      });
      // meridianos (o perfil repetido em volta); no anel interno eles giram com o anel
      for (let k = 0; k < meridians; k++) {
        const th = phase + (k / meridians) * 2 * Math.PI;
        if (inCut(th)) continue;
        let prev = proj(P3(prof[0][0], prof[0][1], th));
        for (let i = 1; i <= prof.length; i++) {
          const [r, z] = prof[i % prof.length];
          const cur = proj(P3(r, z, th));
          seg(paths, prev, cur);
          prev = cur;
        }
      }
      // faces do corte: contorno forte e preenchimento leve (a seção do anel, como no desenho técnico)
      for (const th of [CUT_A, CUT_B]) {
        const pts = prof.map(([r, z]) => proj(P3(r, z, th)));
        const face = new Path2D();
        pts.forEach((pt, i) => (i ? face.lineTo(pt[0], pt[1]) : face.moveTo(pt[0], pt[1])));
        face.closePath();
        faces.push({ path: face, z: pts.reduce((a, pt) => a + pt[2], 0) / pts.length });
        for (let i = 0; i < pts.length; i++) seg(strong, pts[i], pts[(i + 1) % pts.length]);
      }
    }

    type Ball = { x: number; y: number; r: number; z: number; spin: number; th: number };
    function draw({ t, mx, my, sy }: Frame) {
      ctx!.clearRect(0, 0, W, Hh);
      reset();
      const wi = (2 * Math.PI) / 9; // anel interno: 1 volta a cada 9 s
      const inner = wi * t + sy * Math.PI * 1.4;
      const cage = inner * CAGE_K;
      const spin = -inner * SPIN_K;
      yaw = (-24 + 4 * Math.sin((t * 2 * Math.PI) / 22) + mx * 7) * (Math.PI / 180);
      pitch = (40 + 3 * Math.sin((t * 2 * Math.PI) / 31) + my * 5 - sy * 8) * (Math.PI / 180);
      roll = (-18 * Math.PI) / 180;
      // arestas principais: superfície externa e faces (anel externo); furo e faces (anel interno)
      ring(OUTER, 0.13, 36, [1, 2, 3, 4, 7, OUTER.length - 2]);
      ring(INNER, inner, 30, [0, 1, INNER.length - 1, INNER.length - 2, INNER.length - 3, INNER.length - 4]);
      // gaiola: duas metades onduladas em volta das esferas, com rebites entre elas
      const step = (2 * Math.PI) / BALLS;
      const pocket = Math.asin((RB * 1.12) / RP);
      for (const sgn of [1, -1]) for (const dr of [-0.03, 0.03]) {
        let prev: [number, number, number] | null = null;
        for (let i = 0; i <= 360; i++) {
          const th = (i / 360) * 2 * Math.PI;
          const rel = ((((th - cage) % step) + step) % step) - step / 2; // distância angular ao centro da esfera
          const flat = RB * 0.28;
          const zz = Math.abs(rel) < pocket ? Math.max(flat, Math.sqrt(Math.max(0, (RB * 1.12) ** 2 - (RP * rel) ** 2)) * 0.98) : flat;
          const cur = proj(P3(RP + dr, sgn * zz, th));
          if (prev) seg(cagePaths, prev, cur);
          prev = cur;
        }
      }
      const rivets: [number, number, number][] = [];
      for (let j = 0; j < BALLS; j++) for (const sgn of [1, -1]) rivets.push(proj(P3(RP, sgn * RB * 0.3, cage + j * step + step / 2)));
      // esferas (desenhadas de trás para a frente)
      const balls: Ball[] = [];
      for (let j = 0; j < BALLS; j++) {
        const th = cage + j * step;
        const c = proj(P3(RP, 0, th));
        balls.push({ x: c[0], y: c[1], z: c[2], r: RB * S * (F / (F + c[2])), spin: spin + j * 0.7, th });
      }
      balls.sort((a, b) => b.z - a.z);
      // linhas de trás primeiro
      const colorLine = (a: number) => `rgba(168,208,255,${a.toFixed(3)})`;
      const colorCage = (a: number) => `rgba(255,178,56,${a.toFixed(3)})`;
      ctx!.lineCap = "round";
      ctx!.lineJoin = "round";
      // faces do corte (de trás para a frente), preenchimento bem leve
      faces.sort((a, b) => b.z - a.z);
      for (const f of faces) { ctx!.fillStyle = "rgba(120,180,255,0.085)"; ctx!.fill(f.path); }
      ctx!.lineWidth = Math.max(0.6, 0.75 * dpr);
      for (let i = BUCKETS - 1; i >= 0; i--) {
        const k = 1 - i / (BUCKETS - 1); // 1 = perto
        ctx!.strokeStyle = colorLine(0.05 + 0.25 * k * k);
        ctx!.stroke(paths[i]);
      }
      ctx!.lineWidth = Math.max(0.9, 1.15 * dpr);
      for (let i = BUCKETS - 1; i >= 0; i--) {
        const k = 1 - i / (BUCKETS - 1);
        ctx!.strokeStyle = colorLine(0.16 + 0.6 * k * k);
        ctx!.stroke(strong[i]);
      }
      for (const b of balls) {
        const k = Math.max(0, Math.min(1, 1 - (b.z + 1) / 2));
        const g = ctx!.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.4, b.r * 0.08, b.x, b.y, b.r);
        g.addColorStop(0, `rgba(235,245,255,${(0.42 * k + 0.08).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(120,170,230,${(0.12 * k + 0.03).toFixed(3)})`);
        g.addColorStop(1, "rgba(60,110,190,0)");
        ctx!.fillStyle = g;
        ctx!.beginPath(); ctx!.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx!.fill();
        ctx!.strokeStyle = colorLine(0.14 + 0.5 * k);
        ctx!.lineWidth = Math.max(0.7, 0.85 * dpr);
        ctx!.beginPath(); ctx!.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx!.stroke();
        // meridianos girando: a esfera rola em torno de um eixo paralelo ao do rolamento. Cada
        // meridiano é um círculo que contém o eixo; projetado, vira uma elipse (normal → eixo menor).
        ctx!.strokeStyle = colorLine(0.06 + 0.26 * k);
        const circle = (n: V) => {
          const [nx, ny, nz] = rot(n, yaw, pitch, roll);
          ctx!.beginPath();
          ctx!.ellipse(b.x, b.y, b.r, Math.max(0.4, b.r * Math.abs(nz)), Math.atan2(ny, nx) + Math.PI / 2, 0, Math.PI * 2);
          ctx!.stroke();
        };
        for (let m = 0; m < 3; m++) { const a = b.spin + (m * Math.PI) / 3; circle([Math.cos(a), Math.sin(a), 0]); }
        ctx!.strokeStyle = colorLine(0.05 + 0.18 * k);
        circle([0, 0, 1]); // equador
      }
      ctx!.lineWidth = Math.max(0.9, 1.2 * dpr);
      for (let i = BUCKETS - 1; i >= 0; i--) {
        const k = 1 - i / (BUCKETS - 1);
        ctx!.strokeStyle = colorCage(0.14 + 0.56 * k * k);
        ctx!.stroke(cagePaths[i]);
      }
      ctx!.fillStyle = "rgba(255,200,120,0.55)";
      for (const r of rivets) { ctx!.beginPath(); ctx!.arc(r[0], r[1], Math.max(1, 1.4 * dpr), 0, Math.PI * 2); ctx!.fill(); }
    }

    if (still) { draw({ t: 0, mx: 0, my: 0, sy: 0 }); return () => ro?.disconnect(); }

    let raf = 0, running = true, last = performance.now(), t = 0;
    const minDt = fine ? 0 : 1000 / 30; // celular: 30 quadros por segundo bastam e poupam bateria
    let lastDraw = 0;
    const read = (name: string) => Number(host.style.getPropertyValue(name)) || 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!running) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      t += dt;
      if (now - lastDraw < minDt) return;
      lastDraw = now;
      draw({ t, mx: read("--mx"), my: read("--my"), sy: read("--sy") });
    };
    raf = requestAnimationFrame(loop);
    const io = "IntersectionObserver" in window ? new IntersectionObserver(([e]) => { running = e.isIntersecting && !document.hidden; last = performance.now(); }, { rootMargin: "60px" }) : null;
    io?.observe(cv);
    const vis = () => { running = !document.hidden; last = performance.now(); };
    document.addEventListener("visibilitychange", vis);
    return () => { cancelAnimationFrame(raf); io?.disconnect(); ro?.disconnect(); document.removeEventListener("visibilitychange", vis); };
  }, [hero, still]);
  return <canvas ref={canvas} className="hx-bearing" aria-hidden="true" />;
}
