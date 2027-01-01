'use client';
// O rolamento animado do topo do site (app/hero-bearing.tsx), reaproveitado no admin:
// em destaque na entrada (painel azul ao lado do login) e no cartão de boas-vindas do Início.
// Decorativo (aria-hidden), fica parado com "reduzir movimento" e pausa fora da tela ou com a aba escondida.
import { useEffect, useRef, useState } from 'react';
import { HeroBearing } from './hero-bearing';

function useReducedMotion() {
  const [still, setStill] = useState(false);
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setStill(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return still;
}

export function AdminBearing({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  // Parallax leve com o mouse, igual ao topo do site (toque não tem).
  useEffect(() => {
    const el = ref.current;
    if (!el || still || !matchMedia('(pointer: fine)').matches) return;
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const loop = () => {
      x += (tx - x) * 0.075;
      y += (ty - y) * 0.075;
      el.style.setProperty('--mx', x.toFixed(4));
      el.style.setProperty('--my', y.toFixed(4));
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.0008 ? requestAnimationFrame(loop) : 0;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      tx = Math.max(-1, Math.min(1, (e.clientX / innerWidth) * 2 - 1));
      ty = Math.max(-1, Math.min(1, (e.clientY / innerHeight) * 2 - 1));
      if (!raf) raf = requestAnimationFrame(loop);
    };
    addEventListener('pointermove', move, { passive: true });
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, [still]);
  return (
    <div ref={ref} className={`adm-bearing ${className}`} aria-hidden="true">
      <HeroBearing hero={ref} still={still} />
    </div>
  );
}

// Painel da entrada do admin: rolamento em destaque e a frase da Carol.
export function LoginArt() {
  return (
    <section className="adm-login-art" aria-hidden="true">
      <AdminBearing className="adm-bearing-login" />
      <div className="adm-login-tag">
        <span>Carol Componentes Industriais</span>
        <strong>Conectando <em>peças</em>,<br />soluções e indústrias.</strong>
      </div>
    </section>
  );
}
