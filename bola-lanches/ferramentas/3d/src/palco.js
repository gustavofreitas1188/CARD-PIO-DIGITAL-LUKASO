// Palco 3D do Bola Lanches: o X-Tudo da casa, camada por camada.
// three.js puro, geometria e texturas geradas no próprio navegador (nenhum arquivo externo).
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  BufferGeometry, Float32BufferAttribute, LatheGeometry, CircleGeometry, PlaneGeometry, SphereGeometry, CylinderGeometry,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial,
  HemisphereLight, DirectionalLight, CanvasTexture, SRGBColorSpace, RepeatWrapping,
  Color, Vector2, Vector3, PMREMGenerator, PCFShadowMap, NeutralToneMapping, DoubleSide
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ------------------------------------------------------------------ utilidades */
function semente(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const G3 = new Float32Array([1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1]);
function criarRuido(rnd) {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
  const perm = new Uint8Array(512), m12 = new Uint8Array(512);
  for (let i = 0; i < 512; i++) { perm[i] = p[i & 255]; m12[i] = perm[i] % 12; }
  const F = 1 / 3, G = 1 / 6;
  const canto = (gi, x, y, z) => {
    let t = 0.6 - x * x - y * y - z * z;
    if (t < 0) return 0;
    const g = m12[gi] * 3; t *= t;
    return t * t * (G3[g] * x + G3[g + 1] * y + G3[g + 2] * z);
  };
  return function (x, y, z) {
    const s = (x + y + z) * F;
    const i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s);
    const t = (i + j + k) * G;
    const x0 = x - (i - t), y0 = y - (j - t), z0 = z - (k - t);
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) {
      if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
      else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
      else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
    } else {
      if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
      else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
      else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    }
    const ii = i & 255, jj = j & 255, kk = k & 255;
    return 32 * (
      canto(ii + perm[jj + perm[kk]], x0, y0, z0) +
      canto(ii + i1 + perm[jj + j1 + perm[kk + k1]], x0 - i1 + G, y0 - j1 + G, z0 - k1 + G) +
      canto(ii + i2 + perm[jj + j2 + perm[kk + k2]], x0 - i2 + 2 * G, y0 - j2 + 2 * G, z0 - k2 + 2 * G) +
      canto(ii + 1 + perm[jj + 1 + perm[kk + 1]], x0 - 1 + 3 * G, y0 - 1 + 3 * G, z0 - 1 + 3 * G)
    );
  };
}
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mistura = (a, b, t) => a + (b - a) * t;
const cor = hex => new Color(hex); // three converte sRGB -> linear sozinho

/* ------------------------------------------------------------------ texturas desenhadas em canvas */
function tela(l, a = l) { const c = document.createElement('canvas'); c.width = l; c.height = a; return [c, c.getContext('2d')]; }
function textura(c, rep = [1, 1], srgb = true) {
  const t = new CanvasTexture(c);
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 4;
  return t;
}
// Pontinhos em volta (sem emenda) – serve de relevo para casca de pão, carne e miolo.
function relevo(rnd, { tam = 256, n = 1400, rmin = .6, rmax = 2.2, claro = .35, escuro = .45, base = 128 }) {
  const [c, x] = tela(tam);
  x.fillStyle = `rgb(${base},${base},${base})`; x.fillRect(0, 0, tam, tam);
  for (let i = 0; i < n; i++) {
    const px = rnd() * tam, py = rnd() * tam, r = rmin + rnd() * (rmax - rmin);
    x.fillStyle = rnd() < .5 ? `rgba(20,20,20,${escuro})` : `rgba(235,235,235,${claro})`;
    const ry = r * (.6 + rnd() * .5), giro = rnd() * 3;
    const xs = px < r ? [0, tam] : px > tam - r ? [0, -tam] : [0], ys = py < r ? [0, tam] : py > tam - r ? [0, -tam] : [0];
    for (const dx of xs) for (const dy of ys) { x.beginPath(); x.ellipse(px + dx, py + dy, r, ry, giro, 0, 7); x.fill(); }
  }
  return c;
}
function miolo(rnd, tostado) {
  const tam = 512, [c, x] = tela(tam), m = tam / 2;
  const g = x.createRadialGradient(m, m, 0, m, m, m);
  if (tostado) { g.addColorStop(0, '#E2B771'); g.addColorStop(.72, '#D9A458'); g.addColorStop(.93, '#C48A3F'); g.addColorStop(1, '#B07636'); }
  else { g.addColorStop(0, '#F1DDAF'); g.addColorStop(.8, '#EBD19C'); g.addColorStop(.96, '#DDB777'); g.addColorStop(1, '#C99A55'); }
  x.fillStyle = g; x.fillRect(0, 0, tam, tam);
  for (let i = 0; i < 2600; i++) {
    const px = rnd() * tam, py = rnd() * tam, r = .8 + rnd() * rnd() * 4.2;
    x.fillStyle = rnd() < .62 ? `rgba(${tostado ? '120,72,24' : '170,128,70'},${.18 + rnd() * .3})` : `rgba(255,246,222,${.25 + rnd() * .3})`;
    x.beginPath(); x.ellipse(px, py, r, r * (.45 + rnd() * .5), rnd() * 3, 0, 7); x.fill();
  }
  return c;
}
function corteTomate(rnd) {
  const tam = 512, [c, x] = tela(tam), m = tam / 2;
  x.fillStyle = '#B8261A'; x.fillRect(0, 0, tam, tam);
  const g = x.createRadialGradient(m, m, 0, m, m, m * .97);
  g.addColorStop(0, '#F07A56'); g.addColorStop(.55, '#E2502F'); g.addColorStop(.9, '#D63B22'); g.addColorStop(1, '#BE2A1B');
  x.fillStyle = g; x.beginPath(); x.arc(m, m, m * .97, 0, 7); x.fill();
  const lojas = 4 + Math.floor(rnd() * 2), giro = rnd() * 6;
  for (let i = 0; i < lojas; i++) {
    const a = giro + i * Math.PI * 2 / lojas, d = m * .5;
    const cx = m + Math.cos(a) * d, cy = m + Math.sin(a) * d;
    x.save(); x.translate(cx, cy); x.rotate(a);
    const gl = x.createRadialGradient(0, 0, 4, 0, 0, m * .3);
    gl.addColorStop(0, 'rgba(255,170,120,.95)'); gl.addColorStop(.7, 'rgba(244,120,78,.9)'); gl.addColorStop(1, 'rgba(226,80,47,0)');
    x.fillStyle = gl; x.beginPath(); x.ellipse(0, 0, m * .3, m * .2, 0, 0, 7); x.fill();
    for (let s = 0; s < 11; s++) {
      const sa = rnd() * 6.28, sr = rnd() * m * .17;
      x.fillStyle = `rgba(250,226,160,${.75 + rnd() * .25})`;
      x.beginPath(); x.ellipse(Math.cos(sa) * sr, Math.sin(sa) * sr * .7, 6, 3.6, sa, 0, 7); x.fill();
    }
    x.restore();
  }
  x.fillStyle = 'rgba(248,150,110,.9)'; x.beginPath(); x.arc(m, m, m * .17, 0, 7); x.fill();
  x.strokeStyle = 'rgba(160,30,20,.9)'; x.lineWidth = 7; x.beginPath(); x.arc(m, m, m * .955, 0, 7); x.stroke();
  return c;
}
function listrasBacon(rnd) {
  const L = 1024, A = 128, [c, x] = tela(L, A);
  x.fillStyle = '#8F3A20'; x.fillRect(0, 0, L, A);
  const faixas = [[.0, .18, 'f'], [.18, .4, 'c'], [.4, .52, 'f'], [.52, .8, 'c'], [.8, 1, 'f']];
  for (const [a, b, t] of faixas) {
    x.fillStyle = t === 'f' ? '#EBCDA6' : '#9C3F22';
    x.beginPath();
    for (let i = 0; i <= 64; i++) { const px = i / 64 * L; x.lineTo(px, (a + .025 * Math.sin(i * .9 + a * 20)) * A); }
    for (let i = 64; i >= 0; i--) { const px = i / 64 * L; x.lineTo(px, (b + .025 * Math.sin(i * .8 + b * 17)) * A); }
    x.fill();
  }
  for (let i = 0; i < 900; i++) { // tostado
    const px = rnd() * L, py = rnd() * A, r = 1 + rnd() * 6;
    x.fillStyle = `rgba(${rnd() < .5 ? '96,34,16' : '150,74,30'},${.12 + rnd() * .3})`;
    x.beginPath(); x.ellipse(px, py, r * 2, r, 0, 0, 7); x.fill();
  }
  const borda = x.createLinearGradient(0, 0, 0, A);
  borda.addColorStop(0, 'rgba(92,36,14,.55)'); borda.addColorStop(.12, 'rgba(92,36,14,0)'); borda.addColorStop(.88, 'rgba(92,36,14,0)'); borda.addColorStop(1, 'rgba(92,36,14,.55)');
  x.fillStyle = borda; x.fillRect(0, 0, L, A);
  return c;
}
function presuntoTex(rnd) {
  const tam = 512, [c, x] = tela(tam);
  x.fillStyle = '#E9A39B'; x.fillRect(0, 0, tam, tam);
  for (let i = 0; i < 70; i++) {
    const px = rnd() * tam, py = rnd() * tam, r = 10 + rnd() * 50;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, rnd() < .5 ? 'rgba(246,196,186,.55)' : 'rgba(214,132,124,.45)'); g.addColorStop(1, 'rgba(233,163,155,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  for (let i = 0; i < 26; i++) { // veios de gordura
    x.strokeStyle = `rgba(250,222,212,${.25 + rnd() * .3})`; x.lineWidth = 1 + rnd() * 2.5;
    x.beginPath(); let px = rnd() * tam, py = rnd() * tam; x.moveTo(px, py);
    for (let k = 0; k < 6; k++) { px += (rnd() - .5) * 60; py += (rnd() - .5) * 60; x.lineTo(px, py); }
    x.stroke();
  }
  const g = x.createRadialGradient(tam / 2, tam / 2, tam * .38, tam / 2, tam / 2, tam * .5);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(240,200,180,.85)');
  x.fillStyle = g; x.fillRect(0, 0, tam, tam);
  return c;
}
function sombraContato() {
  const tam = 256, [c, x] = tela(tam), m = tam / 2;
  const g = x.createRadialGradient(m, m, 0, m, m, m);
  g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(.42, 'rgba(0,0,0,.5)'); g.addColorStop(.62, 'rgba(0,0,0,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, tam, tam);
  return c;
}

/* ------------------------------------------------------------------ geometria */
// Normais iguais na emenda e no polo de um torno (LatheGeometry), para não aparecer risco.
function costurar(geo, nPontos, segs) {
  geo.computeVertexNormals();
  const n = geo.attributes.normal, v = new Vector3(), w = new Vector3();
  for (let j = 0; j < nPontos; j++) {
    const a = j, b = segs * nPontos + j;
    v.fromBufferAttribute(n, a).add(w.fromBufferAttribute(n, b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
  }
  const pos = geo.attributes.position;
  for (let j = 0; j < nPontos; j++) {
    if (Math.abs(pos.getX(j)) > 1e-4 || Math.abs(pos.getZ(j)) > 1e-4) continue;
    v.set(0, 0, 0);
    for (let i = 0; i <= segs; i++) v.add(w.fromBufferAttribute(n, i * nPontos + j));
    v.normalize();
    for (let i = 0; i <= segs; i++) n.setXYZ(i * nPontos + j, v.x, v.y, v.z);
  }
  n.needsUpdate = true;
}
function torno(pontos, segs) {
  const geo = new LatheGeometry(pontos.map(p => new Vector2(p[0], p[1])), segs);
  return geo;
}
function mapear(geo, escala = .5) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (Math.abs(n.getY(i)) > .55) uv.setXY(i, x * escala + .5, z * escala + .5);
    else uv.setXY(i, (Math.atan2(z, x) / (Math.PI * 2) + .5) * 6, y * 3);
  }
  uv.needsUpdate = true;
}
// Superfície média (grade) -> sólido fino com tampa, fundo e borda.
function solidificar(meio, uv, idx, contorno, esp, cores, corFundo) {
  const n = meio.length / 3;
  const temp = new BufferGeometry();
  temp.setAttribute('position', new Float32BufferAttribute(meio, 3));
  temp.setIndex(idx); temp.computeVertexNormals();
  const nm = temp.attributes.normal.array;
  const L = contorno.length, total = n * 2 + L * 2;
  const pos = new Float32Array(total * 3), uvs = new Float32Array(total * 2), col = new Float32Array(total * 3);
  for (let i = 0; i < n; i++) {
    const e = (typeof esp === 'function' ? esp(i) : esp) / 2;
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = meio[i * 3 + k] + nm[i * 3 + k] * e;
      pos[(n + i) * 3 + k] = meio[i * 3 + k] - nm[i * 3 + k] * e;
      col[i * 3 + k] = cores[i * 3 + k];
      col[(n + i) * 3 + k] = cores[i * 3 + k] * corFundo;
    }
    uvs[i * 2] = uvs[(n + i) * 2] = uv[i * 2]; uvs[i * 2 + 1] = uvs[(n + i) * 2 + 1] = uv[i * 2 + 1];
  }
  const ind = [];
  for (let t = 0; t < idx.length; t += 3) {
    ind.push(idx[t], idx[t + 1], idx[t + 2]);
    ind.push(n + idx[t], n + idx[t + 2], n + idx[t + 1]);
  }
  const b0 = n * 2;
  for (let s = 0; s < L; s++) {
    const v = contorno[s];
    for (let k = 0; k < 3; k++) {
      pos[(b0 + s) * 3 + k] = pos[v * 3 + k];
      pos[(b0 + L + s) * 3 + k] = pos[(n + v) * 3 + k];
      col[(b0 + s) * 3 + k] = cores[v * 3 + k] * .92;
      col[(b0 + L + s) * 3 + k] = cores[v * 3 + k] * .92 * corFundo;
    }
    uvs[(b0 + s) * 2] = uvs[(b0 + L + s) * 2] = uv[v * 2];
    uvs[(b0 + s) * 2 + 1] = uvs[(b0 + L + s) * 2 + 1] = uv[v * 2 + 1];
  }
  for (let s = 0; s < L; s++) {
    const a = b0 + s, b = b0 + (s + 1) % L, c = b0 + L + s, d = b0 + L + (s + 1) % L;
    ind.push(a, c, b, b, c, d);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.setIndex(ind); geo.computeVertexNormals();
  temp.dispose();
  return geo;
}
// Disco polar deformável: contorno(θ) dá o raio, forma(x,z,rn,θ) devolve [x,y,z], tinta(rn,θ,x,z) devolve Color.
function placaPolar({ segs = 160, aneis = 30, contorno, forma, tinta, esp, corFundo = .85, Rmax = 1.8 }) {
  const meio = [0, 0, 0], uv = [.5, .5], cores = [], idx = [], borda = [];
  const p0 = forma(0, 0, 0, 0); meio[0] = p0[0]; meio[1] = p0[1]; meio[2] = p0[2];
  const c0 = tinta(0, 0, 0, 0); cores.push(c0.r, c0.g, c0.b);
  for (let a = 1; a <= aneis; a++) {
    const f = 1 - Math.pow(1 - a / aneis, 1.35); // anéis mais juntos na borda
    for (let s = 0; s < segs; s++) {
      const th = s / segs * Math.PI * 2, R = contorno(th), r = R * f;
      const x = Math.cos(th) * r, z = Math.sin(th) * r;
      const p = forma(x, z, f, th);
      meio.push(p[0], p[1], p[2]); uv.push(x / (2 * Rmax) + .5, z / (2 * Rmax) + .5);
      const c = tinta(f, th, x, z); cores.push(c.r, c.g, c.b);
    }
  }
  const id = (a, s) => a === 0 ? 0 : 1 + (a - 1) * segs + ((s % segs) + segs) % segs;
  for (let s = 0; s < segs; s++) idx.push(0, id(1, s + 1), id(1, s));
  for (let a = 1; a < aneis; a++) for (let s = 0; s < segs; s++) {
    const p = id(a, s), q = id(a, s + 1), r = id(a + 1, s), t = id(a + 1, s + 1);
    idx.push(p, q, r, q, t, r);
  }
  for (let s = 0; s < segs; s++) borda.push(id(aneis, s));
  const n = meio.length / 3;
  const espF = typeof esp === 'function' ? i => { const a = i === 0 ? 0 : Math.floor((i - 1) / segs) + 1; return esp(1 - Math.pow(1 - a / aneis, 1.35)); } : esp;
  void n;
  return solidificar(new Float32Array(meio), new Float32Array(uv), idx, borda, espF, new Float32Array(cores), corFundo);
}
// Tira retangular deformável (bacon).
function placaRet({ nu = 160, nv = 8, forma, tinta, esp, corFundo = .8 }) {
  const meio = [], uv = [], cores = [], idx = [], borda = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, p = forma(u, v);
    meio.push(p[0], p[1], p[2]); uv.push(u, v);
    const c = tinta(u, v); cores.push(c.r, c.g, c.b);
  }
  const id = (i, j) => j * (nu + 1) + i;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1);
    idx.push(a, c, b, b, c, d);
  }
  for (let i = 0; i <= nu; i++) borda.push(id(i, 0));
  for (let j = 1; j <= nv; j++) borda.push(id(nu, j));
  for (let i = nu - 1; i >= 0; i--) borda.push(id(i, nv));
  for (let j = nv - 1; j >= 1; j--) borda.push(id(0, j));
  return solidificar(new Float32Array(meio), new Float32Array(uv), idx, borda, esp, new Float32Array(cores), corFundo);
}
function pintarVertices(geo, fn) {
  const p = geo.attributes.position, n = geo.attributes.normal, arr = new Float32Array(p.count * 3), v = new Vector3(), nn = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); nn.fromBufferAttribute(n, i);
    const c = fn(v, nn, i); arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new Float32BufferAttribute(arr, 3));
}

/* ------------------------------------------------------------------ o lanche */
function* montarLanche(rnd, ruido) {
  const fbm = (x, y, z, o = 3) => { let a = 0, amp = .5, f = 1; for (let i = 0; i < o; i++) { a += amp * ruido(x * f, y * f, z * f); f *= 2.07; amp *= .5; } return a; };
  const tmp = new Color();
  const camadas = []; // {grupo, nome, alt (espessura), raio}

  // texturas compartilhadas
  const relevoCasca = textura(relevo(rnd, { n: 1600, rmin: .5, rmax: 1.6, claro: .25, escuro: .35 }), [3, 3], false);
  const relevoCarne = textura(relevo(rnd, { n: 2600, rmin: .8, rmax: 3.2, claro: .3, escuro: .6 }), [2.2, 2.2], false);
  const relevoMiolo = textura(relevo(rnd, { n: 2400, rmin: .6, rmax: 2.6, claro: .3, escuro: .55 }), [3, 3], false);

  yield;
  /* ---- pão de baixo ---- */
  const Rb = 1.4, Hb = .46;
  {
    const g = new Group();
    const perfil = [[0, 0], [Rb * .55, 0], [Rb - .16, .004], [Rb - .07, .03], [Rb - .02, .08], [Rb, .15], [Rb + .006, .25], [Rb - .004, .34], [Rb - .02, .41], [Rb - .045, Hb]];
    const segs = 128, geo = torno(perfil, segs);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), th = Math.atan2(z, x);
      const k = 1 + .016 * ruido(Math.cos(th) * 1.4, Math.sin(th) * 1.4, 3.1) + .006 * ruido(Math.cos(th) * 5, Math.sin(th) * 5, y * 3);
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    costurar(geo, perfil.length, segs); mapear(geo, .9);
    pintarVertices(geo, (v) => {
      const h = v.y / Hb, nz = fbm(v.x * 2.4, v.y * 2.4, v.z * 2.4);
      tmp.set('#E0BD84').lerp(cor('#B57834'), suave(.05, .5, h)).lerp(cor('#9A5824'), suave(.5, 1, h) * .6);
      if (v.y < .02) tmp.set('#C98F4E');
      return tmp.clone().multiplyScalar(1 + nz * .16);
    });
    const casca = new MeshPhysicalMaterial({ vertexColors: true, roughness: .52, bumpMap: relevoCasca, bumpScale: .7, sheen: .15, sheenColor: cor('#FFE7C4'), sheenRoughness: .6 });
    const m = new Mesh(geo, casca); g.add(m);
    const face = new Mesh(new CircleGeometry(Rb - .045, 96), new MeshStandardMaterial({ map: textura(miolo(rnd, true)), bumpMap: relevoMiolo, bumpScale: 1.2, roughness: .85 }));
    face.rotation.x = -Math.PI / 2; face.position.y = Hb - .002; g.add(face);
    camadas.push({ grupo: g, alt: Hb, raio: Rb, nome: null });
  }

  yield;
  /* ---- maionese ---- */
  {
    const fase = rnd() * 9;
    const geo = placaPolar({
      segs: 140, aneis: 14, Rmax: 1.5,
      contorno: th => 1.2 + .07 * ruido(Math.cos(th) * 1.6 + fase, Math.sin(th) * 1.6, 0) + .035 * Math.sin(th * 7 + fase),
      forma: (x, z, f) => [x, .012 + .01 * ruido(x * 3, z * 3, 7) - .02 * suave(.85, 1, f), z],
      tinta: (f, th, x, z) => tmp.set('#F6EED6').lerp(cor('#EEDDB2'), suave(.6, 1, f) * .5 + .15 * fbm(x * 4, 1, z * 4)).clone(),
      esp: f => .028 * (1 - .6 * suave(.85, 1, f))
    });
    const m = new Mesh(geo, new MeshPhysicalMaterial({ vertexColors: true, roughness: .25, clearcoat: .7, clearcoatRoughness: .2, sheen: .3, sheenColor: cor('#FFFFFF') }));
    const g = new Group(); g.add(m);
    camadas.push({ grupo: g, alt: .03, raio: 1.25, nome: 'Maionese' });
  }

  yield;
  /* ---- hambúrguer ---- */
  const Rp = 1.44, Hp = .36;
  {
    const g = new Group();
    const perfil = [];
    perfil.push([0, 0], [Rp * .5, -.004], [Rp - .2, 0]);
    for (let k = 0; k <= 10; k++) { const a = -Math.PI / 2 + k / 10 * Math.PI; perfil.push([Rp - .12 + Math.cos(a) * .12 + (k > 2 && k < 8 ? .01 : 0), Hp / 2 + Math.sin(a) * (Hp / 2)]); }
    perfil.push([Rp - .2, Hp], [Rp * .5, Hp + .012], [0, Hp + .016]);
    const segs = 160, geo = torno(perfil, segs);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), th = Math.atan2(z, x), r = Math.hypot(x, z);
      const lado = suave(Rp - .3, Rp - .1, r);
      const k = 1 + .022 * ruido(Math.cos(th) * 1.3, Math.sin(th) * 1.3, 5.2) + lado * .022 * fbm(Math.cos(th) * 6, Math.sin(th) * 6, y * 9);
      const dy = (1 - lado) * .012 * fbm(x * 3, y, z * 3) * (y > Hp / 2 ? 1 : -1);
      p.setX(i, x * k); p.setZ(i, z * k); p.setY(i, y + dy);
    }
    costurar(geo, perfil.length, segs); mapear(geo, .7);
    pintarVertices(geo, (v, nn) => {
      const nz = fbm(v.x * 3.2, v.y * 5, v.z * 3.2, 4), lado = 1 - Math.abs(nn.y);
      tmp.set('#4A2817').lerp(cor('#6B3B21'), Math.max(0, nz) * 1.4 + lado * .25).lerp(cor('#2A160C'), Math.max(0, -nz) * 1.1);
      return tmp.clone();
    });
    const m = new Mesh(geo, new MeshPhysicalMaterial({ vertexColors: true, roughness: .62, bumpMap: relevoCarne, bumpScale: 2.2, clearcoat: .35, clearcoatRoughness: .45 }));
    g.add(m);
    camadas.push({ grupo: g, alt: Hp + .01, raio: Rp, nome: 'Hambúrguer' });
  }

  yield;
  /* ---- queijo ---- */
  {
    const L = 1.25, giro = .5; // meia aresta do quadrado
    const Rcurva = Rp - .05, rho = .12, Rfora = Rp * 1.075 + .03;
    const geo = placaPolar({
      segs: 200, aneis: 40, Rmax: 1.8,
      contorno: th => {
        const a = th - giro, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
        const n = 7, quad = L / Math.pow(Math.pow(c, n) + Math.pow(s, n), 1 / n);
        return quad * (1 + .03 * ruido(Math.cos(th) * 2, Math.sin(th) * 2, 11));
      },
      forma: (x, z) => {
        const d = Math.hypot(x, z) || 1e-6, ux = x / d, uz = z / d;
        let R = d, y = .006 * ruido(x * 2.5, z * 2.5, 3);
        const sobra = d - Rcurva;
        if (sobra > 0) {
          const arco = Math.PI / 2 * rho;
          if (sobra < arco) { const a = sobra / rho; R = Rcurva + (Rfora - Rcurva) * Math.sin(a); y -= rho * (1 - Math.cos(a)); }
          else { const h = sobra - arco; R = Rfora + h * .06; y -= rho + h * .96; }
        }
        return [ux * R, y, uz * R];
      },
      tinta: (f, th, x, z) => tmp.set('#F2A51C').lerp(cor('#F8C548'), .45 + .5 * fbm(x * 2, 4, z * 2)).clone(),
      esp: .032
    });
    const m = new Mesh(geo, new MeshPhysicalMaterial({ vertexColors: true, roughness: .32, clearcoat: .55, clearcoatRoughness: .25, sheen: .5, sheenColor: cor('#FFD27A') }));
    const g = new Group(); g.add(m);
    camadas.push({ grupo: g, alt: .035, raio: 1.35, nome: 'Queijo' });
  }

  yield;
  /* ---- presunto ---- */
  {
    const fase = rnd() * 6;
    const geo = placaPolar({
      segs: 180, aneis: 30, Rmax: 1.6,
      contorno: th => 1.3 * (1 + .04 * ruido(Math.cos(th) * 1.5 + fase, Math.sin(th) * 1.5, 2) + .02 * Math.sin(th * 3 + fase)),
      forma: (x, z, f) => {
        const onda = .045 * Math.sin(x * 2.6 + fase) * Math.cos(z * 1.7) + .02 * ruido(x * 1.8, z * 1.8, 9);
        return [x, onda - .07 * suave(.86, 1, f), z];
      },
      tinta: (f) => tmp.set('#FFFFFF').lerp(cor('#F3D7CF'), suave(.9, 1, f) * .6).clone(),
      esp: .024
    });
    const m = new Mesh(geo, new MeshPhysicalMaterial({ vertexColors: true, map: textura(presuntoTex(rnd)), roughness: .42, clearcoat: .4, clearcoatRoughness: .3, sheen: .35, sheenColor: cor('#FFD9D0') }));
    const g = new Group(); g.add(m);
    camadas.push({ grupo: g, alt: .08, raio: 1.32, nome: 'Presunto' });
  }

  yield;
  /* ---- bacon ---- */
  {
    const g = new Group();
    const mat = new MeshPhysicalMaterial({ vertexColors: true, map: textura(listrasBacon(rnd)), roughness: .48, clearcoat: .45, clearcoatRoughness: .3 });
    const tiras = [[-.42, .1, .02], [.05, -.25, .045], [.44, .32, .025]];
    tiras.forEach(([dz, ang, dy], k) => {
      const comp = 2.95 - k * .14, larg = .42, fase = rnd() * 6;
      const geo = placaRet({
        nu: 180, nv: 6,
        forma: (u, v) => {
          const x = (u - .5) * comp, z = (v - .5) * larg;
          const y = .05 * Math.sin(u * 12 + fase) + .014 * Math.sin(u * 29 + fase * 2) + z * .1 * Math.sin(u * 6 + fase) - .16 * suave(1.12, 1.5, Math.abs(x));
          return [x, y, z + .035 * Math.sin(u * 4.5 + fase)];
        },
        tinta: (u) => tmp.set('#FFFFFF').multiplyScalar(.88 + .12 * Math.sin(u * 40)).clone(),
        esp: .04
      });
      const m = new Mesh(geo, mat); m.position.set(0, dy, dz); m.rotation.y = ang; g.add(m);
    });
    camadas.push({ grupo: g, alt: .1, raio: 1.5, nome: 'Bacon' });
  }

  yield;
  /* ---- ovo ---- */
  const gema = new Vector2(Math.cos(.55) * 1.1, Math.sin(.55) * 1.1);
  {
    const g = new Group(), fase = rnd() * 6;
    const geo = placaPolar({
      segs: 200, aneis: 34, Rmax: 1.9,
      contorno: th => 1.48 * (1 + .1 * ruido(Math.cos(th) * 1.2 + fase, Math.sin(th) * 1.2, 4) + .04 * ruido(Math.cos(th) * 4, Math.sin(th) * 4, 1) + .02 * Math.sin(th * 9)),
      forma: (x, z, f) => {
        const dg = Math.hypot(x - gema.x, z - gema.y);
        const morro = .05 * Math.exp(-dg * dg / .18);
        return [x, .012 * ruido(x * 3, z * 3, 6) + morro - .05 * suave(.88, 1, f), z];
      },
      tinta: (f, th, x, z) => {
        const crocante = suave(.8, .98, f + .06 * fbm(x * 5, 2, z * 5));
        return tmp.set('#FBF7EE').lerp(cor('#E8C48A'), crocante * .85).lerp(cor('#C68B45'), suave(.93, 1, f) * .7).clone();
      },
      esp: f => .05 * (1 - .65 * suave(.75, 1, f))
    });
    const clara = new Mesh(geo, new MeshPhysicalMaterial({ vertexColors: true, roughness: .3, clearcoat: .6, clearcoatRoughness: .2, sheen: .5, sheenColor: cor('#FFFFFF') }));
    g.add(clara);
    const gg = new SphereGeometry(.34, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2);
    gg.scale(1, .46, 1);
    const gm = new Mesh(gg, new MeshPhysicalMaterial({ color: cor('#F7A207'), roughness: .12, clearcoat: 1, clearcoatRoughness: .04, sheen: .6, sheenColor: cor('#FFC34A') }));
    gm.position.set(gema.x, .035, gema.y); g.add(gm);
    camadas.push({ grupo: g, alt: .07, raio: 1.55, nome: 'Ovo' });
  }

  yield;
  /* ---- tomate ---- */
  {
    const g = new Group();
    const corte = new MeshPhysicalMaterial({ map: textura(corteTomate(rnd)), roughness: .2, clearcoat: .9, clearcoatRoughness: .1 });
    const pele = new MeshPhysicalMaterial({ color: cor('#C42E1C'), roughness: .22, clearcoat: .8, clearcoatRoughness: .12 });
    [[-.5, -.5, .0, .62], [.42, -.55, .02, .58], [-.7, .42, .01, .6]].forEach(([x, z, y, r]) => {
      const geo = new CylinderGeometry(r, r * .98, .095, 72, 1);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const px = p.getX(i), pz = p.getZ(i), th = Math.atan2(pz, px), k = 1 + .03 * ruido(Math.cos(th) * 1.5 + x, Math.sin(th) * 1.5, z);
        p.setX(i, px * k); p.setZ(i, pz * k);
      }
      geo.computeVertexNormals();
      const m = new Mesh(geo, [pele, corte, corte]);
      m.position.set(x, y + .05, z); m.rotation.set((rnd() - .5) * .06, rnd() * 6, (rnd() - .5) * .06);
      g.add(m);
    });
    camadas.push({ grupo: g, alt: .11, raio: 1.25, nome: 'Tomate' });
  }

  yield;
  /* ---- alface ---- */
  {
    const g = new Group();
    const mat = new MeshPhysicalMaterial({ vertexColors: true, roughness: .55, clearcoat: .18, clearcoatRoughness: .35, side: DoubleSide, sheen: .35, sheenColor: cor('#EFFFC8') });
    for (let f = 0; f < 3; f++) {
      const fase = rnd() * 6, R0 = 1.43 + f * .05, ondas = 12 + f * 3, rot = f * 2.1;
      const gx = gema.x * Math.cos(rot) - gema.y * Math.sin(rot), gz = gema.x * Math.sin(rot) + gema.y * Math.cos(rot);
      const geo = placaPolar({
        segs: 384, aneis: 40, Rmax: 2,
        contorno: th => R0 * (1 + .075 * Math.sin(th * 4 + fase) + .06 * ruido(Math.cos(th) * 2.2 + fase, Math.sin(th) * 2.2, f * 3)),
        forma: (x, z, rn, th) => {
          const borda = Math.pow(suave(.6, 1, rn), 1.5);
          const babado = .085 * Math.sin(th * ondas + fase + rn * 6) + .03 * Math.sin(th * ondas * 2.6 + fase * 1.7 + rn * 3) + .025 * ruido(x * 4, z * 4, f);
          const dg = (x - gx) * (x - gx) + (z - gz) * (z - gz);
          const y = borda * babado - .1 * suave(.8, 1.02, rn) + f * .024 + .15 * Math.exp(-dg / .09);
          return [x, y, z];
        },
        tinta: (rn, th, x, z) => {
          const nz = fbm(x * 3, f * 3, z * 3), veio = Math.pow(Math.abs(Math.sin(th * 9 + fase)), 40) * (1 - suave(.7, 1, rn));
          return tmp.set('#D3E296').lerp(cor('#86B53F'), suave(.4, .82, rn)).lerp(cor('#3A7D22'), suave(.82, 1, rn) * .85).lerp(cor('#F1F5CF'), veio * .5).multiplyScalar(1 + nz * .14).clone();
        },
        esp: .014, corFundo: .88
      });
      const m = new Mesh(geo, mat); m.rotation.y = rot; g.add(m);
    }
    camadas.push({ grupo: g, alt: .1, raio: 1.7, nome: 'Alface' });
  }

  yield;
  /* ---- pão de cima (com gergelim) ---- */
  const Rt = 1.42, Ht = .92;
  {
    const g = new Group();
    const perfil = [[Rt - .06, 0], [Rt - .015, .03], [Rt, .08], [Rt + .006, .13]];
    for (let k = 1; k <= 28; k++) {
      const a = k / 28 * Math.PI / 2;
      perfil.push([Rt * Math.pow(Math.cos(a), 2 / 2.6) + (k < 3 ? .004 : 0), .13 + (Ht - .13) * Math.pow(Math.sin(a), 2 / 2.1)]);
    }
    perfil[perfil.length - 1][0] = 0;
    const segs = 160, geo = torno(perfil, segs);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), th = Math.atan2(z, x);
      const k = 1 + .014 * ruido(Math.cos(th) * 1.2, Math.sin(th) * 1.2, 8) + .006 * ruido(Math.cos(th) * 4, Math.sin(th) * 4, y * 2);
      p.setX(i, x * k); p.setZ(i, z * k); p.setY(i, y * (1 + .025 * ruido(x * .8, 4, z * .8)));
    }
    costurar(geo, perfil.length, segs); mapear(geo, .9);
    pintarVertices(geo, (v) => {
      const h = v.y / Ht, nz = fbm(v.x * 2, v.y * 2, v.z * 2);
      tmp.set('#E6C287').lerp(cor('#C07C33'), suave(.03, .24, h)).lerp(cor('#A15A22'), suave(.24, .62, h)).lerp(cor('#82431A'), suave(.62, 1, h) * .9);
      return tmp.clone().multiplyScalar(1 + nz * .2);
    });
    const casca = new MeshPhysicalMaterial({ vertexColors: true, roughness: .42, bumpMap: relevoCasca, bumpScale: .6, clearcoat: .6, clearcoatRoughness: .28, sheen: .12, sheenColor: cor('#FFE7C4'), sheenRoughness: .5 });
    const dome = new Mesh(geo, casca); g.add(dome);
    const face = new Mesh(new CircleGeometry(Rt - .06, 96), new MeshStandardMaterial({ map: textura(miolo(rnd, false)), bumpMap: relevoMiolo, bumpScale: 1.2, roughness: .9 }));
    face.rotation.x = Math.PI / 2; face.position.y = .001; g.add(face);

    // gergelim: amostragem com distância mínima, preso à casca de verdade
    const sGeo = new SphereGeometry(1, 14, 8);
    const sp = sGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) { const x = sp.getX(i); sp.setZ(i, sp.getZ(i) * (1 - .45 * Math.max(0, x))); }
    sGeo.scale(.05, .016, .03); sGeo.computeVertexNormals();
    const nP = perfil.length, pos = geo.attributes.position, nor = geo.attributes.normal;
    const escolhidos = [], max = 120, tent = 6000, sementes = new InstancedMesh(sGeo, new MeshPhysicalMaterial({ roughness: .45, clearcoat: .3, sheen: .4, sheenColor: cor('#FFFFFF') }), max);
    const o = new Object3D(), q = new Vector3(), nv = new Vector3(), up = new Vector3(0, 1, 0);
    let c = 0;
    for (let t = 0; t < tent && c < max; t++) {
      const i = Math.floor(rnd() * segs), j = 8 + Math.floor(rnd() * (nP - 9)), id = i * nP + j;
      q.fromBufferAttribute(pos, id); nv.fromBufferAttribute(nor, id);
      if (nv.y < .3) continue;
      if (escolhidos.some(e => e.distanceToSquared(q) < .021)) continue;
      escolhidos.push(q.clone());
      o.position.copy(q).addScaledVector(nv, .004);
      o.quaternion.setFromUnitVectors(up, nv); o.rotateY(rnd() * Math.PI * 2); o.rotateX((rnd() - .5) * .3);
      const s = .85 + rnd() * .35; o.scale.set(s, s, s);
      o.updateMatrix(); sementes.setMatrixAt(c, o.matrix);
      sementes.setColorAt(c, tmp.set('#F4E6C4').lerp(cor('#E2C792'), rnd() * .7));
      c++;
    }
    sementes.count = c; g.add(sementes);
    camadas.push({ grupo: g, alt: Ht, raio: Rt, nome: null, topo: true });
  }

  // empilha
  const lanche = new Group();
  let y = 0;
  const ajustes = { Maionese: -.012, Queijo: -.012, Presunto: -.005, Bacon: -.01, Ovo: -.02, Tomate: -.02, Alface: -.01 };
  camadas.forEach((c, i) => {
    c.base = y + (ajustes[c.nome] || 0);
    if (c.topo) c.base = y - .02;
    c.grupo.position.y = c.base;
    c.indice = i;
    lanche.add(c.grupo);
    y = c.base + c.alt;
  });
  lanche.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { lanche, camadas, altura: y };
}

/* ------------------------------------------------------------------ palco */
export function criarPalco(host, opcoes = {}) {
  const { rotulos: listaRotulos, reduzido = false, captura = false, aoPronto, aoErro } = opcoes;
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!captura, powerPreference: 'default' });
  } catch (e) { aoErro && aoErro(e); return null; }
  const leve = Math.min(window.innerWidth, window.innerHeight) < 700;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  const tela3d = renderer.domElement;
  tela3d.setAttribute('aria-hidden', 'true');
  host.appendChild(tela3d);

  const cena = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const amb = new RoomEnvironment();
  cena.environment = pmrem.fromScene(amb, .03).texture;
  cena.environmentIntensity = .6;
  amb.dispose && amb.dispose();

  const camera = new PerspectiveCamera(26, 1, .1, 80);

  // luz de estúdio clara e quente
  const ceu = new HemisphereLight(cor('#FFF8EE'), cor('#5A4A2C'), .55);
  cena.add(ceu);
  const chave = new DirectionalLight(cor('#FFF6EA'), 2.3);
  chave.position.set(2.6, 7.5, 5.2);
  chave.castShadow = true;
  chave.shadow.mapSize.set(leve ? 1024 : 2048, leve ? 1024 : 2048);
  Object.assign(chave.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: 1, far: 22 });
  chave.shadow.bias = -.0004; chave.shadow.normalBias = .025; chave.shadow.radius = 3;
  cena.add(chave);
  const recorte = new DirectionalLight(cor('#FFE2B4'), 2.1); recorte.position.set(-4.2, 3.6, -5.2); cena.add(recorte);
  const preenche = new DirectionalLight(cor('#FFF7EC'), .4); preenche.position.set(-5, 1.6, 3.5); cena.add(preenche);

  const rnd = semente(1987);
  const ruido = criarRuido(rnd);
  let lanche = null, camadas = [], altura = 2.2, montado = false, destruido = false;
  const gerador = montarLanche(rnd, ruido);
  function montarAosPoucos() {
    if (destruido) return;
    const t = performance.now(), limite = captura ? 1e9 : 12;
    let r;
    do { r = gerador.next(); } while (!r.done && performance.now() - t < limite);
    if (!r.done) { setTimeout(montarAosPoucos, 0); return; }
    ({ lanche, camadas, altura } = r.value);
    cena.add(lanche);
    montado = true;
    criarRotulos(); medir(); acordar();
  }

  // sombra de contato: textura suave no chão, sob o lanche
  const contato = new Mesh(new PlaneGeometry(4.2, 4.2), new MeshBasicMaterial({ map: textura(sombraContato(), [1, 1], false), color: cor('#3A2602'), transparent: true, opacity: .6, depthWrite: false }));
  contato.rotation.x = -Math.PI / 2; contato.position.y = .003; cena.add(contato);

  /* ---- estado e animação ---- */
  const GAP = .36;
  const estado = {
    explodir: 0, explodirAlvo: 0, giro: -.6, giroVel: 0, autoGiro: !reduzido, inclina: 0,
    arrastando: false, ultimoToque: -1e9, pronto: false, pulso: 0
  };

  const alvoExplodido = i => camadas[i].base + i * GAP;
  let largura = 1, alturaTela = 1;
  const enquadra = { dA: 9, dE: 14, cyA: 1.05, cyE: 2.6 };
  function medir() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    largura = w; alturaTela = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const tv = Math.tan(camera.fov * Math.PI / 360), th = tv * camera.aspect;
    const hA = altura, hE = altura + (camadas.length - 1) * GAP;
    const larg = 1.85;
    enquadra.cyA = hA * .47; enquadra.cyE = hE * .5;
    enquadra.dA = Math.max((hA * .5 + .55) / tv, (larg + .2) / th) + 1.2;
    enquadra.dE = Math.max((hE * .5 + .5) / tv, (larg + 1.2) / th) + 1.4;
  }
  const ro = new ResizeObserver(medir); ro.observe(host); medir();

  // rótulos (HTML por cima do canvas)
  const rotulos = [];
  function criarRotulos() {
    if (!listaRotulos) return;
    listaRotulos.innerHTML = '';
    camadas.forEach((c, i) => {
      if (!c.nome) return;
      const li = document.createElement('li'), sp = document.createElement('span');
      sp.textContent = c.nome; li.appendChild(sp);
      listaRotulos.appendChild(li);
      rotulos.push({ el: li, i });
    });
  }
  const pv = new Vector3(), direita = new Vector3();
  function posicionarRotulos() {
    if (!rotulos.length) return;
    const vis = suave(.55, .95, estado.explodir);
    listaRotulos.style.opacity = vis.toFixed(3);
    listaRotulos.style.visibility = vis < .01 ? 'hidden' : 'visible';
    if (vis < .01) return;
    direita.setFromMatrixColumn(camera.matrixWorld, 0);
    const pts = rotulos.map(r => {
      const c = camadas[r.i];
      pv.set(0, c.grupo.position.y + c.alt * .5, 0).addScaledVector(direita, Math.max(c.raio, 1.45) + .12);
      pv.project(camera);
      return { r, x: (pv.x * .5 + .5) * largura, y: (-pv.y * .5 + .5) * alturaTela };
    }).sort((a, b) => a.y - b.y);
    const gapMin = 29;
    for (let k = 1; k < pts.length; k++) if (pts[k].y - pts[k - 1].y < gapMin) pts[k].y = pts[k - 1].y + gapMin;
    for (const p of pts) p.r.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
  }

  // arrastar para girar
  let ultimoX = 0, ultimoY = 0, ultimoT = 0, idPonteiro = null;
  tela3d.style.touchAction = 'pan-y';
  tela3d.addEventListener('pointerdown', e => {
    idPonteiro = e.pointerId; estado.arrastando = true; estado.giroVel = 0;
    ultimoX = e.clientX; ultimoY = e.clientY; ultimoT = performance.now();
    tela3d.setPointerCapture(e.pointerId); host.classList.add('arrastando');
  });
  tela3d.addEventListener('pointermove', e => {
    if (!estado.arrastando || e.pointerId !== idPonteiro) return;
    const agora = performance.now(), dx = e.clientX - ultimoX, dy = e.clientY - ultimoY, dt = Math.max(8, agora - ultimoT);
    const k = 5.2 / Math.max(320, largura);
    estado.giro += dx * k; estado.giroVel = dx * k / (dt / 1000);
    estado.inclina = Math.max(-.22, Math.min(.3, estado.inclina + dy * .0035));
    ultimoX = e.clientX; ultimoY = e.clientY; ultimoT = agora; estado.ultimoToque = agora;
    acordar();
  });
  const soltar = e => {
    if (e.pointerId !== idPonteiro) return;
    estado.arrastando = false; idPonteiro = null; estado.ultimoToque = performance.now();
    host.classList.remove('arrastando');
  };
  tela3d.addEventListener('pointerup', soltar);
  tela3d.addEventListener('pointercancel', soltar);

  /* ---- laço ---- */
  let ultimo = performance.now(), visivel = true, rodando = false, quadros = 0;
  const alvo = new Vector3();
  function passo(dt, agora) {
    // explodir com mola suave
    let alvoE = estado.explodirAlvo;
    if (estado.pulso) {
      const t = (agora - estado.pulso) / 1000;
      if (t < 1.5) alvoE = Math.max(alvoE, .24 * Math.sin(Math.PI * Math.min(1, t / 1.5)));
      else estado.pulso = 0;
    }
    if (reduzido) estado.explodir = alvoE;
    else estado.explodir += (alvoE - estado.explodir) * Math.min(1, dt * 4.2);
    if (Math.abs(alvoE - estado.explodir) < .0005) estado.explodir = alvoE;
    const e = estado.explodir, ee = e * e * (3 - 2 * e);
    camadas.forEach((c, i) => {
      c.grupo.position.y = c.base + (alvoExplodido(i) - c.base) * ee;
    });
    // giro
    const parado = agora - estado.ultimoToque > 2600;
    if (!estado.arrastando) {
      estado.giro += estado.giroVel * dt;
      estado.giroVel *= Math.pow(.04, dt);
      if (Math.abs(estado.giroVel) < .01) estado.giroVel = 0;
      if (estado.autoGiro && parado) estado.giro += dt * (.32 - .2 * ee);
      if (parado) estado.inclina *= Math.pow(.25, dt);
    }
    lanche.rotation.y = estado.giro;
    // câmera
    const d = mistura(enquadra.dA, enquadra.dE, ee), cy = mistura(enquadra.cyA, enquadra.cyE, ee);
    const el = mistura(.2, .3, ee) + estado.inclina;
    const desloca = (camera.aspect < .9 ? .55 : .9) * ee;
    alvo.set(desloca, cy, 0);
    camera.position.set(alvo.x, alvo.y + Math.sin(el) * d, Math.cos(el) * d);
    camera.lookAt(alvo);
    camera.updateMatrixWorld();
    contato.material.opacity = .55 * (1 - .65 * ee);
    posicionarRotulos();
  }
  function quadro() {
    const agora = performance.now(), dt = Math.min(.05, (agora - ultimo) / 1000); ultimo = agora;
    passo(dt, agora);
    renderer.render(cena, camera);
    quadros++;
    if (!estado.pronto && quadros > 1) { estado.pronto = true; aoPronto && aoPronto(); }
    const ocioso = !estado.autoGiro && !estado.pulso && !estado.arrastando && estado.giroVel === 0 && estado.explodir === estado.explodirAlvo && Math.abs(estado.inclina) < .001;
    if (ocioso && quadros > 2) parar();
  }
  function acordar() { if (montado && visivel && !rodando && !document.hidden) { rodando = true; ultimo = performance.now(); renderer.setAnimationLoop(quadro); } }
  function parar() { rodando = false; renderer.setAnimationLoop(null); }
  const io = new IntersectionObserver(es => { visivel = es[0].isIntersecting; visivel ? acordar() : parar(); }, { rootMargin: '80px' });
  io.observe(host);
  const aoVisibilidade = () => document.hidden ? parar() : acordar();
  document.addEventListener('visibilitychange', aoVisibilidade);
  tela3d.addEventListener('webglcontextlost', e => { e.preventDefault(); parar(); aoErro && aoErro(new Error('contexto perdido')); });
  montarAosPoucos();

  return {
    desmontar(sim) { estado.explodirAlvo = sim ? 1 : 0; estado.ultimoToque = performance.now() - 2000; acordar(); },
    pulsar() { if (!reduzido) { estado.pulso = performance.now(); acordar(); } },
    girar(sim) { estado.autoGiro = !!sim; estado.ultimoToque = 0; acordar(); },
    pose(giro, explodir) { if (!montado) return; estado.giro = giro; estado.explodir = estado.explodirAlvo = explodir; passo(0, performance.now()); renderer.render(cena, camera); },
    get girando() { return estado.autoGiro; },
    destruir() {
      destruido = true; parar(); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', aoVisibilidade);
      cena.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); }); });
      pmrem.dispose(); renderer.dispose(); tela3d.remove();
    }
  };
}
