// EDFX(): the site's effects (src3/fx), loaded the first time a page asks. Resolves to null when they cannot load, so a
// page always works without them.
window.EDFX = (() => { let p; const at = document.currentScript.dataset.fx, base = document.currentScript.src;
  return () => p ??= import(new URL(at, base).href).catch(() => null); })();
