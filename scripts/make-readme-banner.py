#!/usr/bin/env python3
"""Generate docs/readme-banner.svg.

The README header is the EffectDraft mark only — no wordmark, no tagline —
animated exactly like the first thing on effectdraft.com: the wall of app
icons drifts up/down in alternating columns inside the fixed E mark
(no sideways motion), with the same shine sweep every 13 seconds.
Pure SVG/CSS animation, so it moves inside a GitHub README <img>.
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APPS = json.loads(
    open(os.path.join(ROOT, "src3/assets/js/apps.js")).read().split("= ", 1)[1].rstrip().rstrip(";")
)

W, H = 800, 320           # banner / capsule
S = 208.0                 # E mark size, centred
EX, EY = (W - S) / 2, (H - S) / 2
P = S / 3.5               # icon pitch: same density as the site hero (start/3.5)
GAP = 5.0
T = P - GAP               # tile size
ROWS = 6                  # tiles per seamless loop period
PERIOD = ROWS * P


def tile_def(i, a):
    k = T / 1024
    return (
        f'<g id="a{i}"><rect width="{T:.2f}" height="{T:.2f}" rx="{228 * k:.2f}" fill="{a["c"]}"/>'
        f'<rect width="{T:.2f}" height="{T:.2f}" rx="{228 * k:.2f}" fill="none" stroke="#fff" '
        f'stroke-opacity=".12" stroke-width="{8 * k:.2f}"/>'
        f'<path d="{a["d"]}" transform="scale({k:.5f}) translate(256 256) scale(2.1333)" '
        f'fill="#101114" fill-rule="evenodd"/></g>'
    )


# E mark outline: the exact clip polygon the site hero uses.
pts = [(0, 0), (1, 0), (1, .2333), (.4, .3833), (1, .3833),
       (1, .6167), (.4, .7667), (1, .7667), (1, 1), (0, 1)]
mark = "M" + "L".join(f"{EX + x * S:.2f} {EY + y * S:.2f}" for x, y in pts) + "Z"

cols = []
for c in range(4):
    x = EX - 0.25 * P + c * P + GAP / 2
    uses = []
    for r in range(-ROWS, ROWS + 5):
        a = (c * 5 + (r % ROWS) * 3) % len(APPS)
        y = EY - P + r * P + GAP / 2
        uses.append(f'<use href="#a{a}" x="{x:.2f}" y="{y:.2f}"/>')
    # Alternate columns drift opposite ways, each at its own slow speed —
    # the site hero's idle drift (up/down only, never sideways).
    dur = 30 + (c * 7 % 5) * 3
    cls = "down" if c % 2 else "up"
    cols.append(
        f'<g class="col {cls}" style="animation-duration:{dur}s;'
        f'animation-delay:-{c * 7.3:.1f}s">{"".join(uses)}</g>'
    )

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" aria-label="EffectDraft">
  <defs>
    <linearGradient id="edge" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#2A9DF4"/><stop offset=".35" stop-color="#D65BFF"/>
      <stop offset=".7" stop-color="#FF6EC7"/><stop offset="1" stop-color="#F0A34A"/>
    </linearGradient>
    <linearGradient id="shine" x1="0" y1="0" x2="1" y2="0">
      <stop offset=".42" stop-color="#fff" stop-opacity="0"/>
      <stop offset=".5" stop-color="#fff" stop-opacity=".5"/>
      <stop offset=".58" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="mark"><path d="{mark}"/></clipPath>
    {"".join(tile_def(i, a) for i, a in enumerate(APPS))}
  </defs>
  <style>
    .col{{animation-timing-function:linear;animation-iteration-count:infinite;will-change:transform}}
    .up{{animation-name:drift-up}}
    .down{{animation-name:drift-down}}
    @keyframes drift-up{{from{{transform:translateY(0)}}to{{transform:translateY(-{PERIOD:.2f}px)}}}}
    @keyframes drift-down{{from{{transform:translateY(-{PERIOD:.2f}px)}}to{{transform:translateY(0)}}}}
    .sweep{{animation:sweep 13s ease-in-out infinite}}
    @keyframes sweep{{0%{{transform:translateX(-{S * 3:.0f}px) skewX(-12deg)}}12%,100%{{transform:translateX({S * 1.2:.0f}px) skewX(-12deg)}}}}
    @media (prefers-reduced-motion:reduce){{.col,.sweep{{animation:none}}}}
  </style>
  <rect x="6" y="6" width="{W - 12}" height="{H - 12}" rx="{(H - 12) / 2:.0f}" fill="#09090B" stroke="url(#edge)" stroke-width="3"/>
  <g clip-path="url(#mark)">
    <rect x="{EX:.0f}" y="{EY:.0f}" width="{S:.0f}" height="{S:.0f}" fill="#0b0b0d"/>
    {"".join(cols)}
    <rect class="sweep" x="{EX - S:.0f}" y="{EY - 20:.0f}" width="{S * 3:.0f}" height="{S + 40:.0f}" fill="url(#shine)"/>
  </g>
</svg>
'''

out = os.path.join(ROOT, "docs/readme-banner.svg")
open(out, "w").write(svg)
print(out, len(svg), "bytes")
