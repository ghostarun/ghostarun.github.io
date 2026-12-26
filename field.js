// One field of points that becomes a different subject in each scene.
// Raw WebGL, no libraries. Without WebGL the page keeps the still render.
(() => {
  const journey = document.querySelector('.journey');
  const stage = journey.querySelector('.stage');
  const canvas = document.getElementById('field');
  const img = document.getElementById('render');
  const scenes = [...journey.querySelectorAll('.scene')];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return;

  const N = innerWidth < 860 ? 13000 : 24000;
  const ICE = [0.8, 0.95, 0.94];
  const DIM = [0.2, 0.47, 0.43];
  const GOLD = [1, 0.69, 0.16];
  const CORAL = [1, 0.42, 0.3];
  const { PI, sin, cos, sqrt, random, min, max, abs, hypot } = Math;
  const TAU = PI * 2;
  const rnd = (a, b) => a + random() * (b - a);
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
  const smooth = (v) => v * v * (3 - 2 * v);

  // A cloud is N points: position, colour, and `order` (when it appears; 2 = swings on the cable).
  function cloud(sample) {
    const data = new Float32Array(N * 7);
    for (let i = 0; i < N; i++) {
      const [x, y, z, c, order = 0] = sample(i / N);
      data.set([x, y, z, c[0], c[1], c[2], order], i * 7);
    }
    return data;
  }
  const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  // Scene 1: sample the DentoBot render by brightness.
  function renderCloud() {
    const w = 336, h = 189;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h).data;
    const cdf = new Float32Array(w * h);
    let sum = 0;
    for (let i = 0; i < w * h; i++) {
      const l = (px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2]) / 765;
      sum += l > 0.13 ? l : 0;
      cdf[i] = sum;
    }
    return cloud(() => {
      const r = random() * sum;
      let lo = 0, hi = cdf.length - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < r) lo = m + 1; else hi = m; }
      const x = lo % w, y = (lo / w) | 0;
      const col = [px[lo * 4] / 255, px[lo * 4 + 1] / 255, px[lo * 4 + 2] / 255];
      // Unit height; the picture is 16:9 wide.
      return [((x + random()) / w - 0.5) * (w / h), 0.5 - (y + random()) / h, 0, col];
    });
  }

  function tube(a, b, r) {
    const t = random(), q = random() * TAU;
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = hypot(...d) || 1;
    const u = [d[0] / l, d[1] / l, d[2] / l];
    const s = abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let v = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]];
    const vl = hypot(...v); v = v.map((k) => k / vl);
    const w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    return [0, 1, 2].map((k) => a[k] + d[k] * t + r * (cos(q) * v[k] + sin(q) * w[k]));
  }
  function ball(c, r) {
    const z = rnd(-1, 1), q = random() * TAU, s = sqrt(1 - z * z);
    return [c[0] + r * s * cos(q), c[1] + r * z, c[2] + r * s * sin(q)];
  }

  // Scene 2: an arm holding an ultrasound probe on a curved body.
  function scanCloud() {
    const J = [[-0.95, -0.85, 0], [-0.95, -0.35, 0], [-0.62, 0.72, 0], [0.38, 0.62, 0], [0.42, 0.2, 0], [0.42, -0.1, 0]];
    const skin = (x, z) => -0.62 + 0.42 * sqrt(max(0, 1 - (z / 0.85) ** 2)) - 0.1 * (x - 0.4) ** 2;
    return cloud(() => {
      const r = random();
      if (r < 0.36) {
        const x = rnd(-0.55, 1.35), z = rnd(-0.84, 0.84);
        const near = clamp(1 - hypot(x - 0.42, z) / 0.5);
        return [x, skin(x, z), z, lerp3(DIM, CORAL, near * 0.75)];
      }
      if (r < 0.46) { // the ultrasound fan under the probe
        const a = rnd(-0.42, 0.42), d = sqrt(random()) * 0.62;
        const band = 0.45 + 0.55 * abs(sin(d * 38 + a * 5));
        return [0.42 + sin(a) * d, -0.2 - cos(a) * d, 0, shade(GOLD, band)];
      }
      if (r < 0.62) { const k = (random() * 5) | 0; return [...ball(J[k], k < 3 ? 0.15 : 0.1), shade(ICE, 0.9)]; }
      if (r < 0.66) return [-0.95 + rnd(-0.26, 0.26), -0.9, rnd(-0.26, 0.26), DIM];
      if (r < 0.72) return [...tube([0.42, -0.02, 0], [0.42, -0.2, 0], 0.07), GOLD];
      const k = (random() * 5) | 0;
      return [...tube(J[k], J[k + 1], k < 3 ? 0.085 : 0.06), shade(ICE, 0.65)];
    });
  }

  // Scene 3: a goal-biased RRT in a unit box. This is the real algorithm, not an animation.
  function growTree() {
    for (let attempt = 0; attempt < 30; attempt++) {
      const start = [-0.95, -0.7, -0.6], goal = [0.95, 0.7, 0.6];
      const obs = [];
      while (obs.length < 7) {
        const o = [rnd(-0.75, 0.75), rnd(-0.65, 0.65), rnd(-0.6, 0.6), rnd(0.2, 0.36)];
        if ([start, goal].every((p) => hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) > o[3] + 0.15)) obs.push(o);
      }
      const hit = (a, b) => obs.some((o) => {
        for (let t = 0; t <= 1; t += 0.25) {
          if (hypot(a[0] + (b[0] - a[0]) * t - o[0], a[1] + (b[1] - a[1]) * t - o[1], a[2] + (b[2] - a[2]) * t - o[2]) < o[3] + 0.02) return true;
        }
        return false;
      });
      const nodes = [{ p: start, up: -1 }];
      for (let i = 0; i < 5000; i++) {
        const q = random() < 0.04 ? goal : [rnd(-1, 1), rnd(-0.85, 0.85), rnd(-0.8, 0.8)];
        let best = 0, bd = 9;
        nodes.forEach((n, k) => { const d = hypot(q[0] - n.p[0], q[1] - n.p[1], q[2] - n.p[2]); if (d < bd) { bd = d; best = k; } });
        const from = nodes[best].p, s = min(1, 0.09 / bd);
        const p = [0, 1, 2].map((k) => from[k] + (q[k] - from[k]) * s);
        if (hit(from, p)) continue;
        nodes.push({ p, up: best });
        if (hypot(p[0] - goal[0], p[1] - goal[1], p[2] - goal[2]) < 0.09 && !hit(p, goal)) {
          nodes.push({ p: goal, up: nodes.length - 1 });
          const path = [];
          for (let k = nodes.length - 1; k >= 0; k = nodes[k].up) path.unshift(k);
          return { nodes, path, obs, start, goal };
        }
      }
    }
    return null;
  }
  function planCloud(tree) {
    const { nodes, path, obs, start, goal } = tree;
    const out = document.getElementById('plan-out');
    out.textContent = `Reached the goal with ${nodes.length} nodes. The path uses ${path.length}.`;
    const seg = (a, b, w) => { const t = random(); return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t + rnd(-w, w)); };
    return cloud(() => {
      const r = random();
      if (r < 0.3) { const o = obs[(random() * obs.length) | 0]; return [...ball(o, o[3]), DIM]; }
      if (r < 0.48) { const k = 1 + ((random() * (path.length - 1)) | 0); return [...seg(nodes[path[k - 1]].p, nodes[path[k]].p, 0.008), GOLD, 0.82 + (0.18 * k) / path.length]; }
      if (r < 0.52) return [...ball(random() < 0.5 ? start : goal, 0.05), GOLD];
      const k = 1 + ((random() * (nodes.length - 1)) | 0);
      return [...seg(nodes[nodes[k].up].p, nodes[k].p, 0.002), shade(ICE, 0.85), (0.8 * k) / nodes.length];
    });
  }

  // Scene 4: a gopuram, and the ring of cameras that would photograph it.
  function towerCloud() {
    const paint = [[0.95, 0.5, 0.36], [0.98, 0.76, 0.36], [0.36, 0.78, 0.72], [0.93, 0.56, 0.66], [0.86, 0.93, 0.9]];
    const TIERS = 7;
    const cams = Array.from({ length: 9 }, (_, i) => {
      const a = -0.35 + (i / 8) * (PI + 0.7);
      return [cos(a) * 1.35, -0.45 + 0.12 * sin(i * 2.1), sin(a) * 1.35];
    });
    return cloud(() => {
      const r = random();
      if (r < 0.1) { // camera frustums, aimed at the tower
        const c = cams[(random() * 9) | 0];
        const f = [-c[0], 0.35, -c[2]], l = hypot(...f), d = f.map((k) => k / l);
        const side = [-d[2], 0, d[0]], sl = hypot(...side), s = side.map((k) => k / sl);
        const corner = (u, v) => [c[0] + d[0] * 0.2 + s[0] * u, c[1] + d[1] * 0.2 + v, c[2] + d[2] * 0.2 + s[2] * u];
        const C = [corner(-0.1, 0.07), corner(0.1, 0.07), corner(0.1, -0.07), corner(-0.1, -0.07)];
        const k = (random() * 8) | 0, a = k < 4 ? c : C[k - 4], b = k < 4 ? C[k] : C[(k - 3) % 4], t = random();
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, GOLD];
      }
      if (r < 0.2) { const a = random() * TAU, q = sqrt(random()) * 1.25; return [cos(a) * q, -0.98, sin(a) * q, shade(DIM, 0.8)]; }
      if (r < 0.27) { // barrel-vault roof with its row of finials
        const x = rnd(-0.27, 0.27);
        if (random() < 0.25) { const k = ((random() * 7) | 0) - 3; return [...ball([k * 0.08, 0.98 + rnd(0, 0.07), 0], 0.015), GOLD]; }
        const a = random() * PI;
        return [x, 0.78 + sin(a) * 0.17, cos(a) * 0.13, paint[1]];
      }
      const k = min(TIERS - 1, (random() ** 1.25 * TIERS) | 0);
      const y0 = -0.98 + k * 0.252, half = 0.62 - k * 0.055, deep = 0.4 - k * 0.043;
      const v = random(), ledge = v > 0.82;
      const grow = ledge ? 1.09 : 1 - v * 0.06;
      const w = half * grow, d = deep * grow;
      let u = rnd(-1, 1), x, z;
      if (random() < w / (w + d)) { x = u * w; z = random() < 0.5 ? d : -d; } else { x = random() < 0.5 ? w : -w; z = u * d; }
      // Niches: pull alternate bays back, and leave a doorway on every tier.
      const bay = ((abs(u) * 6) | 0) % 2;
      if (!ledge && bay) { x *= 0.93; z *= 0.93; }
      const door = !ledge && abs(x) < 0.09 && abs(z) > d * 0.8 && v < 0.7;
      if (door) z *= 0.6;
      const col = ledge ? paint[4] : paint[(k + bay * 2) % 4];
      return [x + rnd(-0.006, 0.006), y0 + v * 0.252, z + rnd(-0.006, 0.006), shade(col, door ? 0.25 : 0.85)];
    });
  }

  // Scene 5: ball, cable, floor and ten rings.
  const PIVOT = [0, 0.95];
  function arenaCloud() {
    return cloud(() => {
      const r = random();
      if (r < 0.24) { // hamster-ball shell: seams over a loose surface
        const p = ball([0, -0.35, 0], 0.27);
        const seam = min(abs(p[0]), abs(p[2]), abs(p[1] + 0.35)) < 0.02;
        return [...p, seam ? GOLD : shade(ICE, 0.7), 2];
      }
      if (r < 0.3) return [rnd(-0.008, 0.008), rnd(-0.08, 0.95), rnd(-0.008, 0.008), GOLD, 2];
      if (r < 0.62) {
        const k = (random() * 10) | 0, a = (k / 10) * TAU, q = random() * TAU, R = 0.17;
        const c = [cos(a) * 1.15, -0.25 + 0.38 * sin(a * 2 + 0.6), sin(a) * 1.15];
        return [c[0] + cos(a) * cos(q) * R + rnd(-0.01, 0.01), c[1] + sin(q) * R, c[2] + sin(a) * cos(q) * R, k % 2 ? CORAL : [0.36, 0.8, 0.74]];
      }
      const a = random() * TAU;
      if (r < 0.7) return [cos(a) * 1.45, -0.95 + rnd(0, 0.12), sin(a) * 1.45, shade(ICE, 0.7)];
      const q = random() < 0.5 ? (((random() * 7) | 0) + 1) * 0.2 : sqrt(random()) * 1.42;
      return [cos(a) * q, -0.95, sin(a) * q, DIM];
    });
  }

  const vs = `
    attribute vec3 pa, pb, ca, cb; attribute float oa, ob, seed;
    uniform mat3 ra, rb; uniform vec4 ta, tb; uniform vec2 view; uniform vec2 grow;
    uniform float mixv, size, swing; varying vec4 c;
    vec3 place(vec3 p, float o, mat3 r, vec4 t) {
      if (o > 1.5) { vec2 d = p.xy - vec2(${PIVOT[0]}.0, ${PIVOT[1]}); float s = sin(swing), k = cos(swing);
        p.xy = vec2(${PIVOT[0]}.0, ${PIVOT[1]}) + vec2(d.x * k - d.y * s, d.x * s + d.y * k); }
      return r * p * t.w + t.xyz;
    }
    float seen(float o, float g) { return o > 1.5 ? 1.0 : smoothstep(o - 0.02, o, g); }
    void main() {
      float m = smoothstep(0.0, 1.0, clamp(mixv * 1.5 - seed * 0.5, 0.0, 1.0));
      vec3 p = mix(place(pa, oa, ra, ta), place(pb, ob, rb, tb), m);
      float burst = sin(m * 3.14159);
      p += burst * 0.35 * vec3(sin(seed * 91.0 + p.y * 3.0), cos(seed * 57.0 + p.x * 3.0), sin(seed * 33.0));
      float depth = 4.0 - p.z;
      gl_Position = vec4(p.xy * 4.0 / view * 2.0, 0.0, depth);
      gl_PointSize = size * (0.75 + seed * 0.6) * 4.0 / depth;
      c = vec4(mix(ca, cb, m), mix(seen(oa, grow.x), seen(ob, grow.y), m) * clamp(1.25 - (depth - 3.0) * 0.32, 0.25, 1.0));
    }`;
  const fs = `
    precision mediump float; varying vec4 c;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.22, d) * c.a * 0.82;
      gl_FragColor = vec4(c.rgb * a, a * 0.45);
    }`;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const U = {};
  for (const n of ['ra', 'rb', 'ta', 'tb', 'view', 'grow', 'mixv', 'size', 'swing']) U[n] = gl.getUniformLocation(prog, n);

  const buffers = {};
  function upload(name, data) {
    buffers[name] ||= gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[name]);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  }
  function bind(name, suffix) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[name]);
    [['p', 3, 0], ['c', 3, 12], ['o', 1, 24]].forEach(([k, n, off]) => {
      const loc = gl.getAttribLocation(prog, k + suffix);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 28, off);
    });
  }

  const VIEW_H = 3.3; // world units visible top to bottom at the origin
  let W = 0, H = 0, dpr = 1, wide = true, tops = [];
  let picture = { x: 0, y: 0, w: 1, h: 1 };
  function measure() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    wide = W > 860;
    dpr = min(devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);
    // The still image and its points share this rectangle, so they line up exactly.
    if (wide) {
      const w = max(W, min((H * 16) / 9, W * 1.06));
      picture = { w, h: (w * 9) / 16, x: W - w * 0.99, y: (H - (w * 9) / 16) / 2 };
    } else {
      const w = max(W * 1.75, 560);
      picture = { w, h: (w * 9) / 16, x: W / 2 - w * 0.665, y: H * 0.94 - (w * 9) / 16 };
    }
    Object.assign(img.style, { left: `${picture.x}px`, top: `${picture.y}px`, width: `${picture.w}px`, height: `${picture.h}px` });
    tops = scenes.map((s) => s.offsetTop);
  }

  let yaw = 0, pitch = 0, vyaw = 0, dragging = null;
  function rotation(name, t) {
    if (name === 'render') return [1, 0, 0, 0, 1, 0, 0, 0, 1];
    const base = { scan: -0.45, plan: 0.5, tower: 0.55, arena: 0.3 }[name];
    const a = base + yaw + (still.matches ? 0 : sin(t * 0.22) * 0.35);
    const b = { scan: 0.2, plan: 0.25, tower: 0.12, arena: 0.42 }[name] + pitch;
    const ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b);
    return [ca, sb * sa, -cb * sa, 0, cb, sb, sa, -sb * ca, cb * ca]; // column-major Rx * Ry
  }
  function placement(name) {
    const vw = (VIEW_H * W) / H;
    if (name === 'render') {
      const cx = picture.x + picture.w / 2, cy = picture.y + picture.h / 2;
      return [(cx / W - 0.5) * vw, (0.5 - cy / H) * VIEW_H, 0, (picture.h / H) * VIEW_H];
    }
    const fit = { scan: 1.02, plan: 1.08, tower: 1.12, arena: 0.9 }[name];
    return wide ? [vw * 0.22, -0.05, 0, min(fit, vw * 0.21 * fit)] : [0, 0.62, 0, min(0.72, vw * 0.4) * fit];
  }

  // Where are we between scenes? Each shape holds while its text is being read.
  function position() {
    const y = scrollY + H * 0.5;
    let i = 0;
    while (i < scenes.length - 1 && y >= tops[i + 1]) i++;
    if (i === scenes.length - 1) return [i, i, 0];
    const t = clamp((y - (tops[i + 1] - H * 0.55)) / (H * 0.55));
    return [i, i + 1, still.matches ? +(t > 0.5) : t];
  }

  let growStart = 0, grown = false, frame = 0, visible = true;
  const names = scenes.map((s) => s.dataset.shape);
  function draw(ms) {
    frame = 0;
    const t = ms / 1000;
    const [i, j, m] = position();
    const A = names[i], B = names[j];
    const onPlan = (A === 'plan' && m < 0.5) || (B === 'plan' && m > 0.35);
    if (onPlan && !grown) { grown = true; growStart = t; }
    const g = still.matches ? 1.1 : grown ? smooth(clamp((t - growStart) / 3)) * 1.1 : 0;
    if (!dragging) { yaw += vyaw; vyaw *= 0.94; }
    bind(A, 'a');
    bind(B, 'b');
    gl.uniformMatrix3fv(U.ra, false, rotation(A, t));
    gl.uniformMatrix3fv(U.rb, false, rotation(B, t));
    gl.uniform4fv(U.ta, placement(A));
    gl.uniform4fv(U.tb, placement(B));
    gl.uniform2f(U.view, (VIEW_H * W) / H, VIEW_H);
    gl.uniform2f(U.grow, A === 'plan' ? g : 1.1, B === 'plan' ? g : 1.1);
    gl.uniform1f(U.mixv, m);
    gl.uniform1f(U.size, dpr * clamp(H / 330, 2.1, 3.2));
    gl.uniform1f(U.swing, still.matches ? 0.45 : sin(t * 1.7) * 0.75);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, N);
    img.style.opacity = i === 0 ? 0.62 * (1 - clamp(m * 3)) : 0;
    if (visible && !still.matches) frame = requestAnimationFrame(draw);
  }
  const wake = () => { if (!frame && visible) frame = requestAnimationFrame(draw); };

  function replan() {
    const tree = growTree();
    if (!tree) return;
    upload('plan', planCloud(tree));
    grown = false;
    wake();
  }

  stage.addEventListener('pointerdown', (e) => {
    dragging = [e.clientX, e.clientY];
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    vyaw = (e.clientX - dragging[0]) * 0.006;
    yaw += vyaw;
    if (e.pointerType === 'mouse') pitch = clamp(pitch + (e.clientY - dragging[1]) * 0.004, -0.5, 0.9);
    dragging = [e.clientX, e.clientY];
    wake();
  });
  for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, () => { dragging = null; });

  async function start() {
    await img.decode();
    const seeds = new Float32Array(N).map(random);
    const sb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, sb);
    gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'seed');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 1, gl.FLOAT, false, 0, 0);
    upload('render', renderCloud());
    upload('scan', scanCloud());
    upload('tower', towerCloud());
    upload('arena', arenaCloud());
    const tree = growTree();
    if (!tree) return;
    upload('plan', planCloud(tree));
    document.documentElement.classList.add('has-field');
    const button = document.getElementById('replan');
    button.hidden = false;
    button.addEventListener('click', replan);
    measure();
    new ResizeObserver(() => { measure(); wake(); }).observe(journey);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(journey);
    addEventListener('scroll', wake, { passive: true });
    still.addEventListener('change', wake);
    canvas.addEventListener('webglcontextlost', () => { visible = false; img.style.opacity = 0.62; });
    wake();
  }
  start().catch(() => { /* the still render stays in place */ });
})();
