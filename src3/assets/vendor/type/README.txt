type.min.mjs + harfbuzz.wasm  HarfBuzz through harfbuzzjs 1.6.4 (MIT) and bidi-js 1.1.0 (MIT), bundled with esbuild:
                              export * as hb from 'harfbuzzjs'; export { default as bidi } from 'bidi-js'
fonts/*.ttf                   the site's own Thmanyah files (assets/fonts/thmanyah/*.woff2), unpacked, because HarfBuzz reads
                              plain TrueType. Made with fontTools: TTFont(f).flavor = None.
Used by js/foto-type.js. HarfBuzz is also the text engine of Draft Core, so letters join the same way on the desktop.
