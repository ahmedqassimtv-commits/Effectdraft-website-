// The site's security policy refuses <style> tags made by scripts, and some effect libraries draw one. Instead of
// loosening the policy, every <style> they ask for becomes a constructed style sheet: same rules, same look.
import { useLayoutEffect } from 'react';
import * as real from 'react/jsx-runtime-real';

const sheets = new Map(); // text → { sheet, users }
function Sheet({ children, dangerouslySetInnerHTML }) {
  const css = dangerouslySetInnerHTML ? dangerouslySetInnerHTML.__html : [].concat(children).join('');
  useLayoutEffect(() => {
    let s = sheets.get(css);
    if (!s) { s = { sheet: new CSSStyleSheet(), users: 0 }; s.sheet.replaceSync(css); sheets.set(css, s); }
    if (!s.users++) document.adoptedStyleSheets = [...document.adoptedStyleSheets, s.sheet];
    return () => { if (!--s.users) document.adoptedStyleSheets = document.adoptedStyleSheets.filter(x => x !== s.sheet); };
  }, [css]);
  return null;
}
const swap = make => (type, props, key) => make(type === 'style' ? Sheet : type, props, key);
export const Fragment = real.Fragment, jsx = swap(real.jsx), jsxs = swap(real.jsxs);
