/* nattnat.js — night-net style engine. Classic script, exposes window.NN. No dependencies.
   Fields: white shapes drawn in 2D -> GPU gaussian blur -> colour ramp + grain (one shared WebGL2 context).
   Horizon: full-bleed planet-rim shader for hero / closing bands. */
(function () {
  'use strict';
  const NN = {};
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- themes ---------- */
  const THEMES = {
    ice: {
      horizon: [[0,'#04050b'],[.08,'#0a0c22'],[.18,'#1d1a5a'],[.28,'#3b2a9a'],[.36,'#6a4ff0'],[.42,'#9b7dff'],[.47,'#c9b8ff'],[.52,'#eef4ff'],[.57,'#a6d8ff'],[.62,'#5f86d6'],[.7,'#4a67b4'],[.8,'#6a88cc'],[1,'#cfdcf7']],
      heat: [[0,'#000000'],[.12,'#0b0a24'],[.26,'#2d1a7a'],[.38,'#6a3cf0'],[.5,'#a45cff'],[.6,'#7a6cf0'],[.7,'#5c8cff'],[.82,'#7fc4ff'],[.92,'#c8ecff'],[1,'#ffffff']],
      paper: [[0,'#fbfaf7'],[.1,'#efe3f4'],[.22,'#dcb9f0'],[.34,'#b08af0'],[.46,'#7c86fb'],[.58,'#6aa6fb'],[.7,'#a8d6fb'],[.8,'#f1d3f1'],[.9,'#e9f2ff'],[1,'#ffffff']],
      phase: [[0,'#dce6ff'],[.3,'#6f8cff'],[.62,'#8a6cff'],[1,'#c46bff']],
    },
    ember: {
      horizon: [[0,'#04040b'],[.08,'#110c2e'],[.18,'#30207a'],[.28,'#6a1d63'],[.36,'#d8261c'],[.42,'#ff5a22'],[.47,'#ff9a5a'],[.52,'#ffd6b8'],[.57,'#9a8cc0'],[.62,'#5872b8'],[.7,'#4b66ad'],[.8,'#6f8bcb'],[1,'#d0dcf5']],
      heat: [[0,'#07070f'],[.12,'#1c0507'],[.26,'#7a0b0c'],[.38,'#ef3b26'],[.5,'#a63a8e'],[.6,'#6a52e0'],[.7,'#5b84f5'],[.82,'#6fb6ff'],[.92,'#bcdcff'],[1,'#f2f8ff']],
      paper: [[0,'#fbfaf7'],[.1,'#f8e2d6'],[.24,'#f6a983'],[.36,'#ec7a52'],[.48,'#c46ab0'],[.58,'#4f93ee'],[.7,'#9fd0f6'],[.8,'#f3c7d6'],[.9,'#f0ef7a'],[1,'#fbffb0']],
      phase: [[0,'#dfe6fb'],[.25,'#5b84f5'],[.5,'#8b6cf2'],[.75,'#ff7d3a'],[1,'#ef3b26']],
    },
    cobalt: {
      horizon: [[0,'#03060b'],[.08,'#071226'],[.18,'#0b2350'],[.28,'#123a86'],[.36,'#1d5fd0'],[.42,'#3a8cff'],[.47,'#8cc8ff'],[.52,'#f2f8ff'],[.57,'#b9d6f0'],[.62,'#6f8fb4'],[.7,'#4f6c92'],[.8,'#6e88a8'],[1,'#d6e2ee']],
      heat: [[0,'#000000'],[.12,'#050c1c'],[.26,'#0b2a5c'],[.38,'#1452c8'],[.5,'#2f8cff'],[.6,'#4fb0ff'],[.7,'#7fcfff'],[.82,'#b8e6ff'],[.92,'#e2f4ff'],[1,'#ffffff']],
      paper: [[0,'#f6f8fb'],[.1,'#e2eaf5'],[.22,'#bcd0ea'],[.34,'#7fa6de'],[.46,'#3f78d8'],[.58,'#1f56c4'],[.7,'#5f93e6'],[.8,'#c4daf3'],[.9,'#eef4fb'],[1,'#ffffff']],
      phase: [[0,'#dfe8f3'],[.3,'#8fb0d6'],[.62,'#2f8cff'],[1,'#3fd6ff']],
    },
    aurora: {
      horizon: [[0,'#020608'],[.08,'#04141a'],[.18,'#08303a'],[.28,'#0c5a5e'],[.36,'#12a088'],[.42,'#3dffc2'],[.47,'#a8ffe4'],[.52,'#f0fffa'],[.57,'#8fe3e0'],[.62,'#3f8fae'],[.7,'#2f6f92'],[.8,'#4f8fb0'],[1,'#d4eef4']],
      heat: [[0,'#000000'],[.12,'#021418'],[.26,'#05424a'],[.38,'#0fa38a'],[.5,'#3dffc2'],[.6,'#2fb3c9'],[.7,'#3f86d0'],[.82,'#7fc8ff'],[.92,'#d0f2ff'],[1,'#ffffff']],
      paper: [[0,'#fafbf8'],[.1,'#ddf0e9'],[.22,'#a9e6d6'],[.34,'#4fd1b8'],[.46,'#22a9c4'],[.58,'#4f8fe8'],[.7,'#9fdcf2'],[.8,'#d8f7c8'],[.9,'#effff4'],[1,'#ffffff']],
      phase: [[0,'#e0f6f8'],[.35,'#2fb3c9'],[.7,'#1fd6a0'],[1,'#3dffc2']],
    },
  };
  NN.THEMES = THEMES;
  NN.theme = () => THEMES[document.documentElement.dataset.theme] || THEMES.ice;

  function rampTable(ramp) {
    const out = new Uint8Array(768);
    const st = ramp.map(([p, c]) => [p, parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]);
    for (let i = 0; i < 256; i++) {
      const x = i / 255;
      let j = 1;
      while (j < st.length - 1 && x > st[j][0]) j++;
      const a = st[j - 1], b = st[j], t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0] || 1)));
      for (let k = 0; k < 3; k++) out[3 * i + k] = Math.round(a[k + 1] + (b[k + 1] - a[k + 1]) * t);
    }
    return out;
  }
  NN.rampTable = rampTable;
  /** CSS colour at v (0..1) on a ramp (default: theme phase ramp, 0 = settled/cool, 1 = hot). */
  NN.heat = (v, ramp) => {
    const t = rampTable(ramp || NN.theme().phase), i = 3 * Math.round(255 * Math.min(1, Math.max(0, v)));
    return `rgb(${t[i]} ${t[i + 1]} ${t[i + 2]})`;
  };

  /* ---------- formatting ---------- */
  const THIN = ' ';
  NN.int = (n) => Math.round(n).toLocaleString('en-US').replace(/,/g, THIN);
  NN.num = (n, d = 1) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/,/g, THIN);
  NN.short = (s, a = 4, b = 4) => (s.length > a + b + 1 ? s.slice(0, a) + '…' + s.slice(-b) : s);

  /* ---------- render loop: only while on screen and tab visible ---------- */
  NN.loop = function (el, draw, fps = 60) {
    const t0 = performance.now() - 20000 * Math.random();
    draw(reduced() ? 6 : (performance.now() - t0) / 1000);
    if (reduced()) return () => {};
    let raf = 0, last = 0, vis = false;
    const frame = (now) => {
      raf = 0;
      if (now - last > 1000 / fps) { draw((now - t0) / 1000); last = now; }
      if (vis && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => { vis = !!(e && e.isIntersecting); if (vis && !raf) raf = requestAnimationFrame(frame); });
    io.observe(el);
    const onVis = () => { if (!document.hidden && vis && !raf) raf = requestAnimationFrame(frame); };
    document.addEventListener('visibilitychange', onVis);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', onVis); if (raf) cancelAnimationFrame(raf); };
  };

  /* ---------- density field (GPU blur + ramp) ---------- */
  const VERT2 = `#version 300 es
in vec2 aPos; out vec2 vUv;
void main(){ vUv = aPos*.5+.5; gl_Position = vec4(aPos,0.,1.); }`;
  const BLUR = `#version 300 es
precision highp float;
in vec2 vUv; uniform sampler2D uTex; uniform vec2 uDir; uniform float uSigma; out vec4 o;
void main(){
  float acc=0., ws=0.;
  for(int i=-12;i<=12;i++){ float x=float(i)*uSigma/4.; float w=exp(-.5*x*x/(uSigma*uSigma)); acc+=texture(uTex,vUv+uDir*x).r*w; ws+=w; }
  o=vec4(acc/ws,0.,0.,1.);
}`;
  const SHADE = `#version 300 es
precision highp float;
in vec2 vUv; uniform sampler2D uFar,uNear,uRamp; uniform float uSharp,uGain,uGrain,uSeed; out vec4 o;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 uv=vec2(vUv.x,1.-vUv.y);
  float f=texture(uFar,uv).r+texture(uNear,uv).r*uSharp;
  float v=1.-exp(-f*uGain*2.2);
  v=clamp(v+(hash(gl_FragCoord.xy+uSeed*17.)-.5)*uGrain,0.,1.);
  vec3 c=texture(uRamp,vec2(v,.5)).rgb+(hash(gl_FragCoord.yx+uSeed)-.5)/255.;
  o=vec4(c,1.);
}`;
  let GPU;
  function gpu() {
    if (GPU !== undefined) return GPU;
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, premultipliedAlpha: false });
    if (!gl) return (GPU = null);
    const half = !!gl.getExtension('EXT_color_buffer_float');
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = (frag) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT2)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, frag)); gl.bindAttribLocation(p, 0, 'aPos'); gl.linkProgram(p); return p; };
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); GPU = undefined; });
    return (GPU = { gl, canvas, half, tex, blur: prog(BLUR), shade: prog(SHADE), src: tex(), ramp: tex(), rampKey: '', rt: {} });
  }
  function target(g, key, w, h) {
    const gl = g.gl, old = g.rt[key];
    if (old && old.w === w && old.h === h) return old;
    if (old) { gl.deleteTexture(old.tex); gl.deleteFramebuffer(old.fbo); }
    const tex = g.tex();
    if (g.half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return (g.rt[key] = { tex, fbo, w, h });
  }
  function renderGPU(src, out, table, key, soften, sharp, gain, grain, seed) {
    const g = gpu();
    if (!g || g.gl.isContextLost()) return false;
    const gl = g.gl, fw = src.width, fh = src.height, ow = out.width, oh = out.height;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, g.src);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    if (g.rampKey !== key) { gl.bindTexture(gl.TEXTURE_2D, g.ramp); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, 256, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, table); g.rampKey = key; }
    const a = target(g, 'a', fw, fh), b = target(g, 'b', fw, fh), n = target(g, 'n', fw, fh);
    gl.useProgram(g.blur);
    gl.viewport(0, 0, fw, fh);
    gl.uniform1i(gl.getUniformLocation(g.blur, 'uTex'), 0);
    const uDir = gl.getUniformLocation(g.blur, 'uDir'), uSig = gl.getUniformLocation(g.blur, 'uSigma');
    const pass = (from, to, dx, dy, s) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo); gl.bindTexture(gl.TEXTURE_2D, from); gl.uniform2f(uDir, dx / fw, dy / fh); gl.uniform1f(uSig, Math.max(.5, s)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    pass(g.src, a, 1, 0, soften); pass(a.tex, b, 0, 1, soften);
    const s2 = Math.max(.8, soften / 5);
    pass(g.src, a, 1, 0, s2); pass(a.tex, n, 0, 1, s2);
    if (g.canvas.width < ow) g.canvas.width = ow;
    if (g.canvas.height < oh) g.canvas.height = oh;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, ow, oh);
    gl.useProgram(g.shade);
    const u = (k) => gl.getUniformLocation(g.shade, k);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.uniform1i(u('uFar'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, n.tex); gl.uniform1i(u('uNear'), 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, g.ramp); gl.uniform1i(u('uRamp'), 2);
    gl.uniform1f(u('uSharp'), sharp); gl.uniform1f(u('uGain'), gain); gl.uniform1f(u('uGrain'), grain); gl.uniform1f(u('uSeed'), seed % 997);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.activeTexture(gl.TEXTURE0);
    out.getContext('2d').drawImage(g.canvas, 0, g.canvas.height - oh, ow, oh, 0, 0, ow, oh);
    return true;
  }
  function boxBlur(a, w, h, r, t) {
    if (r < 1) return;
    const pass = (s, d, len, count, stride, step) => {
      const inv = 1 / (2 * r + 1);
      for (let f = 0; f < count; f++) {
        const base = f * stride; let acc = 0;
        for (let k = -r; k <= r; k++) acc += s[base + Math.min(len - 1, Math.max(0, k)) * step];
        for (let o = 0; o < len; o++) { d[base + o * step] = acc * inv; acc += s[base + Math.min(len - 1, o + r + 1) * step] - s[base + Math.max(0, o - r) * step]; }
      }
    };
    for (let k = 0; k < 3; k++) { pass(a, t, w, h, w, 1); pass(t, a, h, w, 1, w); }
  }
  /** Density field: draw white shapes into f.g between f.begin() and f.present(). */
  NN.field = function (out, w, h, ramp) {
    const d = document.createElement('canvas');
    d.width = w; d.height = h;
    const g = d.getContext('2d');
    let table = rampTable(ramp), key = JSON.stringify(ramp), cpu = null;
    return {
      g, w, h,
      begin() { g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'; g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'; },
      ramp(r) { table = rampTable(r); key = JSON.stringify(r); },
      present(soften, gain = 1, grain = .02, seed = 0, sharp = .5) {
        if (!cpu) {
          const dpr = Math.min(devicePixelRatio || 1, 2);
          const ow = Math.max(1, Math.round(out.clientWidth * dpr)), oh = Math.max(1, Math.round(out.clientHeight * dpr));
          if (out.width !== ow) out.width = ow;
          if (out.height !== oh) out.height = oh;
          if (renderGPU(d, out, table, key, soften, sharp, gain, 1.4 * grain, seed)) return;
          out.width = w; out.height = h;
          const ctx = out.getContext('2d'), img = ctx.createImageData(w, h), A = new Float32Array(w * h), B = new Float32Array(w * h), T = new Float32Array(w * h);
          cpu = (s, gn, gr, sd, sp) => {
            const px = g.getImageData(0, 0, w, h).data;
            for (let i = 0; i < A.length; i++) B[i] = A[i] = px[4 * i] / 255;
            boxBlur(A, w, h, Math.round(s), T);
            if (sp > 0) { boxBlur(B, w, h, Math.max(1, Math.round(s / 5)), T); for (let i = 0; i < A.length; i++) A[i] += B[i] * sp; }
            let r = (9301 * sd + 49297) % 233280 || 1;
            for (let i = 0; i < A.length; i++) {
              r = (9301 * r + 49297) % 233280;
              const v = (255 * Math.min(1, Math.max(0, 1 - Math.exp(-A[i] * gn * 2.2) + (r / 233280 - .5) * gr))) | 0;
              img.data[4 * i] = table[3 * v]; img.data[4 * i + 1] = table[3 * v + 1]; img.data[4 * i + 2] = table[3 * v + 2]; img.data[4 * i + 3] = 255;
            }
            ctx.putImageData(img, 0, 0);
          };
        }
        cpu(soften, gain, grain, seed, sharp);
      },
    };
  };

  /* ---------- motifs for cards (drawn in a w×h density, w = 128) ---------- */
  const rr = (g, x, y, w, h, r, a) => { g.globalAlpha = a; g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); g.fill(); };
  const dot = (g, x, y, r, a) => { g.globalAlpha = a; g.beginPath(); g.arc(x, y, Math.max(.1, r), 0, 7); g.fill(); };
  const stroke = (g, a, lw, path) => { g.globalAlpha = a; g.lineWidth = lw; g.beginPath(); path(); g.stroke(); };
  const glowLine = (g, path, widths = [40, 16, 4], alphas = [.1, .2, .5]) => widths.forEach((w, i) => stroke(g, alphas[i], w, path));
  const MOTIFS = {
    /** ring of blocks that light in sequence (validators, slots of a window) */
    orbit(g, w, h, t) {
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) * .32;
      stroke(g, .32, R * .6, () => g.arc(cx, cy, R, 0, 7));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + .08 * t, p = Math.max(0, Math.sin(.9 * t - .55 * i));
        g.save(); g.translate(cx + R * Math.cos(a), cy + R * Math.sin(a)); g.rotate(a + Math.PI / 2);
        rr(g, -9, -6, 18, 12, 4.5, .3 + .6 * p); g.restore();
      }
    },
    /** a live bar with columns of bodies above and below (explorer, ledger) */
    bodies(g, w, h, t) {
      const m = h / 2;
      rr(g, w * .12, m - h * .09, w * .76, h * .18, 10, .5 + .2 * (Math.sin(.7 * t) + 1) / 2);
      for (let c = 0; c < 3; c++) for (let r = 0; r < 4; r++) {
        const x = w * (.24 + .26 * c), y = h * (.17 + .075 * r), p = Math.max(0, Math.sin(1.1 * t - .7 * r + 1.3 * c)) * (.55 - .1 * r);
        dot(g, x, m - y, w * (.05 - .007 * r), .32 + p); dot(g, x, m + y, w * (.05 - .007 * r), .32 + p);
      }
      for (let k = 0; k < 6; k++) { dot(g, w * .06, h * (.08 + .17 * k), 3, .38); dot(g, w * .94, h * (.08 + .17 * k), 3, .38); }
    },
    /** a curved horizon drawn as stacked glowing strokes (protocol, papers) */
    rim(g, w, h, t) {
      const pts = [];
      for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push([w * (u * 1.1 - .05), h * (.62 - .36 * u * u) + Math.sin(7 * u + .6 * t) * h * .02]); }
      [[.1, w * .6, h * .22], [.13, w * .3, h * .1], [.2, w * .12, h * .03], [.45, w * .035, 0]].forEach(([a, lw, off]) =>
        stroke(g, a, lw, () => pts.forEach(([x, y], i) => (i ? g.lineTo(x, y + off) : g.moveTo(x, y + off)))));
      rr(g, -w * .1, h * .9, w * 1.2, h * .2, 0, .2);
    },
    /** a single ribbon rising out of the floor (send, transfer, bridge) */
    ribbon(g, w, h, t) {
      const s = w * Math.sin(.5 * t) * .04;
      glowLine(g, () => { g.moveTo(-w * .1, h * .98); g.bezierCurveTo(w * .4, h * .95, w * .78 + s, h * .85, w * .8 + s, h * .08); }, [w * .34, w * .14, w * .035], [.11, .18, .45]);
      stroke(g, .16, w * .5, () => { g.moveTo(-w * .2, h * 1.12); g.quadraticCurveTo(w * .5, h * .92, w * 1.2, h * 1.02); });
    },
    /** lines converging to one point (consensus, agreement) */
    lattice(g, w, h, t) {
      const vx = w * .95 + w * Math.sin(.3 * t) * .05, vy = h * .12;
      for (let k = 0; k < 6; k++) {
        const x = -w * .2 + w * k * .18;
        stroke(g, .16 + (k % 2) * .12, w * (.1 - .008 * k), () => { g.moveTo(x, h * 1.05); g.lineTo(vx, vy); });
        stroke(g, .45, 1.5, () => { g.moveTo(x, h * 1.05); g.lineTo(vx, vy); });
      }
      for (let k = 0; k < 4; k++) { const y = h * (.45 + .16 * k); stroke(g, .22, 7, () => { g.moveTo(-w * .1, y + h * .08); g.lineTo(w * 1.1, y - h * .2); }); }
    },
    /** stacked sine traces (signal, latency, oscilloscope) */
    wave(g, w, h, t) {
      for (let k = 0; k < 5; k++) {
        const y0 = h * (.22 + .14 * k), amp = h * (.05 + .02 * Math.sin(t * .4 + k)), ph = t * (.6 + .1 * k) + k;
        const path = () => { for (let i = 0; i <= 40; i++) { const x = (i / 40) * w * 1.1 - w * .05, y = y0 + Math.sin(i * .35 + ph) * amp * Math.sin((i / 40) * Math.PI); i ? g.lineTo(x, y) : g.moveTo(x, y); } };
        glowLine(g, path, [w * .16, w * .06, 2.4], [.08, .16, k === 2 ? .7 : .4]);
      }
    },
    /** two pillars and a beam crossing them (fault lab, censorship, gates) */
    gate(g, w, h, t) {
      rr(g, w * .12, h * .1, w * .18, h * .8, 8, .55); rr(g, w * .7, h * .1, w * .18, h * .8, 8, .55);
      const y = h * (.5 + .18 * Math.sin(.5 * t));
      glowLine(g, () => { g.moveTo(-w * .1, y); g.lineTo(w * 1.1, y); }, [w * .3, w * .12, 3.2], [.12, .22, .6]);
    },
    /** an orb partly eclipsed, with a halo (privacy, keys, sealed things) */
    core(g, w, h, t) {
      const cx = w / 2, cy = h / 2, s = w * Math.sin(.25 * t) * .04, R = Math.min(w, h) * .34;
      dot(g, cx, cy, R, .75);
      g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; dot(g, cx + R * .24 + s, cy - R * .05, R * .9, 1);
      g.globalCompositeOperation = 'lighter'; g.fillStyle = '#fff';
      stroke(g, .16, R * .5, () => g.arc(cx, cy, R * 1.25, 0, 7));
    },
    /** one source splitting into three branches (proposers, shards, routes) */
    split(g, w, h, t) {
      const l = h * (.28 + .04 * Math.sin(.6 * t)), path = () => {
        g.moveTo(w / 2, h * 1.05); g.lineTo(w / 2, h * .58);
        g.bezierCurveTo(w / 2, h * .38, w * .18, h * .55 - l, w * .14, h * .02);
        g.moveTo(w / 2, h * .58); g.lineTo(w / 2, h * .02);
        g.moveTo(w / 2, h * .58); g.bezierCurveTo(w / 2, h * .38, w * .82, h * .55 - l, w * .86, h * .02);
      };
      glowLine(g, path, [w * .32, w * .13, 3], [.1, .18, .5]);
    },
  };
  NN.MOTIFS = MOTIFS;

  /** Mount a glowing motif in a box: <div class="field" data-motif="orbit"></div> */
  NN.motif = function (box, kind, opts = {}) {
    const canvas = document.createElement('canvas');
    box.appendChild(canvas);
    if (!box.querySelector('.grain')) { const gr = document.createElement('span'); gr.className = 'grain'; box.appendChild(gr); }
    const r = box.getBoundingClientRect();
    const h = Math.max(64, Math.min(320, Math.round((128 * r.height) / Math.max(1, r.width)) || 160));
    const f = NN.field(canvas, 128, h, opts.ramp || NN.theme().heat);
    const draw = MOTIFS[kind] || MOTIFS.orbit;
    return NN.loop(box, (t) => { f.begin(); draw(f.g, 128, h, t); f.present(7.5, opts.gain || .75, .02, Math.floor(24 * t), .7); }, opts.fps || 40);
  };

  /* ---------- horizon shader ---------- */
  const HVERT = 'attribute vec2 aPos;void main(){gl_Position=vec4(aPos,0.,1.);}';
  const HFRAG = `precision highp float;
uniform vec2 uRes; uniform float uScale,uTime,uIntro,uDive,uRimY,uTilt; uniform sampler2D uRamp;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y); }
float fbm(vec2 p){ float v=0.,a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
void main(){
  vec2 p=vec2(gl_FragCoord.x,uRes.y*uScale-gl_FragCoord.y)/uScale;
  float W=uRes.x,H=uRes.y,t=uTime,u=clamp(uIntro,0.,1.);
  float s=clamp(u/.75,0.,1.);
  float settle=1.-exp(-5.5*s)*cos(8.*s);
  float dv=clamp(uDive,0.,1.); dv=dv*dv*(3.-2.*dv);
  float R=max(W*1.0,H*1.1)*(1.+dv*.8);
  float rimY=mix(H*1.25,H*(uRimY-dv*.38),settle);
  vec2 c=vec2(W*(.54+uTilt+.012*sin(t*.05)),rimY+R);
  float d=length(p-c)-R;
  float soft=max(10.,min(W,H)*.022);
  float inside=smoothstep(soft,-soft,d);
  vec2 q=(p-c)/R; float z=sqrt(max(0.,1.-dot(q,q)));
  float lit=clamp(dot(vec3(q.x,-q.y,z),normalize(vec3(-.4,.8,.45))),0.,1.);
  vec2 wp=vec2(q.x*6.+t*.01,q.y*20.);
  float cl=fbm(wp+fbm(wp*.6+t*.008)*2.);
  float surf=.70+.09*lit+(cl-.5)*.10;
  float x=p.x/W;
  float A=mix(.36,.16,smoothstep(0.,1.,x))*(.9+.1*sin(t*.13))*(1.+.5*exp(-pow((u-.4)/.08,2.)));
  float band=H*(.10+.01*sin(t*.21))*(1.+1.6*(1.-smoothstep(0.,.45,u)));
  float air=A*exp(-max(d,0.)/band)*smoothstep(-soft*2.,soft*.5,d);
  vec2 g=(p-vec2(W*.18,H*.05))/(W*.7);
  float sky=.10*exp(-dot(g,g)*2.2)+.03;
  float v=mix(sky*smoothstep(0.,.25,u)+air*smoothstep(.05,.35,u),surf,inside);
  v+=(hash(gl_FragCoord.xy+fract(t)*97.)-.5)*.03;
  gl_FragColor=vec4(texture2D(uRamp,vec2(clamp(v,0.,1.),.5)).rgb+(hash(gl_FragCoord.yx+fract(t*1.3)*37.)-.5)/255.,1.);
}`;
  NN.introStart = 0;
  /** Planet-rim background. opts: { intro: bool, dive: bool, still: seconds, rimY: 0.66, tilt: 0, ramp } */
  NN.horizon = function (box, opts = {}) {
    let canvas = box.querySelector('canvas');
    if (!canvas) { canvas = document.createElement('canvas'); box.prepend(canvas); }
    if (!box.querySelector('.grain')) { const gr = document.createElement('span'); gr.className = 'grain'; box.appendChild(gr); }
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: opts.still !== undefined });
    if (!gl) { box.style.background = 'radial-gradient(120% 80% at 50% 120%, var(--accent) 0 40%, var(--haze) 55%, var(--bg) 75%)'; return () => {}; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, HVERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, HFRAG));
    gl.bindAttribLocation(prog, 0, 'aPos'); gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 256, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, rampTable(opts.ramp || NN.theme().horizon));
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const U = (k) => gl.getUniformLocation(prog, k);
    gl.uniform1i(U('uRamp'), 0); gl.uniform1f(U('uRimY'), opts.rimY ?? .66); gl.uniform1f(U('uTilt'), opts.tilt ?? 0);
    const draw = (time) => {
      const dpr = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
      const pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== pw) canvas.width = pw;
      if (canvas.height !== ph) canvas.height = ph;
      const intro = opts.intro && NN.introStart && !reduced() ? Math.min(1, (performance.now() - NN.introStart) / 3000) : 1;
      const dive = opts.dive && !reduced() ? Math.min(1, Math.max(0, -box.getBoundingClientRect().top / Math.max(1, box.clientHeight))) : 0;
      gl.viewport(0, 0, pw, ph);
      gl.uniform2f(U('uRes'), w, h); gl.uniform1f(U('uScale'), pw / w); gl.uniform1f(U('uTime'), time);
      gl.uniform1f(U('uIntro'), intro); gl.uniform1f(U('uDive'), dive);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    if (opts.still !== undefined) { draw(opts.still); return () => {}; }
    return NN.loop(box, draw, opts.fps || 60);
  };

  /* ---------- roll: glowing column of names, rolls when the current one changes ---------- */
  NN.roll = function (box, words) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    box.appendChild(canvas);
    const live = document.createElement('span'); live.className = 'sr-only'; live.setAttribute('aria-live', 'polite'); box.appendChild(live);
    const st = { i: 0, rolled: -1e9 };
    let stop = () => {};
    const setup = () => {
      stop();
      const r = box.getBoundingClientRect(), w = Math.max(40, Math.round(r.width / 2)), h = Math.max(40, Math.round(r.height / 2)), row = h / 5;
      const ramp = [[0, '#000000'], ...NN.theme().heat.slice(1)];
      const f = NN.field(canvas, w, h, ramp);
      const font = getComputedStyle(document.body).getPropertyValue('--f-sans') || 'sans-serif';
      stop = NN.loop(box, () => {
        const g = f.g; f.begin();
        const gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, '#fff0'); gr.addColorStop(.3, '#ffffff3d'); gr.addColorStop(.7, '#ffffff3d'); gr.addColorStop(1, '#fff0');
        g.fillStyle = gr; g.fillRect(w / 2 - .2 * row, 0, .4 * row, h); g.fillStyle = '#fff';
        g.font = `800 ${1.02 * row}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        const p = 1 - Math.pow(1 - Math.min(1, (performance.now() - st.rolled) / 560), 3), off = (1 - p) * row, smear = (1 - p) * row * .5;
        for (let k = 0; k < 5; k++) {
          const txt = words[(((st.i + k - 2) % words.length) + words.length) % words.length];
          const a = [.9, .42, .2][Math.abs(k - 2)], y = row * (k + .5) + off, n = smear > 1 ? 6 : 1;
          for (let j = 0; j < n; j++) { g.globalAlpha = a / (n > 1 ? .6 * n : 1); g.fillText(txt, w / 2, y + (n > 1 ? (j / (n - 1)) * smear : 0), .98 * w); }
        }
        g.globalAlpha = 1;
        f.present(.09 * row, 1.15, .02, Math.floor(performance.now() / 40), .9);
      });
    };
    setup();
    new ResizeObserver(setup).observe(box);
    return { set(i) { if (i !== st.i) { st.i = i; st.rolled = performance.now(); live.textContent = words[i]; } } };
  };

  /* ---------- ring: n live segments + node groups, on paper ---------- */
  NN.ring = function (fig, get, opts = {}) {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); fig.prepend(canvas);
    let stop = () => {};
    const setup = () => {
      stop();
      const l = Math.max(80, Math.round(.42 * fig.getBoundingClientRect().width));
      const f = NN.field(canvas, l, l, opts.ramp || NN.theme().paper), c = l / 2, R = .28 * l;
      let heat = null;
      stop = NN.loop(fig, (t) => {
        const g = f.g, s = get(), m = s.heats.length;
        if (!heat || heat.length !== m) heat = new Float32Array(m);
        for (let i = 0; i < m; i++) heat[i] += (s.heats[i] - heat[i]) * .12;
        f.begin();
        g.globalAlpha = .2; g.lineWidth = .11 * l; g.beginPath(); g.arc(c, c, R, 0, 7); g.stroke();
        for (let i = 0; i < m; i++) {
          const a = (i / m) * Math.PI * 2 - Math.PI / 2 + .02 * t, pulse = 1 + .12 * Math.sin(.9 * t + 1.7 * i);
          g.save(); g.translate(c + Math.cos(a) * R, c + Math.sin(a) * R); g.rotate(a + Math.PI / 2);
          const bw = ((2 * Math.PI * R) / m) * .6 * pulse, bh = .085 * l;
          rr(g, -bw / 2, -bh / 2, bw, bh, .4 * bh, .25 + .75 * heat[i]); g.restore();
        }
        const groups = s.groups || 3, per = s.per || 4, pts = [];
        for (let gi = 0; gi < groups; gi++) for (let k = 0; k < per; k++) {
          const a = ((gi + (k - (per - 1) / 2) * .17) / groups) * Math.PI * 2 - Math.PI / 2 + .02 * t;
          const rad = R + l * (.1 + .025 * Math.sin(.6 * t + 2 * gi + k)), x = c + Math.cos(a) * rad, y = c + Math.sin(a) * rad, on = s.on === gi;
          pts.push([x, y]); g.save(); g.translate(x, y); g.rotate(a);
          const len = l * (on ? .06 : .04); rr(g, -len, -.02 * l, 2 * len, .04 * l, .02 * l, on ? .95 : .4); g.restore();
        }
        g.globalAlpha = .22; g.lineWidth = .008 * l; g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke(); g.globalAlpha = 1;
        f.present(.026 * l, 1.45, .02, Math.floor(24 * t), .55);
      });
    };
    setup();
    new ResizeObserver(setup).observe(fig);
  };

  /* ---------- timeline: actors with bars, a hatched window, marks (SVG) ---------- */
  /* spec: { span, step, zone:{from,to,label}, rows:[{label,to,tag,late,note}], foot:{label, from, to, marks:[{at,text}]} } (ms) */
  NN.timeline = function (box, spec) {
    const W = Math.max(600, Math.round(box.clientWidth || 860)), L = 96, Rp = 112;
    const x = (ms) => +(L + ((W - L - Rp) * Math.min(spec.span, Math.max(0, ms))) / spec.span).toFixed(1);
    const rowsH = 34 * spec.rows.length, vy = 30 + rowsH + 8, H = vy + 34 + 30, id = 'h' + Math.random().toString(36).slice(2, 7);
    let s = `<svg class="tl" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${spec.aria || 'Timeline'}">`;
    s += `<defs><pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" class="hatch"/></pattern>`;
    s += `<linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="${NN.heat(.75)}" stop-opacity=".08"/><stop offset=".7" stop-color="${NN.heat(.8)}" stop-opacity=".75"/><stop offset="1" stop-color="${NN.heat(1)}"/></linearGradient></defs>`;
    for (let t = 0; t <= spec.span; t += spec.step) s += `<line x1="${x(t)}" x2="${x(t)}" y1="22" y2="${H - 22}" class="grid${spec.strong && spec.strong.includes(t) ? ' strong' : ''}"/><text x="${x(t)}" y="${H - 6}" text-anchor="middle">${t}</text>`;
    if (spec.zone) s += `<rect x="${x(spec.zone.from)}" y="22" width="${x(spec.zone.to) - x(spec.zone.from)}" height="${rowsH + 4}" fill="url(#${id})"/><text x="${x((spec.zone.from + spec.zone.to) / 2)}" y="16" text-anchor="middle" class="label">${spec.zone.label || ''}</text>`;
    spec.rows.forEach((r, i) => {
      const y = 30 + 34 * i;
      s += `<text x="0" y="${y + 14}" class="row">${r.label}</text>`;
      s += `<rect x="${x(0)}" y="${y + 6}" width="${Math.max(0, x(r.to) - x(0))}" height="10" rx="2" fill="url(#${id}g)" opacity="${r.pending ? .45 : 1}"/>`;
      if (!r.pending) s += `<line x1="${x(r.to)}" x2="${x(r.to)}" y1="${y + 1}" y2="${y + 21}" class="mark${r.late ? ' late' : ''}"/><text x="${x(r.to) - 6}" y="${y + 15}" text-anchor="end" class="val">${r.to.toFixed(1)}</text>`;
      if (r.tag !== undefined) s += `<rect x="${x(r.tag)}" y="${y + 4}" width="32" height="14" rx="3" class="tag"/><text x="${x(r.tag) + 16}" y="${y + 14.5}" text-anchor="middle" class="tagtxt">${r.tagText || 'Key'}</text>`;
      if (r.note) s += `<text x="${x(spec.span) - 2}" y="${y + 15}" text-anchor="end" class="label">${r.note}</text>`;
    });
    if (spec.foot) {
      const f = spec.foot;
      s += `<text x="0" y="${vy + 14}" class="row">${f.label}</text>`;
      if (f.from !== undefined && f.to !== undefined) s += `<rect x="${x(f.from)}" y="${vy + 6}" width="${Math.max(2, x(f.to) - x(f.from))}" height="10" rx="2" class="exec"/>`;
      (f.marks || []).forEach((m, k) => { s += `<line x1="${x(m.at)}" x2="${x(m.at)}" y1="${vy + 2}" y2="${vy + 20}" class="mark"/><text x="${k ? x(m.at) + 6 : x(m.at) - 4}" y="${k ? vy + 14 : vy + 31}" text-anchor="${k ? 'start' : 'end'}" class="val">${m.text}</text>`; });
    }
    box.innerHTML = s + '</svg>';
  };

  /** Colour a row of cells by heat: <ol class="lastn"> */
  NN.lastN = function (ol, heats, n) {
    n = n || heats.length;
    if (ol.children.length !== n) { ol.style.setProperty('--n', n); ol.innerHTML = '<li></li>'.repeat(n); }
    const pad = n - heats.length;
    for (let i = 0; i < n; i++) ol.children[i].style.background = i < pad ? '' : NN.heat(heats[i - pad]);
  };

  /* ---------- page behaviour ---------- */
  /** Sets --enter (0..1 as it comes in) and --through (0..1 across the viewport) on every [data-scene]. */
  NN.scenes = function () {
    const els = [...document.querySelectorAll('[data-scene]')];
    if (reduced()) { els.forEach((e) => { e.style.setProperty('--enter', 1); e.style.setProperty('--through', .5); }); return; }
    let raf = 0;
    const run = () => {
      raf = 0;
      const vh = innerHeight;
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (r.bottom < -vh || r.top > 2 * vh) continue;
        el.style.setProperty('--enter', Math.min(1, Math.max(0, (vh - r.top) / (.6 * vh))).toFixed(3));
        el.style.setProperty('--through', Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height))).toFixed(3));
      }
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(run); };
    run(); addEventListener('scroll', req, { passive: true }); addEventListener('resize', req);
  };

  /** Scroll indicator on the right edge with a mark per [data-scene][data-label]. */
  NN.scrollRail = function () {
    if (!matchMedia('(hover: hover) and (pointer: fine) and (min-width: 900px)').matches) return;
    const root = document.documentElement, rail = document.createElement('div');
    rail.className = 'srail'; rail.setAttribute('aria-hidden', 'true');
    rail.innerHTML = '<span class="track"></span><div class="thumb"><span class="label"></span></div>';
    document.body.appendChild(rail);
    const thumb = rail.querySelector('.thumb'), label = rail.querySelector('.label');
    let scenes = [], raf = 0, moving = 0;
    const measure = () => {
      rail.querySelectorAll('.mark').forEach((m) => m.remove());
      scenes = [...document.querySelectorAll('[data-scene][data-label]')];
      const H = root.scrollHeight;
      scenes.forEach((el) => {
        const m = document.createElement('button'); m.className = 'mark'; m.tabIndex = -1; m.title = el.dataset.label;
        m.style.top = (100 * (el.getBoundingClientRect().top + scrollY) / H).toFixed(2) + '%';
        m.addEventListener('pointerdown', (e) => e.stopPropagation());
        m.addEventListener('click', () => el.scrollIntoView({ behavior: 'smooth' }));
        rail.appendChild(m);
      });
    };
    const paint = () => {
      raf = 0;
      const H = root.scrollHeight, vh = innerHeight, rh = rail.clientHeight, size = Math.max(36, (vh / H) * rh);
      thumb.style.height = size.toFixed(1) + 'px';
      thumb.style.transform = `translateY(${((scrollY / Math.max(1, H - vh)) * (rh - size)).toFixed(1)}px)`;
      let cur = null;
      for (const el of scenes) { const b = el.getBoundingClientRect(); if (b.top <= vh / 2 && b.bottom > vh / 2) cur = el; }
      rail.dataset.tone = cur ? cur.dataset.tone || 'accent' : 'plain';
      label.textContent = cur ? cur.dataset.label : '';
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(paint); rail.dataset.moving = ''; clearTimeout(moving); moving = setTimeout(() => delete rail.dataset.moving, 900); }, { passive: true });
    new ResizeObserver(() => { measure(); paint(); }).observe(document.body);
    rail.addEventListener('pointerdown', (e) => {
      const H = root.scrollHeight, rh = rail.clientHeight, ts = thumb.offsetHeight;
      scrollTo({ top: ((e.clientY - rail.getBoundingClientRect().top - ts / 2) / Math.max(1, rh - ts)) * (H - innerHeight), behavior: 'smooth' });
    });
    measure(); paint();
  };

  /** First visit of the session: hero lines rise and the horizon pours in. */
  NN.arrive = function () {
    let seen = false;
    try { seen = sessionStorage.getItem('nn.arrived') === '1'; } catch (e) {}
    if (seen || reduced() || !document.querySelector('[data-arrive]')) return;
    const root = document.documentElement;
    root.dataset.arrive = 'run'; NN.introStart = performance.now();
    setTimeout(() => { delete root.dataset.arrive; try { sessionStorage.setItem('nn.arrived', '1'); } catch (e) {} }, 4400);
  };

  /** <span data-count="30.0" data-digits="1"> counts up once when visible. */
  NN.countUp = function () {
    document.querySelectorAll('[data-count]').forEach((el) => {
      const to = parseFloat(el.dataset.count), d = +(el.dataset.digits || 0);
      el.textContent = NN.num(to, d);
      if (reduced()) return;
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return; io.disconnect();
        const t0 = performance.now();
        const step = (now) => { const p = Math.min(1, (now - t0) / 1200); el.textContent = NN.num(to * (1 - Math.pow(1 - p, 3)), d); if (p < 1) requestAnimationFrame(step); };
        requestAnimationFrame(step);
      });
      io.observe(el);
    });
  };

  /** <button class="copy" data-copy="text"> or data-copy-from="#id" */
  NN.copyButtons = function () {
    document.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-copy],[data-copy-from]');
      if (!b) return;
      const text = b.dataset.copy ?? (document.querySelector(b.dataset.copyFrom) || {}).textContent ?? '';
      try { await navigator.clipboard.writeText(text.trim()); const was = b.textContent; b.dataset.done = ''; b.textContent = 'Copied'; setTimeout(() => { delete b.dataset.done; b.textContent = was; }, 1400); } catch (err) {}
    });
  };

  /** Mobile menu: .menu-btn toggles .sheet */
  NN.menu = function () {
    const btn = document.querySelector('.menu-btn'), sheet = document.querySelector('.sheet');
    if (!btn || !sheet) return;
    const set = (o) => { btn.setAttribute('aria-expanded', o); if (o) sheet.dataset.open = ''; else delete sheet.dataset.open; root.style.overflow = o ? 'hidden' : ''; };
    const root = document.documentElement;
    btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
    sheet.addEventListener('click', (e) => e.target.closest('a') && set(false));
    addEventListener('keydown', (e) => e.key === 'Escape' && set(false));
  };

  /** Code-block tabs that remember the chosen label across the site. */
  NN.codeTabs = function () {
    const pick = (label) => document.querySelectorAll('.codeblock[data-tabs]').forEach((cb) => {
      const tabs = [...cb.querySelectorAll('[role=tab]')], i = tabs.findIndex((t) => t.textContent === label);
      if (i < 0) return;
      tabs.forEach((t, k) => t.setAttribute('aria-selected', k === i));
      cb.querySelectorAll('pre').forEach((p, k) => (p.hidden = k !== i));
    });
    document.addEventListener('click', (e) => { const t = e.target.closest('.codeblock [role=tab]'); if (!t) return; pick(t.textContent); try { localStorage.setItem('nn.tab', t.textContent); } catch (err) {} });
    try { const s = localStorage.getItem('nn.tab'); if (s) pick(s); } catch (e) {}
  };

  /** Wire everything with data attributes. Call once after the DOM is ready. */
  NN.boot = function () {
    NN.arrive();
    document.querySelectorAll('[data-horizon]').forEach((el) => NN.horizon(el, { intro: el.dataset.horizon.includes('intro'), dive: el.dataset.horizon.includes('dive'), rimY: el.dataset.rim ? +el.dataset.rim : undefined }));
    document.querySelectorAll('[data-motif]').forEach((el) => NN.motif(el, el.dataset.motif));
    NN.scenes(); NN.scrollRail(); NN.countUp(); NN.copyButtons(); NN.menu(); NN.codeTabs();
  };

  window.NN = NN;
})();
