// The engine motions, written for this site (no libraries):
//  · a liquid trail (a small GPU fluid simulation: advection, divergence, pressure, projection) that follows the
//    pointer or a finger; on the engine screenshot it uncovers the ungraded footage under the FilmDraft Pro grade;
//  · when nobody is moving it, the brush keeps drawing a slow ∞ on its own, so phones see it too;
//  · a tap sends a wave up through the picture that uncovers all of it, then lets it fall back;
//  · on the engine page opening, slow organic contour bands (3D simplex noise) bend around the pointer and the
//    trail fills them in the page's colour; beside the title, the E stands as a lit 2.5D relief.
// Runs only while on screen and never with reduced motion. Without WebGL2 everything stays as it is.
(() => {
'use strict';
if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
const hosts = [...document.querySelectorAll('[data-fluid], .phero[data-noise]')];
if (!hosts.length) return;
const coarse = matchMedia('(pointer: coarse)').matches;

const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const SNOISE = `
vec3 m289(vec3 x){return x - floor(x * (1. / 289.)) * 289.;} vec4 m289(vec4 x){return x - floor(x * (1. / 289.)) * 289.;}
vec4 perm(vec4 x){return m289(((x * 34.) + 1.) * x);} vec4 tis(vec4 r){return 1.79284291400159 - .85373472095314 * r;}
float snoise(vec3 v){
  const vec2 C = vec2(1. / 6., 1. / 3.); const vec4 D = vec4(0., .5, 1., 2.);
  vec3 i = floor(v + dot(v, C.yyy)); vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz); vec3 l = 1. - g; vec3 i1 = min(g.xyz, l.zxy); vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx; vec3 x2 = x0 - i2 + C.yyy; vec3 x3 = x0 - D.yyy; i = m289(i);
  vec4 p = perm(perm(perm(i.z + vec4(0., i1.z, i2.z, 1.)) + i.y + vec4(0., i1.y, i2.y, 1.)) + i.x + vec4(0., i1.x, i2.x, 1.));
  float n_ = .142857142857; vec3 ns = n_ * D.wyz - D.xzx; vec4 j = p - 49. * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z); vec4 y_ = floor(j - 7. * x_); vec4 x = x_ * ns.x + ns.yyyy; vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1. - abs(x) - abs(y); vec4 b0 = vec4(x.xy, y.xy); vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2. + 1.; vec4 s1 = floor(b1) * 2. + 1.; vec4 sh = -step(h, vec4(0.));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy; vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x); vec3 p1 = vec3(a0.zw, h.y); vec3 p2 = vec3(a1.xy, h.z); vec3 p3 = vec3(a1.zw, h.w);
  vec4 nm = tis(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3))); p0 *= nm.x; p1 *= nm.y; p2 *= nm.z; p3 *= nm.w;
  vec4 m = max(.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.); m = m * m;
  return 42. * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}`;
const FS = {
  splat: `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 pt; uniform vec3 v; uniform float r, aspect;
void main(){ vec2 d = uv - pt; d.x *= aspect; float g = exp(-dot(d, d) / r); o = texture(t, uv) + vec4(v * g, 0.); }`,
  advect: `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D vel, src; uniform vec2 px; uniform float dt, keep;
void main(){ vec2 back = uv - dt * texture(vel, uv).xy * px; o = keep * texture(src, back); }`,
  div: `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D vel; uniform vec2 px;
void main(){ float l = texture(vel, uv - vec2(px.x, 0.)).x, r = texture(vel, uv + vec2(px.x, 0.)).x;
  float b = texture(vel, uv - vec2(0., px.y)).y, t = texture(vel, uv + vec2(0., px.y)).y; o = vec4(.5 * (r - l + t - b), 0., 0., 1.); }`,
  press: `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D pr, dv; uniform vec2 px;
void main(){ float l = texture(pr, uv - vec2(px.x, 0.)).x, r = texture(pr, uv + vec2(px.x, 0.)).x;
  float b = texture(pr, uv - vec2(0., px.y)).x, t = texture(pr, uv + vec2(0., px.y)).x; o = vec4((l + r + b + t - texture(dv, uv).x) * .25, 0., 0., 1.); }`,
  grad: `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D pr, vel; uniform vec2 px;
void main(){ float l = texture(pr, uv - vec2(px.x, 0.)).x, r = texture(pr, uv + vec2(px.x, 0.)).x;
  float b = texture(pr, uv - vec2(0., px.y)).x, t = texture(pr, uv + vec2(0., px.y)).x;
  o = vec4(texture(vel, uv).xy - .5 * vec2(r - l, t - b), 0., 1.); }`,
  // two pictures: the trail and the tap wave uncover the second one
  image: `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D dye, a, b; uniform float wave;
void main(){ vec2 st = vec2(uv.x, 1. - uv.y); float m = smoothstep(.06, .32, texture(dye, uv).x);
  float hw = uv.y + sin(uv.x * 3.14159265) * sin(wave * 3.14159265) * .2;
  m = max(m, smoothstep(-.012, .012, hw - (1. - wave)));
  o = mix(texture(a, st), texture(b, st), m); }`,
  // organic contour bands over the page: outlines everywhere, filled in sky where the trail has passed
  noise: `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D dye; uniform float time, reveal, aspect, pace; uniform vec2 mouse; uniform vec3 tint;
${SNOISE}
void main(){
  vec2 q = uv; q.x *= aspect;
  float R = 6.; q.y += (R + R / 3.) * (1. - reveal); q.y /= 1. + R * (1. - reveal);
  vec2 m = mouse; m.x *= aspect;
  float cur = clamp((1. - distance(m, q) * 3.) * pace, -.75, 1.);
  float nd = .5 + snoise(vec3(q, time * .01)) * .5;
  float n = .5 + snoise(vec3(q + cur * .15 + nd * .5, time * .1)) * .5;
  float g = n * 3., f = fract(g), base = step(.5, f);
  float w = fwidth(g) * 1.4, d = min(abs(f - .5), min(f, 1. - f));
  float line = 1. - smoothstep(0., w, d);
  float c = smoothstep(.06, .32, texture(dye, uv).x);
  float al = mix(line * .2, max(mix(.05, .26, base), line * .85), c) * reveal;
  o = vec4(tint * al, al); }`
};
// the 2.5D picture on the engine page: the EffectDraft E as a relief, a 128×128 mesh pushed up by its own depth
// (computed from the mark's shape, with rounded bevels), lit by a sky light and a key light, leaning with the pointer.
// Where the trail or the tap wave passes, it shows what is underneath: the mesh itself, drawn in the apps' colours.
const MARK = `
float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float sdTri(vec2 p, vec2 p0, vec2 p1, vec2 p2){
  vec2 e0 = p1 - p0, e1 = p2 - p1, e2 = p0 - p2, v0 = p - p0, v1 = p - p1, v2 = p - p2;
  vec2 pq0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0., 1.), pq1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0., 1.), pq2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0., 1.);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(pq0, pq0), s * (v0.x * e0.y - v0.y * e0.x)), vec2(dot(pq1, pq1), s * (v1.x * e1.y - v1.y * e1.x))), vec2(dot(pq2, pq2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y); }
float shape(vec2 uv){ vec2 q = vec2(uv.x, 1. - uv.y) * 240.;
  float b = sdBox(q - 120., vec2(116.)) - 4.;
  float w = min(sdTri(q, vec2(250., 56.), vec2(96., 92.), vec2(250., 92.)), sdTri(q, vec2(250., 148.), vec2(96., 184.), vec2(250., 184.)));
  return max(b, -w); }
float height(vec2 uv){ float t = clamp(-shape(uv) / 16., 0., 1.); return 1. - (1. - t) * (1. - t); }`;
FS.reliefV = `#version 300 es
precision highp float; in vec2 g; uniform mat4 mvp, model; uniform float disp; out vec3 nw; out vec2 guv; out float hh;
${MARK}
void main(){ float h = height(g), e = 1. / 128.;
  float hx = height(g + vec2(e, 0.)) - height(g - vec2(e, 0.)), hy = height(g + vec2(0., e)) - height(g - vec2(0., e));
  nw = mat3(model) * normalize(vec3(-hx * disp / (2. * e), -hy * disp / (2. * e), 1.)); guv = g; hh = h;
  gl_Position = mvp * vec4(g - .5, h * disp, 1.); }`;
FS.reliefF = `#version 300 es
precision highp float; in vec3 nw; in vec2 guv; in float hh; out vec4 o;
uniform sampler2D dye; uniform vec2 res; uniform float wave, show;
${MARK}
void main(){
  float s = shape(guv); if (s > 1.) discard;
  float a = (1. - smoothstep(-1., 1., s)) * show;
  vec3 N = normalize(nw), V = vec3(0., 0., 1.), L = normalize(vec3(-.75, .2, .4) * 2. + vec3(0., 0., 1.));
  float hemi = mix(.12, 1., N.y * .5 + .5), dif = max(dot(N, L), 0.), spec = pow(max(dot(N, normalize(L + V)), 0.), 48.);
  vec3 skin = vec3(.84, .85, .88) * (.42 * hemi + .62 * dif) + .5 * spec;
  // underneath: the mesh's own lines and its height contours, coloured across the apps' palette
  float k = clamp(guv.x * .6 + (1. - guv.y) * .4, 0., 1.);
  vec3 pal = k < .33 ? mix(vec3(.941, .639, .29), vec3(.839, .357, 1.), k / .33) : k < .66 ? mix(vec3(.839, .357, 1.), vec3(.224, .788, .839), (k - .33) / .33) : mix(vec3(.224, .788, .839), vec3(.184, .725, .514), (k - .66) / .34);
  vec2 gq = abs(fract(guv * 48.) - .5) / fwidth(guv * 48.); float grid = 1. - min(min(gq.x, gq.y), 1.);
  float c = abs(fract(hh * 6.) - .5) / fwidth(hh * 6.); float cont = 1. - min(c, 1.);
  vec3 inside = vec3(.035, .035, .045) * (.6 + .4 * dif) + pal * max(grid * .55, cont) + pal * .5 * spec;
  float m = smoothstep(.06, .32, texture(dye, gl_FragCoord.xy / res).x);
  float hw = guv.y + sin(guv.x * 3.14159265) * sin(wave * 3.14159265) * .2;
  m = max(m, smoothstep(-.012, .012, hw - (1. - wave)));
  o = vec4(mix(skin, inside, m) * a, a); }`;

hosts.forEach(host => {
  const noise = host.hasAttribute('data-noise');
  // the bands take the page's own colour: white on the site's pages, an app's colour on its page
  const tint = (() => { const c = getComputedStyle(host).getPropertyValue('--acc').trim() || '#f4f4f5', m = c.match(/^#?([0-9a-f]{6})$/i);
    return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255) : [.96, .96, .96]; })();
  const img = noise ? null : host.querySelector('img'); if (!noise && !img) return;
  const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); if (noise) cv.className = 'noise';
  const gl = cv.getContext('webgl2', { alpha: noise, antialias: noise, depth: noise, premultipliedAlpha: true, preserveDrawingBuffer: false });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return;
  gl.getExtension('OES_texture_float_linear');

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const vs = sh(gl.VERTEX_SHADER, VS);
  const prog = {};
  const list = ['splat', 'advect', 'div', 'press', 'grad', noise ? 'noise' : 'image']; if (noise) list.push('relief');
  for (const k of list) {
    const p = gl.createProgram(); gl.attachShader(p, k === 'relief' ? sh(gl.VERTEX_SHADER, FS.reliefV) : vs); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, k === 'relief' ? FS.reliefF : FS[k])); gl.bindAttribLocation(p, 0, k === 'relief' ? 'g' : 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return;
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    prog[k] = { p, u };
  }
  if (noise) host.prepend(cv); else { host.classList.add('fluid'); host.appendChild(cv); }
  const quad = gl.createVertexArray(); gl.bindVertexArray(quad);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  let mesh = null, nIdx = 0;
  if (noise) {
    const N = 128, v = new Float32Array((N + 1) * (N + 1) * 2), ix = new Uint32Array(N * N * 6);
    for (let y = 0, i = 0; y <= N; y++) for (let x = 0; x <= N; x++) { v[i++] = x / N; v[i++] = y / N; }
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = y * (N + 1) + x, b = a + 1, c = a + N + 1, d = c + 1; ix.set([a, b, c, b, d, c], i); i += 6; }
    mesh = gl.createVertexArray(); gl.bindVertexArray(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); nIdx = ix.length;
    gl.bindVertexArray(quad);
  }
  // where the relief sits: beside the title on a wide screen, small in the top corner on a phone
  let box = [0, 0, 0];
  const place = () => {
    const r = host.getBoundingClientRect(), k = W / Math.max(1, r.width), rtl = document.dir === 'rtl', wide = r.width > 900;
    const S = wide ? Math.min(r.width * .3, r.height * .74, 420) : Math.min(r.width * .3, 104);
    const cx = wide ? (rtl ? r.width * .2 : r.width * .8) : (rtl ? S / 2 + 12 : r.width - S / 2 - 12);
    const cy = wide ? r.height * .56 : 118;
    box = [Math.round((cx - S / 2) * k), Math.round((r.height - cy - S / 2) * k), Math.round(S * k)];
  };
  // 4×4 matrices, column-major
  const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let x = 0; for (let k = 0; k < 4; k++) x += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = x; } return o; };
  const rotX = t => new Float32Array([1, 0, 0, 0, 0, Math.cos(t), Math.sin(t), 0, 0, -Math.sin(t), Math.cos(t), 0, 0, 0, 0, 1]);
  const rotY = t => new Float32Array([Math.cos(t), 0, -Math.sin(t), 0, 0, 1, 0, 0, Math.sin(t), 0, Math.cos(t), 0, 0, 0, 0, 1]);
  const persp = (f, n, fa) => { const t = 1 / Math.tan(f / 2); return new Float32Array([t, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]); };
  const move = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);

  let W = 0, H = 0, sw = 0, sh2 = 0, aspect = 1;
  const target = (w, h) => {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(f => gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(f => gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE));
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb };
  };
  const pair = (w, h) => { let a = target(w, h), b = target(w, h); return { get r() { return a; }, get w() { return b; }, swap() { [a, b] = [b, a]; } }; };
  let vel, dye, prs, dvg;
  const size = () => {
    const r = host.getBoundingClientRect(), dpr = Math.min(noise ? 1.5 : 2, devicePixelRatio || 1);
    W = cv.width = Math.max(1, Math.round(r.width * dpr)); H = cv.height = Math.max(1, Math.round(r.height * dpr));
    aspect = r.width / Math.max(1, r.height);
    sw = Math.max(32, Math.round(r.width / 8)); sh2 = Math.max(20, Math.round(r.height / 8));
    vel = pair(sw, sh2); dye = pair(sw, sh2); prs = pair(sw, sh2); dvg = target(sw, sh2);
    if (noise) place();
  };

  const picture = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  const texOf = im => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(f => gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(f => gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE));
    return t;
  };
  let texA = null, texB = null, ready = noise;
  const use = k => { gl.useProgram(prog[k].p); return prog[k].u; };
  const bind = (u, name, tex, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u[name], unit); };
  const draw = (fb, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  const splat = (pair2, pt, v, r) => { const u = use('splat'); bind(u, 't', pair2.r.tex, 0); gl.uniform2f(u.pt, pt[0], pt[1]); gl.uniform3f(u.v, v[0], v[1], v[2]); gl.uniform1f(u.r, r); gl.uniform1f(u.aspect, sw / sh2); draw(pair2.w.fb, sw, sh2); pair2.swap(); };

  // the brush: a real pointer, or after two quiet seconds a slow ∞ drawn on its own
  let pointer = null, last = null, moved = -1e9, phase = Math.random() * 6, auto = null;
  let raf = 0, visible = false, prev = 0, t0 = 0, reveal = 0, pace = 0, mouse = [.5, .5];
  let wave = 0, waveAt = -1;
  const jacobi = coarse ? 8 : 14;
  const step = t => {
    const dt = Math.min(1 / 30, (t - (prev || t)) / 1000 || 1 / 60); prev = t; if (!t0) t0 = t;
    const px = [1 / sw, 1 / sh2];
    let brush = pointer;
    if (!brush || t - moved > 2000) {
      phase += dt * (noise ? .55 : .8);
      const k = Math.min(1, (t - moved - 2000) / 1500);
      const a = [.5 + .34 * Math.sin(phase), .5 + .24 * Math.sin(phase * 2)];
      auto = brush && k < 1 ? [brush[0] + (a[0] - brush[0]) * k, brush[1] + (a[1] - brush[1]) * k] : a;
      brush = auto;
    }
    if (brush && last) {
      const dx = (brush[0] - last[0]) * sw, dy = (brush[1] - last[1]) * sh2, sp = Math.hypot(dx, dy);
      if (sp > .001) {
        splat(vel, brush, [dx * 9, dy * 9, 0], .0022);
        splat(dye, brush, [Math.min(1.4, .25 + sp * .4), 0, 0], noise ? .006 : .0032);
      }
      pace += (Math.min(1, sp * .35) - pace) * .06;
    }
    last = brush && [...brush];
    if (brush) { mouse[0] += (brush[0] - mouse[0]) * .1; mouse[1] += (brush[1] - mouse[1]) * .1; }
    let u = use('advect'); bind(u, 'vel', vel.r.tex, 0); bind(u, 'src', vel.r.tex, 1); gl.uniform2fv(u.px, px); gl.uniform1f(u.dt, dt * 60); gl.uniform1f(u.keep, .985); draw(vel.w.fb, sw, sh2); vel.swap();
    u = use('advect'); bind(u, 'vel', vel.r.tex, 0); bind(u, 'src', dye.r.tex, 1); gl.uniform2fv(u.px, px); gl.uniform1f(u.dt, dt * 60); gl.uniform1f(u.keep, noise ? .98 : .986); draw(dye.w.fb, sw, sh2); dye.swap();
    u = use('div'); bind(u, 'vel', vel.r.tex, 0); gl.uniform2fv(u.px, px); draw(dvg.fb, sw, sh2);
    for (let i = 0; i < jacobi; i++) { u = use('press'); bind(u, 'pr', prs.r.tex, 0); bind(u, 'dv', dvg.tex, 1); gl.uniform2fv(u.px, px); draw(prs.w.fb, sw, sh2); prs.swap(); }
    u = use('grad'); bind(u, 'pr', prs.r.tex, 0); bind(u, 'vel', vel.r.tex, 1); gl.uniform2fv(u.px, px); draw(vel.w.fb, sw, sh2); vel.swap();
    if (noise) {
      reveal = Math.min(1, (t - t0) / 2600); const e = 1 - Math.pow(1 - reveal, 3);
      u = use('noise'); bind(u, 'dye', dye.r.tex, 0); gl.uniform1f(u.time, t / 1000); gl.uniform1f(u.reveal, e); gl.uniform1f(u.aspect, aspect); gl.uniform1f(u.pace, .4 + pace); gl.uniform2f(u.mouse, mouse[0], mouse[1]); gl.uniform3fv(u.tint, tint);
      draw(null, W, H);
      // the relief, leaning toward the eased pointer (or the ∞ when nobody moves it)
      const show = Math.min(1, Math.max(0, (t - t0 - 500) / 1400)), se = 1 - Math.pow(1 - show, 3);
      const ry = (mouse[0] - .5) * .9, rx = -(mouse[1] - .5) * .7 + (1 - se) * .9;
      const model = mul(move(0, Math.sin(t / 1400) * .015, 0), mul(rotY(ry), rotX(rx)));
      const mvp = mul(persp(.62, .1, 10), mul(move(0, 0, -2.05), model));
      gl.bindVertexArray(mesh); gl.viewport(box[0], box[1], box[2], box[2]);
      gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      u = use('relief'); gl.uniformMatrix4fv(u.mvp, false, mvp); gl.uniformMatrix4fv(u.model, false, model); gl.uniform1f(u.disp, .09);
      bind(u, 'dye', dye.r.tex, 0); gl.uniform2f(u.res, W, H); gl.uniform1f(u.show, se);
      if (waveAt >= 0) { const s2 = (t - waveAt) / 1000; wave = s2 < 1.1 ? ease(s2 / 1.1) : s2 < 1.9 ? 1 : s2 < 3 ? 1 - ease((s2 - 1.9) / 1.1) : (waveAt = -1, 0); }
      gl.uniform1f(u.wave, wave);
      gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_INT, 0);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(quad);
    } else {
      if (waveAt >= 0) { const s = (t - waveAt) / 1000; wave = s < 1.1 ? ease(s / 1.1) : s < 1.9 ? 1 : s < 3 ? 1 - ease((s - 1.9) / 1.1) : (waveAt = -1, 0); }
      u = use('image'); bind(u, 'dye', dye.r.tex, 0); bind(u, 'a', texA, 1); bind(u, 'b', texB, 2); gl.uniform1f(u.wave, wave); draw(null, W, H);
    }
    raf = requestAnimationFrame(step);
  };
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const wake = () => { if (!raf && visible && ready) { prev = 0; (noise ? cv : host).classList.add('live'); raf = requestAnimationFrame(step); } };
  const sleep = () => { if (raf) cancelAnimationFrame(raf); raf = 0; if (!noise) host.classList.remove('live'); };

  const at = e => { const r = host.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height]; };
  host.addEventListener('pointermove', e => { pointer = at(e); if (!last) last = [...pointer]; moved = performance.now(); wake(); }, { passive: true });
  host.addEventListener('pointerdown', e => { pointer = at(e); last = [...pointer]; moved = performance.now(); wake(); }, { passive: true });
  ['pointerleave', 'pointercancel'].forEach(n => host.addEventListener(n, () => { pointer = null; }));
  host.addEventListener('click', e => { if (e.target.closest('a, button')) return; if (waveAt < 0) { waveAt = performance.now(); wake(); } });
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) wake(); else sleep(); }).observe(host);
  let rz; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { size(); }, 120); }).observe(host);
  size();
  if (!noise) Promise.all([picture(img.currentSrc || img.src), picture(host.dataset.fluid.replace(/\.jpg$/, ((img.currentSrc || '').match(/@[23]x\.jpg$/) || ['.jpg'])[0]))]).then(([a, b]) => {
    if (!a || !b) return; texA = texOf(a); texB = texOf(b); ready = true; wake();
  });
  else wake();
});
})();
