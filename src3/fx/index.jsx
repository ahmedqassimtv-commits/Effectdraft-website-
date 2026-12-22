// The site's effects. The pages are plain HTML and JavaScript; the effect libraries are React, so each effect is a small
// island that is loaded only on the pages that ask for it (window.EDFX in fx-loader.js) and used exactly as it ships.
//   const fx = await EDFX();  const orb = fx.mount(el, 'orb', { state: 'solving' });  orb.set({ state: 'composing' });  orb.end();
import { useLayoutEffect, useRef, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';

/** An element of the page, moved inside an effect that wraps its child. It stays the same element, listeners and all. */
export function Page({ node, className, style }) {
  const box = useRef(null);
  useLayoutEffect(() => { box.current.append(node); }, [node]);
  return <div ref={box} className={className} style={style} />;
}
const PARTS = {
  orb: lazy(() => import('thinking-orbs').then(m => ({ default: m.ThinkingOrb }))),
  bot: lazy(() => import('bot-avatars').then(m => ({ default: m.BotAvatar }))),
  beam: lazy(() => import('./glow.jsx').then(m => ({ default: m.Beam }))),
  composer: lazy(() => import('./glow.jsx').then(m => ({ default: m.Composer }))),
  agreement: lazy(() => import('./agreement.jsx')),
};
export function mount(el, name, props = {}) {
  const Part = PARTS[name], root = createRoot(el);
  let now = props;
  const draw = () => root.render(<Suspense fallback={null}><Part {...now} /></Suspense>);
  draw();
  return { el, set(more) { now = { ...now, ...more }; draw(); }, end() { root.unmount(); } };
}
export { flushSync };
