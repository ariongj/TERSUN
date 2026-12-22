/*
 * TERSUN 3D builder.
 *
 * Builds the six products from the same parameters as the configurator (dimensions in cm,
 * colours, layout, closures, opening) and presents them in three settings: a spot-lit studio,
 * a daylight terrace and the same terrace at night with the LED lighting on.
 *
 *   const viewer = createViewer(element, { labels: { w: true } });
 *   viewer.update('bioclimatic', { w: 450, d: 350, h: 260, color: '#383e42', angle: 35, led: true });
 *   viewer.setMode('night');
 *   viewer.setView('front');
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { boxwood, dining, envCube, grassTexture, rbox, hedge, makeRain, makeSky, nightDome, olive, overcastTexture, poolWaterMaterial, sunDirection, treeline } from './scenery.js';
import { createGovernor } from './quality.js';

const CM = 0.01;
const LED_WARM = new THREE.Color('#ffd9a0');
const ZIP_FABRIC = '#5d5a55';
const FOG_REF = 14; // the framing distance (m) of the default sizes, for which the fog distances are set

// ------------------------------------------------------------------------------------------------
// Textures

function canvasTexture(w, h, paint, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

// teak decking
function deckTexture() {
  return canvasTexture(1024, 1024, (g, w, h) => {
    const planks = 10;
    for (let i = 0; i < planks; i++) {
      const t = Math.random() * 18;
      g.fillStyle = `rgb(${138 + t}, ${108 + t * 0.8}, ${84 + t * 0.6})`;
      g.fillRect(0, (i * h) / planks, w, h / planks);
      for (let k = 0; k < 70; k++) {
        g.strokeStyle = `rgba(70, 40, 20, ${0.03 + Math.random() * 0.06})`;
        g.lineWidth = Math.random() * 2;
        g.beginPath();
        const y = (i * h) / planks + Math.random() * (h / planks);
        g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 3, w * 0.7, y - 3, w, y + 1);
        g.stroke();
      }
      g.fillStyle = 'rgba(30, 18, 10, 0.7)';
      g.fillRect(0, ((i + 1) * h) / planks - 3, w, 3);
      // staggered butt joints
      g.fillRect(((i * 0.37) % 1) * w, (i * h) / planks, 3, h / planks);
    }
  }, [2, 2]);
}

// large-format stone tiles around the terrace
function tileTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#d8d1c5'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '110,95,80'}, ${Math.random() * 0.05})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    g.strokeStyle = 'rgba(120, 108, 95, 0.35)'; g.lineWidth = 2;
    for (let x = 0; x <= w; x += w / 2) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += h / 2) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  }, [40, 40]);
}

// studio floor: light pool in the centre that falls off into darkness
function studioFloorTexture() {
  return canvasTexture(1024, 1024, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, '#9e978c'); r.addColorStop(0.32, '#857e74'); r.addColorStop(0.62, '#3c3935'); r.addColorStop(1, '#141312');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
}

function skyTexture(mode) {
  return canvasTexture(16, 512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    if (mode === 'night') {
      grad.addColorStop(0, '#04060b'); grad.addColorStop(0.6, '#0f1420'); grad.addColorStop(1, '#2a2420');
    } else if (mode === 'studio') {
      grad.addColorStop(0, '#121110'); grad.addColorStop(0.6, '#26231f'); grad.addColorStop(1, '#3a3631');
    } else {
      grad.addColorStop(0, '#8fb0cf'); grad.addColorStop(0.5, '#d6e1e8'); grad.addColorStop(0.75, '#f3e9da'); grad.addColorStop(1, '#efe4d3');
    }
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  });
}

function meshTexture() {
  return canvasTexture(64, 64, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < w; x += 4) g.fillRect(x, y, 1.4, 1.4);
  }, [20, 20]);
}

// ------------------------------------------------------------------------------------------------
// Product builders. Units are metres; x = width, y = up, z = depth (front at +z).

class Kit {
  constructor(o, mats) { this.o = o; this.m = mats; this.group = new THREE.Group(); this.anim = () => {}; this.lights = []; this.wallZ = null; }

  box(w, h, d, x, y, z, mat, opts) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat || this.m.frame);
    mesh.position.set(x, y, z);
    mesh.castShadow = !(opts && opts.noShadow);
    mesh.receiveShadow = true;
    (opts && opts.parent ? opts.parent : this.group).add(mesh);
    return mesh;
  }

  led(w, h, d, x, y, z, parent) {
    const m = this.box(w, h, d, x, y, z, this.m.led, { noShadow: true, parent });
    return m;
  }

  // A warm light under the roof. Only a marker here: the viewer lights it from a fixed pool of point lights,
  // because adding or removing real lights makes three.js recompile every shader (a visible stall).
  ledLight(x, y, z, intensity) {
    const m = new THREE.Object3D();
    m.position.set(x, y, z);
    m.userData.intensity = (intensity || 6) * 0.55;
    this.group.add(m);
    this.lights.push(m);
  }

  wall(w, h, zBack, plain) {
    if (this.wallZ == null) this.wallZ = zBack;
    const W = w + 3, H = h + 1.2;
    this.box(W, H, 0.25, 0, H / 2, zBack - 0.125, this.m.wall);
    if (plain) return;
    // a large window in the façade, behind the product
    const gw = Math.min(w * 0.6, 4.5), gh = Math.min(h * 0.85, 2.4);
    this.box(gw, gh, 0.03, 0, gh / 2 + 0.02, zBack + 0.005, this.m.window, { noShadow: true });
    this.box(gw + 0.08, 0.06, 0.06, 0, gh + 0.05, zBack + 0.02, this.m.windowFrame);
    for (let i = 1; i < 3; i++) this.box(0.05, gh, 0.05, -gw / 2 + (gw * i) / 3, gh / 2, zBack + 0.02, this.m.windowFrame);
  }
}

// Exploded view: marks an object of a kit as a part that moves away. `part` names it (callouts, see parts.ts), `off`
// is where it ends up relative to its place (metres, in its parent's directions) and `win` the stretch of the whole
// movement it takes (0–1), so the parts leave one after the other: cover, carrying frame, light, posts.
// `label` puts the callout on this very piece; without it the last one of its name is taken.
const WIN = { cover: [0, 0.42], frame: [0.4, 0.6], light: [0.58, 0.78], posts: [0.76, 1] };
function part(obj, name, off, win, label) {
  obj.userData.x = { part: name, off, win, label: !!label };
  return obj;
}
/** Piece i of n leaves a little after the one before it. */
const stagger = ([a, b], i, n) => { const span = (b - a) * 0.62, at = n > 1 ? ((b - a - span) * i) / (n - 1) : 0; return [a + at, a + at + span]; };
// quick start, a touch too far, then settled; backwards the parts snap into place
const burst = (x) => { const c = 1.15, y = x - 1; return x <= 0 ? 0 : x >= 1 ? 1 : 1 + (c + 1) * y * y * y + c * y * y; };

// Louvre blade: a flat aluminium profile with an up-turned lip on one edge and a drip edge on the other,
// so closed blades interlock like the real gutter profile. Extruded along x.
function louvreGeometry(len, width, thick) {
  const a = width / 2, t = thick / 2, lip = 0.016, e = 0.018;
  const shape = new THREE.Shape();
  shape.moveTo(-a, -t); shape.lineTo(a - e, -t); shape.lineTo(a - e, -t - lip); shape.lineTo(a, -t - lip);
  shape.lineTo(a, t); shape.lineTo(-a + e, t); shape.lineTo(-a + e, t + lip); shape.lineTo(-a, t + lip);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, curveSegments: 1 });
  geo.translate(0, 0, -len / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}

function bioclimatic(k) {
  const o = k.o;
  const w = o.w * CM, d = o.d * CM, h = o.h * CM;
  const post = 0.15, beam = 0.24, top = h - beam;
  const wallMounted = o.mount === 'wall';
  const splitX = o.layout === 'double' || o.layout === 'modular' || w > 7;
  const splitZ = o.layout === 'modular' || o.layout === 'extend'; // 'extend': a second unit in front of the first
  const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;

  if (wallMounted) k.wall(w, h, z0);

  // posts
  const posts = [[x0 + post / 2, z1 - post / 2], [x1 - post / 2, z1 - post / 2]];
  if (!wallMounted) posts.push([x0 + post / 2, z0 + post / 2], [x1 - post / 2, z0 + post / 2]);
  if (splitX) { posts.push([0, z1 - post / 2]); if (!wallMounted) posts.push([0, z0 + post / 2]); }
  if (splitZ) posts.push([x0 + post / 2, 0], [x1 - post / 2, 0]);
  const out = (v, by) => (Math.abs(v) < 0.01 ? 0 : v < 0 ? -by : by);
  posts.forEach(([x, z], i) => part(k.box(post, top, post, x, top / 2, z), 'posts', [out(x, 0.42), 0, out(z, 0.42)], WIN.posts, i === 1));

  // perimeter beams
  const lift = 0.72;
  part(k.box(w, beam, post, 0, top + beam / 2, z1 - post / 2), 'beams', [0, lift, 0.3], WIN.frame);
  part(k.box(w, beam, post, 0, top + beam / 2, z0 + post / 2), 'beams', [0, lift, wallMounted ? 0 : -0.3], WIN.frame);
  part(k.box(post, beam, d, x0 + post / 2, top + beam / 2, 0), 'beams', [-0.3, lift, 0], WIN.frame);
  part(k.box(post, beam, d, x1 - post / 2, top + beam / 2, 0), 'beams', [0.3, lift, 0], WIN.frame, true);
  if (splitX) part(k.box(post, beam, d - 2 * post, 0, top + beam / 2, 0), 'beams', [0, lift, 0], WIN.frame);
  if (splitZ) part(k.box(w - 2 * post, beam, post, 0, top + beam / 2, 0), 'beams', [0, lift, 0], WIN.frame);

  // louvres, one row per module so the middle beams stay visible
  const louvres = [];
  const lw = 0.2, lt = 0.03;
  const xs = splitX ? [[x0 + post, -post / 2], [post / 2, x1 - post]] : [[x0 + post, x1 - post]];
  const zs = splitZ ? [[z0 + post, -post / 2], [post / 2, z1 - post]] : [[z0 + post, z1 - post]];
  const geoCache = {};
  xs.forEach(([xa, xb]) => zs.forEach(([za, zb]) => {
    const len = xb - xa, n = Math.max(2, Math.floor((zb - za) / lw)), pitch = (zb - za) / n;
    const geo = geoCache[len.toFixed(3)] || (geoCache[len.toFixed(3)] = louvreGeometry(len - 0.01, lw * 0.98, lt));
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, k.m.louvre);
      m.position.set((xa + xb) / 2, h - 0.07, za + pitch * (i + 0.5));
      m.castShadow = true; m.receiveShadow = true;
      // where the blade ends up when the louvres are pulled back: stacked upright at the motor (back of the field)
      m.userData.z = m.position.z;
      m.userData.stack = za + 0.05 + i * 0.034;
      part(m, 'louvres', [0, 1.5, m.position.z * 0.24], stagger(WIN.cover, n - 1 - i, n), i === n >> 1);
      k.group.add(m);
      louvres.push(m);
    }
  }));

  // LED: perimeter lines under the beams and vertical lines on the posts
  if (o.led) {
    const ly = top - 0.006;
    [
      k.led(w - 2 * post, 0.016, 0.03, 0, ly, z1 - post - 0.02),
      k.led(w - 2 * post, 0.016, 0.03, 0, ly, z0 + post + 0.02),
      k.led(0.03, 0.016, d - 2 * post, x0 + post + 0.02, ly, 0),
      k.led(0.03, 0.016, d - 2 * post, x1 - post - 0.02, ly, 0)
    ].forEach((m, i) => part(m, 'led', [0, 0.3, 0], WIN.light, i === 0));
    posts.forEach(([x, z]) => {
      const sx = x < 0 ? 1 : -1, sz = z < 0 ? 1 : -1;
      k.led(0.018, top - 0.2, 0.018, x + sx * (post / 2 + 0.006), (top - 0.2) / 2 + 0.1, z + sz * (post / 2 - 0.03));
    });
    const nx = Math.max(1, Math.round(w / 3)), nz = Math.max(1, Math.round(d / 3));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      k.ledLight(x0 + (w * (i + 0.5)) / nx, top - 0.95, z0 + (d * (j + 0.5)) / nz, 6);
    }
  }

  // side closures on the right side, and the back when freestanding
  const sides = [{ axis: 'x', pos: x1 - post / 2, from: z0 + post, to: z1 - post }];
  if (!wallMounted) sides.push({ axis: 'z', pos: z0 + post / 2, from: x0 + post, to: x1 - post });
  const closures = [];
  sides.forEach((s) => {
    const from = k.group.children.length;
    closures.push(sideClosure(k, o.side, s, top));
    k.group.children.slice(from).forEach((m) => part(m, 'side', s.axis === 'x' ? [1.15, 0, 0] : [0, 0, -1.15], WIN.light, s.axis === 'x'));
  });

  // angle 0–90°: the blades turn; 90–180: turned upright, they slide back and gather at the motor
  k.anim = (a) => {
    const deg = a.angle == null ? 30 : a.angle;
    const ang = THREE.MathUtils.degToRad(Math.min(deg, 90));
    const pull = THREE.MathUtils.clamp((deg - 90) / 90, 0, 1);
    louvres.forEach((m) => {
      m.rotation.x = -ang;
      m.position.z = m.userData.z + (m.userData.stack - m.userData.z) * pull;
    });
    closures.forEach((c) => c && c(a));
  };
}

// A closure filling one side of a structure. Returns an animator.
function sideClosure(k, type, s, top) {
  if (!type || type === 'none') return null;
  const len = s.to - s.from, mid = (s.from + s.to) / 2;
  const place = (mesh, along, y, off) => {
    if (s.axis === 'x') mesh.position.set(s.pos + (off || 0), y, along);
    else { mesh.position.set(along, y, s.pos + (off || 0)); mesh.rotation.y = Math.PI / 2; }
    return mesh;
  };
  const group = k.group;
  const mk = (geo, mat, shadow) => { const m = new THREE.Mesh(geo, mat); m.castShadow = !!shadow; m.receiveShadow = true; group.add(m); return m; };

  if (type === 'zip') {
    const cassette = mk(new THREE.BoxGeometry(0.12, 0.12, len), k.m.frame, true);
    place(cassette, mid, top - 0.06, 0);
    const fabric = mk(new THREE.PlaneGeometry(len, 1), k.m.zipFabric, true);
    fabric.rotation.y = s.axis === 'x' ? Math.PI / 2 : 0;
    const bar = mk(new THREE.BoxGeometry(0.05, 0.04, len), k.m.frame, true);
    return (a) => {
      const drop = Math.max(0.05, (top - 0.12) * (1 - (a.sideOpen == null ? 0.3 : a.sideOpen)));
      fabric.scale.set(1, drop, 1);
      if (s.axis === 'x') { fabric.position.set(s.pos, top - 0.12 - drop / 2, mid); bar.position.set(s.pos, top - 0.12 - drop, mid); }
      else { fabric.position.set(mid, top - 0.12 - drop / 2, s.pos); bar.position.set(mid, top - 0.12 - drop, s.pos); bar.rotation.y = Math.PI / 2; }
    };
  }
  if (type === 'panel') {
    const slat = 0.15;
    for (let y = slat / 2; y < top; y += slat) {
      place(mk(new THREE.BoxGeometry(0.03, slat * 0.92, len), k.m.frame, true), mid, y, 0);
    }
    return null;
  }
  if (type === 'guillotine') {
    const ph = (top - 0.12) / 3;
    const panes = [0, 1, 2].map((i) => {
      const g = new THREE.Group();
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.012, ph - 0.02, len - 0.04), k.m.glass);
      g.add(glass);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, len), k.m.frame);
      rail.position.y = ph / 2; rail.castShadow = true; g.add(rail);
      if (s.axis === 'z') g.rotation.y = Math.PI / 2;
      group.add(g);
      return g;
    });
    const sill = mk(new THREE.BoxGeometry(0.08, 0.06, len), k.m.frame, true);
    place(sill, mid, 0.03, 0);
    return (a) => {
      const open = a.sideOpen == null ? 0 : a.sideOpen;
      panes.forEach((g, i) => {
        const closedY = 0.08 + (2 - i) * ph + ph / 2;
        const stackY = 0.08 + ph / 2 + i * 0.02;
        const y = closedY + (stackY - closedY) * open;
        const off = (i - 1) * 0.035;
        if (s.axis === 'x') g.position.set(s.pos + off, y, mid); else g.position.set(mid, y, s.pos + off);
      });
    };
  }
  if (type === 'slide' || type === 'glass') {
    const n = Math.max(2, Math.round(len / 1.1));
    const pw = len / n + 0.04;
    const panes = [];
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.012, top - 0.12, pw - 0.03), k.m.glass));
      const stile = new THREE.Mesh(new THREE.BoxGeometry(0.03, top - 0.1, 0.03), k.m.frame);
      stile.position.z = pw / 2 - 0.015; stile.castShadow = true; g.add(stile);
      if (s.axis === 'z') g.rotation.y = Math.PI / 2;
      group.add(g);
      panes.push(g);
    }
    place(mk(new THREE.BoxGeometry(0.1, 0.04, len), k.m.frame, true), mid, 0.02, 0);
    place(mk(new THREE.BoxGeometry(0.1, 0.06, len), k.m.frame, true), mid, top - 0.03, 0);
    return (a) => {
      const open = a.sideOpen == null ? 0 : a.sideOpen;
      panes.forEach((g, i) => {
        const closed = s.from + (i + 0.5) * (len / n);
        const stacked = s.from + pw / 2 + i * 0.04;
        const along = closed + (stacked - closed) * open;
        const off = (i % 3 - 1) * 0.03;
        if (s.axis === 'x') g.position.set(s.pos + off, (top - 0.12) / 2 + 0.06, along);
        else g.position.set(along, (top - 0.12) / 2 + 0.06, s.pos + off);
      });
    };
  }
  return null;
}

// One glass-roof unit (w × d metres, front at +z) built into k.group; opt: { wall, rear, nFront, awning }.
function glassRoofUnit(k, w, d, opt) {
  const o = k.o;
  const h = opt.h != null ? opt.h : o.h * CM;
  const withAwning = opt.awning;
  const led = opt.led != null ? opt.led : o.led;
  const post = 0.12, gutter = 0.2, rise = Math.max(0.3, d * 0.14);
  const hr = h + rise;
  const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
  const free = !opt.wall;
  const slope = Math.atan2(rise, d);
  const yAt = (z) => h + rise * ((z1 - z) / d);

  if (opt.wall) k.wall(w, opt.wallH || hr, z0);

  // front posts and gutter
  // one field per 3.5 m of width: 2 posts up to 3.5 m, 3 up to 7 m, 4 up to 10.5 m
  const nFront = opt.nFront || Math.ceil(w / 3.5 - 1e-6) + 1;
  const fx = Array.from({ length: nFront }, (_, i) => x0 + post / 2 + (i * (w - post)) / (nFront - 1));
  const side = (x) => (Math.abs(x) < w / 4 ? 0 : x < 0 ? -0.25 : 0.25);
  fx.forEach((x) => part(k.box(post, h - gutter, post, x, (h - gutter) / 2, z1 - post / 2), 'posts', [side(x), 0, 0.3], WIN.posts, x === fx[fx.length - 1]));
  part(k.box(w, gutter, 0.16, 0, h - gutter / 2, z1 - 0.08), 'gutter', [0, 0.3, 0.55], WIN.frame, true);
  if (opt.rear) fx.forEach((x) => part(k.box(post, hr - 0.1, post, x, (hr - 0.1) / 2, z0 + post / 2), 'posts', [side(x), 0, -0.3], WIN.posts));
  // wall profile / rear beam
  part(k.box(w, 0.14, 0.12, 0, hr - 0.03, z0 + 0.06), 'rafters', [0, 0.35, 0], WIN.frame);

  // rafters and glass
  const bays = Math.max(2, Math.round(w / 1.1));
  const bw = w / bays;
  const len = Math.hypot(d, rise);
  const roof = new THREE.Group();
  roof.position.set(0, (h + hr) / 2, 0);
  roof.rotation.x = slope;
  k.group.add(roof);
  part(roof, 'rafters', [0, 0.75, 0], WIN.frame); // glass, spots and awning sit on it and move on from there
  for (let r = 0; r <= bays; r++) {
    const x = THREE.MathUtils.clamp(x0 + r * bw, x0 + 0.04, x1 - 0.04);
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, len), k.m.frame);
    rafter.position.set(x, 0, 0); rafter.castShadow = true; rafter.receiveShadow = true;
    roof.add(rafter);
    if (r === bays - 1) part(rafter, 'rafters', [0, 0, 0], WIN.frame, true);
    if (led && r > 0 && r < bays) {
      for (let q = 1; q <= 3; q++) {
        const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 16), k.m.led);
        spot.position.set(x, -0.065, -len / 2 + (len * q) / 4);
        roof.add(spot);
        part(spot, 'led', [0, -0.3, 0], WIN.light, r === 1 && q === 3);
      }
    }
  }
  for (let i = 0; i < bays; i++) {
    const tint = opt.glass || o.glass;
    const pane = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.08, 0.017, len - 0.1), tint === 'milky' ? k.m.glassMilky : tint === 'tinted' ? k.m.glassTinted : k.m.glass);
    pane.position.set(x0 + bw * (i + 0.5), 0.07, 0);
    pane.receiveShadow = true;
    roof.add(pane);
    part(pane, 'glass', [0, 0.62, 0], stagger(withAwning ? [0.14, 0.42] : WIN.cover, i, bays), i === bays >> 1);
  }
  if (led) {
    for (let i = 0; i < Math.max(1, Math.round(w / 3)); i++) {
      k.ledLight(x0 + (w * (i + 0.5)) / Math.max(1, Math.round(w / 3)), h - 0.35, 0, 6);
    }
    // light lines under the front gutter and along the rear profile
    part(k.led(w - 0.24, 0.014, 0.04, 0, h - gutter - 0.008, z1 - 0.1), 'led', [0, 0.08, 0.4], WIN.light);
    part(k.led(w - 0.24, 0.014, 0.04, 0, hr - 0.105, z0 + 0.1), 'led', [0, 0.1, 0], WIN.light);
    fx.forEach((x) => k.led(0.014, h - gutter - 0.3, 0.03, x, (h - gutter) / 2, z1 - post - 0.002));
  }

  let awningAnim = null;
  if (withAwning) {
    const below = o.position === 'below';
    // TERSUN flyer profiles: side profiles 6.28 × 8 cm on 13 cm stands above the rafters, motor box 17 × 15 cm
    // at the house side, front profile 12 × 7 cm. `opt.awnings: 2` lays two awnings side by side on one roof.
    const stand = 0.13, railW = 0.063, railH = 0.08, boxD = 0.17, boxH = 0.15, barD = 0.12, barH = 0.07;
    const fabricMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(o.fabric || '#d8d2c6'), roughness: 0.92, side: THREE.DoubleSide });
    const awn = new THREE.Group();
    awn.position.y = below ? -0.2 : 0.06 + stand + railH / 2; // the rafters' top edge lies 6 cm above the roof's centre line
    roof.add(awn);
    part(awn, 'rails', [0, below ? -0.45 : 1.15, 0], [0, 0.3]);
    const mesh = (geo, mat, x, y, z) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
      awn.add(m);
      return m;
    };
    const parts = opt.awnings === 2 ? [[x0, 0], [0, x1]] : [[x0, x1]];
    const zBox = -len / 2 + boxD / 2 + 0.02, zStart = zBox + boxD / 2;
    const moves = parts.map(([xa, xb]) => {
      const pw = xb - xa, cx = (xa + xb) / 2;
      const box = mesh(new THREE.CylinderGeometry(boxD / 2, boxD / 2, pw - 0.01, 24), k.m.frame, cx, -railH / 2 + boxH / 2, zBox);
      box.rotation.z = Math.PI / 2; box.scale.x = boxH / boxD;
      const fabric = mesh(new THREE.PlaneGeometry(pw - 2 * railW, 1), fabricMat, cx, 0.015, 0);
      fabric.rotation.x = -Math.PI / 2;
      const bar = mesh(new THREE.BoxGeometry(pw - 2 * railW + 0.01, barH, barD), k.m.frame, cx, 0, 0);
      const up = below ? -0.3 : 0.4;
      part(box, 'motor', [0, up, -0.2], [0.1, 0.36], true);
      part(fabric, 'fabric', [0, up, 0], [0.1, 0.36], true);
      part(bar, 'front', [0, up, 0.3], [0.1, 0.36], true);
      if (!below) {
        const zs = [-len / 2 + 0.35, len / 2 - 0.2];
        for (let i = 1; i < Math.ceil((zs[1] - zs[0]) / 2.2); i++) zs.push(zs[0] + ((zs[1] - zs[0]) * i) / Math.ceil((zs[1] - zs[0]) / 2.2));
        [xa + railW / 2 + 0.005, xb - railW / 2 - 0.005].forEach((x) => {
          part(mesh(new THREE.BoxGeometry(railW, railH, len - boxD - 0.04), k.m.frame, x, 0, zStart + (len - boxD - 0.04) / 2), 'rails', [0, 0, 0], [0, 0.3], true);
          zs.forEach((z) => mesh(new THREE.BoxGeometry(0.06, stand, 0.06), k.m.frame, x, -railH / 2 - stand / 2, z));
        });
      }
      return (ext) => {
        const run = Math.max(0.02, (len - boxD - 0.04 - barD) * ext);
        fabric.scale.set(1, run, 1);
        fabric.position.z = zStart + run / 2;
        bar.position.z = zStart + run + barD / 2;
      };
    });
    awningAnim = (a) => {
      const ext = Math.max(0, a.extension == null ? 0.8 : a.extension);
      moves.forEach((fn) => fn(ext));
    };
  }
  return awningAnim;
}


// The projection (m) of the left awning when two awnings have different extensions, else 0.
const awningD2 = (o) => (o.form === 'double-diff' && o.d2 ? o.d2 * CM : 0);

// Glass roof in its four configurations: wall-mounted, freestanding, double (two roofs sloping away from a
// middle construction) and L-shape (a second wing along the side wall of an L-shaped house).
function glassRoof(k, withAwning) {
  const o = k.o;
  const w = o.w * CM, d = o.d * CM;
  const anims = [];
  const place = (build, x, z, rotY) => {
    const root = k.group, g = new THREE.Group();
    k.group = g;
    const a = build();
    k.group = root;
    g.position.set(x, 0, z);
    g.rotation.y = rotY || 0;
    root.add(g);
    if (a) anims.push(a);
  };
  if (o.layout === 'double') {
    const half = d / 2;
    place(() => glassRoofUnit(k, w, half, { wall: false, rear: true, awning: withAwning }), 0, half / 2);
    place(() => glassRoofUnit(k, w, half, { wall: false, rear: false, awning: withAwning }), 0, -half / 2, Math.PI);
  } else if (o.layout === 'l-shape') {
    // freestanding with a corner: a second roof turned 90° continues from the left end, on its own posts
    const wing = Math.min(Math.max(2.5, w * 0.6), 4);
    place(() => glassRoofUnit(k, w, d, { wall: false, rear: true, awning: withAwning }), 0, 0);
    place(() => glassRoofUnit(k, wing, d, { wall: false, rear: true, awning: withAwning }), -w / 2 + d / 2, d / 2 + wing / 2, Math.PI / 2);
  } else if (withAwning && (o.form === 'double' || o.form === 'double-diff')) {
    // two awnings side by side on the house wall (TERSUN flyer). With the same extension they share one roof
    // with a post in the middle; with different extensions each has its own roof: the right one reaches d
    // out (the depth line runs beside it) and the left one d2.
    const half = w / 2;
    const d2 = awningD2(o) || d, dm = Math.max(d, d2);
    if (Math.abs(d2 - d) < 0.01) {
      place(() => glassRoofUnit(k, w, d, { wall: true, rear: false, awning: true, awnings: 2, nFront: 2 * Math.ceil(half / 3.5 - 1e-6) + 1 }), 0, 0);
    } else {
      const wallH = o.h * CM + Math.max(0.3, dm * 0.14);
      place(() => glassRoofUnit(k, half, d2, { wall: true, wallH, rear: false, awning: true }), -half / 2, -dm / 2 + d2 / 2);
      place(() => glassRoofUnit(k, half, d, { wall: true, wallH, rear: false, awning: true }), half / 2, -dm / 2 + d / 2);
    }
  } else {
    const free = o.layout === 'free';
    place(() => glassRoofUnit(k, w, d, { wall: !free, rear: free, awning: withAwning }), 0, 0);
  }
  k.anim = (a) => anims.forEach((fn) => fn(a));
}

// Context for the side closures (Guillotine, Slide, ZIP): a terrace roof on the house wall whose front
// opening the product closes, right under the gutter. The terrace lies behind the product (z < 0).
const TERRACE_DEPTH = 2.8;
function enclosure(k, w, h) {
  const D = TERRACE_DEPTH;
  const root = k.group, g = new THREE.Group();
  k.group = g;
  glassRoofUnit(k, w + 0.24, D, { wall: true, rear: false, nFront: 2, h: h + 0.2, led: true, glass: 'clear' });
  k.group = root;
  g.position.z = -D / 2 + 0.12;
  g.traverse((m) => { delete m.userData.x; }); // the surroundings stay where they are
  root.add(g);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.05, D + 0.5), k.m.stone);
  slab.position.set(0, 0.025, -D / 2 + 0.25); slab.receiveShadow = true;
  root.add(slab);
}

function guillotine(k) {
  const o = k.o;
  const w = o.w * CM, h = o.h * CM;
  enclosure(k, w, h);
  const side = 0.1, topH = 0.16, bot = 0.1, depth = 0.14;
  part(k.box(side, h, depth, -w / 2 + side / 2, h / 2, 0), 'sides', [-0.45, 0, 1.2], WIN.frame);
  part(k.box(side, h, depth, w / 2 - side / 2, h / 2, 0), 'sides', [0.45, 0, 1.2], WIN.frame, true);
  part(k.box(w, topH, depth + 0.04, 0, h - topH / 2, 0), 'motor', [0, 0.17, 1.2], WIN.light, true);
  part(k.box(w, bot, depth, 0, bot / 2, 0), 'sill', [0, 0, 1.2], WIN.posts, true);
  // the height decides the panels (TERSUN brochure): 2 up to 2 m, 3 up to 3.2 m, the special system with 4 above.
  // The bottom panel is fixed, and with 4 the top one too; the others slide down in front of the bottom one.
  const n = o.h <= 200 ? 2 : o.h <= 320 ? 3 : 4;
  const clear = h - topH - bot, ph = clear / n;
  const insulated = o.glass !== 'safety';
  const panes = Array.from({ length: n }, (_, i) => {
    const g = new THREE.Group();
    if (insulated) {
      // insulated glass: two sheets with a spacer between them
      [-0.009, 0.009].forEach((z) => { const sheet = new THREE.Mesh(new THREE.BoxGeometry(w - 2 * side, ph - 0.03, 0.006), k.m.glass); sheet.position.z = z; g.add(sheet); part(sheet, 'panes', [0, 0, z * 9], WIN.cover); });
    } else g.add(new THREE.Mesh(new THREE.BoxGeometry(w - 2 * side, ph - 0.02, 0.012), k.m.glass));
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w - 2 * side, 0.04, insulated ? 0.036 : 0.03), k.m.frame);
    rail.position.y = ph / 2 - 0.02; rail.castShadow = true; g.add(rail);
    g.position.z = ((n - 1) / 2 - i) * 0.035;
    g.userData.fixed = i === 0 || (n === 4 && i === n - 1);
    g.position.y = bot + i * ph + ph / 2;
    k.group.add(g);
    part(g, 'panes', [0, 0.05, 1.2 + 0.5 * (n - 1 - i)], stagger(WIN.cover, i, n), i === n - 1);
    return g;
  });
  const moving = panes.filter((g) => !g.userData.fixed);
  k.anim = (a) => {
    const open = a.open == null ? 0.35 : a.open;
    moving.forEach((g, j) => {
      const i = panes.indexOf(g);
      const closedY = bot + i * ph + ph / 2;
      const stackY = bot + ph / 2 + (j + 1) * 0.03;
      g.position.y = closedY + (stackY - closedY) * open;
    });
  };
}

// Slide Luxury (TERSUN flyer): 2–5 panels slide to one side; 6 and 8 are split in the middle and open to both sides.
// Profiles as in the flyer: top profile 3 cm high and 12.2 cm (3 tracks) or 19 cm (5 tracks) deep, threshold
// 1.7 cm high and 10.3 or 17.1 cm deep, side profile 2.5 cm, glass rails 7 cm at the top and bottom of each panel,
// connecting profiles 2.5 cm wide between the panels.
function slide(k) {
  const o = k.o;
  const w = o.w * CM, h = o.h * CM;
  const n = THREE.MathUtils.clamp(Math.round(o.tracks || 4), 2, 8);
  const split = n >= 6;
  const per = split ? n / 2 : n; // panels (and tracks used) per side
  enclosure(k, w, h);
  const wide = per > 3; // the 5-track profiles
  const topH = 0.03, botH = 0.017, depth = wide ? 0.19 : 0.122, sill = wide ? 0.171 : 0.103, jamb = 0.025;
  const pitch = depth / (wide ? 5 : 3); // distance between two tracks
  part(k.box(w, botH, sill, 0, botH / 2, 0), 'sill', [0, 0, 1.0], WIN.posts, true);
  part(k.box(w, topH, depth, 0, h - topH / 2, 0), 'top', [0, 0.17, 1.0], WIN.light, true);
  part(k.box(jamb, h, 0.05, -w / 2 + jamb / 2, h / 2, 0), 'sides', [-0.45, 0, 1.0], WIN.frame);
  part(k.box(jamb, h, 0.05, w / 2 - jamb / 2, h / 2, 0), 'sides', [0.45, 0, 1.0], WIN.frame, true);
  const stile = 0.025, railH = 0.07, ph = h - topH - botH;
  const pw = (w - 2 * jamb) / n + stile; // neighbours overlap by the connecting profile
  const panes = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group();
    const piece = (bw, bh, bd, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat || k.m.frame);
      m.position.set(x, y, z || 0); if (!mat) m.castShadow = true;
      g.add(m);
      return m;
    };
    piece(pw - 2 * stile + 0.004, ph - 2 * railH + 0.004, 0.01, 0, 0, 0, k.m.glass);
    piece(pw, railH, 0.023, 0, ph / 2 - railH / 2);
    piece(pw, railH, 0.023, 0, -ph / 2 + railH / 2);
    piece(stile, ph, 0.03, -pw / 2 + stile / 2, 0);
    piece(stile, ph, 0.03, pw / 2 - stile / 2, 0);
    const side = split && i >= per ? -1 : 1, j = split && i >= per ? n - 1 - i : i;
    // the panel that is pulled (the last one of each side) carries the handle with the lock
    if (j === per - 1) {
      part(piece(0.012, 0.2, 0.012, side * (pw / 2 - stile / 2), -ph / 2 + 1.0, 0.02), 'handle', [0, 0, 0.12], WIN.posts, true);
      piece(0.012, 0.2, 0.012, side * (pw / 2 - stile / 2), -ph / 2 + 1.0, -0.02);
    }
    g.position.set(0, botH + ph / 2, depth / 2 - pitch * (j + 0.5));
    g.userData = { side, j };
    k.group.add(g);
    part(g, 'panes', [0, 0.04, 1.0 + 0.34 * (per - 1 - j)], stagger(WIN.cover, j, per), i === 0);
    panes.push(g);
  }
  k.anim = (a) => {
    const open = a.open == null ? 0.3 : a.open;
    panes.forEach((g) => {
      const { side, j } = g.userData;
      // measured from the jamb the side stacks at: the left one (side 1) or, for the right half, the right one
      const closed = jamb + pw / 2 + j * (pw - stile);
      const stacked = jamb + pw / 2 + j * 0.03;
      g.position.x = side * (-w / 2 + closed + (stacked - closed) * open);
    });
  };
}

// A flat-roofed frame around the screen's opening for the ZIP context: bioclimatic louvres or a pergola cover.
function frameRoof(k, w, h, louvred) {
  const D = TERRACE_DEPTH, post = 0.15, beam = 0.22;
  const root = k.group, g = new THREE.Group();
  k.group = g;
  const W = w + 2 * post, top = h + 0.02, z1 = 0, z0 = -D;
  [[-W / 2 + post / 2, z1 - post / 2], [W / 2 - post / 2, z1 - post / 2], [-W / 2 + post / 2, z0 + post / 2], [W / 2 - post / 2, z0 + post / 2]]
    .forEach(([x, z]) => k.box(post, top, post, x, top / 2, z));
  k.box(W, beam, post, 0, top + beam / 2, z1 - post / 2);
  k.box(W, beam, post, 0, top + beam / 2, z0 + post / 2);
  k.box(post, beam, D, -W / 2 + post / 2, top + beam / 2, -D / 2);
  k.box(post, beam, D, W / 2 - post / 2, top + beam / 2, -D / 2);
  if (louvred) {
    const n = Math.floor((D - 2 * post) / 0.2), geo = louvreGeometry(W - 2 * post - 0.01, 0.196, 0.03);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, k.m.louvre);
      m.position.set(0, top + beam - 0.07, z0 + post + 0.2 * (i + 0.5));
      m.rotation.x = -0.5; m.castShadow = true; m.receiveShadow = true;
      g.add(m);
    }
  } else {
    k.box(W - 2 * post, 0.03, D - 2 * post, 0, top + beam - 0.03, -D / 2); // closed pergola cover
  }
  k.group = root;
  root.add(g);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.05, D + 0.5), k.m.stone);
  slab.position.set(0, 0.025, -D / 2 + 0.25); slab.receiveShadow = true;
  root.add(slab);
}

function zip(k) {
  const o = k.o;
  const w = o.w * CM, h = o.h * CM;
  const mount = o.mount || 'glassroof';
  if (mount === 'bioclimatic' || mount === 'pergola') frameRoof(k, w, h, mount === 'bioclimatic');
  else if (mount === 'free') {
    // stand-alone: the screen in its own frame (box and side profiles) on a terrace
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.05, 2.2), k.m.stone);
    slab.position.set(0, 0.025, -0.8); slab.receiveShadow = true;
    k.group.add(slab);
  } else enclosure(k, w, h);
  const guide = 0.06, box = 0.14;
  part(k.box(guide, h - box, 0.12, -w / 2 + guide / 2, (h - box) / 2, 0), 'guides', [-0.4, 0, 1.1], WIN.frame);
  part(k.box(guide, h - box, 0.12, w / 2 - guide / 2, (h - box) / 2, 0), 'guides', [0.4, 0, 1.1], WIN.frame, true);
  part(k.box(w + 0.04, box, box, 0, h - box / 2, 0), 'motor', [0, 0.17, 1.1], WIN.light, true);
  const fabric = new THREE.Mesh(new THREE.PlaneGeometry(w - 2 * guide, 1), k.m.zipFabric);
  fabric.castShadow = true;
  k.group.add(fabric);
  part(fabric, 'fabric', [0, 0, 1.6], WIN.cover, true);
  const bar = part(k.box(w - 2 * guide, 0.05, 0.06, 0, 0, 0), 'bar', [0, -0.14, 1.6], WIN.posts, true);
  k.anim = (a) => {
    const drop = Math.max(0.05, (h - box) * (1 - (a.open == null ? 0.25 : a.open)));
    fabric.scale.set(1, drop, 1);
    fabric.position.set(0, h - box - drop / 2, 0);
    bar.position.y = h - box - drop;
  };
}

const BUILDERS = {
  bioclimatic, glassroof: (k) => glassRoof(k, false), awning: (k) => glassRoof(k, true), guillotine, slide, zip
};

// ------------------------------------------------------------------------------------------------
// Scene props

// Outdoor lounge: L-shaped sofa with loose cushions, travertine table, rug and an olive tree.
function lounge(mats) {
  const g = new THREE.Group();
  const put = (mesh, x, y, z, ry) => { mesh.position.set(x, y, z); if (ry) mesh.rotation.y = ry; g.add(mesh); return mesh; };

  put(rbox(3.0, 0.012, 2.2, 0.005, mats.rug), 0.35, 0.006, 0.1);
  // sofa frame (low aluminium base)
  put(rbox(2.5, 0.12, 0.9, 0.02, mats.sofaFrame), 0, 0.14, -0.45);
  put(rbox(0.9, 0.12, 1.5, 0.02, mats.sofaFrame), 1.7, 0.14, 0.2);
  // seat cushions
  for (let i = 0; i < 3; i++) put(rbox(0.8, 0.16, 0.82, 0.06, mats.cushion), -0.83 + i * 0.83, 0.28, -0.43);
  put(rbox(0.82, 0.16, 0.7, 0.06, mats.cushion), 1.7, 0.28, 0.1);
  put(rbox(0.82, 0.16, 0.7, 0.06, mats.cushion), 1.7, 0.28, 0.8);
  // back cushions
  for (let i = 0; i < 3; i++) put(rbox(0.8, 0.42, 0.2, 0.08, mats.cushion), -0.83 + i * 0.83, 0.52, -0.82);
  put(rbox(0.2, 0.42, 1.45, 0.08, mats.cushion), 2.08, 0.52, 0.2);
  // accent pillows
  put(rbox(0.42, 0.42, 0.12, 0.06, mats.pillowA), -0.95, 0.56, -0.66, 0.15);
  put(rbox(0.4, 0.4, 0.12, 0.06, mats.pillowB), 1.86, 0.55, -0.15, -1.2);
  // travertine coffee table on a dark plinth
  put(rbox(1.1, 0.07, 0.7, 0.03, mats.stoneTop), 0.25, 0.34, 0.45);
  put(rbox(0.8, 0.3, 0.42, 0.02, mats.sofaFrame), 0.25, 0.15, 0.45);
  // a vase on the table
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.22, 24), mats.ceramic);
  vase.castShadow = true; put(vase, 0.05, 0.48, 0.4);

  // olive tree in a tall planter
  const tree = olive(mats, 8);
  tree.position.set(-1.75, 0, -0.75);
  g.add(tree);
  g.userData.tree = tree;
  g.userData.treeH = new THREE.Box3().setFromObject(tree).max.y; // its full height, for the headroom check
  return g;
}

// Garden dressing for the day and night settings: pool, hedge, olive trees, boxwood balls and path lights.
function terrace(mats) {
  const g = new THREE.Group();
  const pool = new THREE.Group();
  const coping = new THREE.Mesh(new RoundedBoxGeometry(3.3, 0.1, 6.5, 3, 0.02), mats.coping);
  coping.position.y = 0.05; coping.receiveShadow = true;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 6.0), mats.water);
  water.rotation.x = -Math.PI / 2; water.position.y = 0.104; water.receiveShadow = true;
  pool.add(coping, water);
  pool.name = 'pool';
  g.add(pool);
  const hedges = hedge(mats, 15, 0.9, 0.65);
  hedges.name = 'hedges';
  g.add(hedges);
  const trees = new THREE.Group();
  [[-1, 0, 21], [1, 0.4, 34]].forEach(([s, dz, seed]) => { const t = olive(mats, seed); t.scale.setScalar(1.55); t.userData.side = s; t.userData.dz = dz; trees.add(t); });
  trees.name = 'trees';
  g.add(trees);
  const balls = new THREE.Group();
  [[0.42, 41], [0.3, 42], [0.36, 43], [0.26, 44], [0.4, 45]].forEach(([r, seed]) => balls.add(boxwood(mats, r, seed)));
  balls.name = 'balls';
  g.add(balls);
  // low bollard lights along the front of the deck: a dark post with a glowing head
  const bollards = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 16), mats.planter);
    post.position.y = 0.21; post.castShadow = true;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 16), mats.lamp);
    head.position.y = 0.445;
    b.add(post, head);
    bollards.add(b);
  }
  bollards.name = 'bollards';
  g.add(bollards);
  return g;
}

// ------------------------------------------------------------------------------------------------
// Viewer

const VIEWS = {
  corner: [0.62, 0.32, 0.95],
  front: [0, 0.22, 1],
  side: [1, 0.24, 0.12],
  top: [0.25, 1.6, 0.55],
  inside: null
};

// The resolution this device kept up with, remembered for the next opening (of this visit).
const KNOWN = 'tersun-3d-pace';
const recall = () => { try { return Math.min(1, Math.max(0.3, +sessionStorage.getItem(KNOWN) || 1)); } catch { return 1; } };
const remember = (x) => { try { sessionStorage.setItem(KNOWN, x.toFixed(2)); } catch { /* private window */ } };

export function createViewer(container, options) {
  const opts = options || {};
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  // (the edges are smoothed in the composer's own buffer, and a snapshot is read right after it is drawn: smoothing
  // or keeping the canvas as well would only cost memory and time on every frame)
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  // Without a graphics chip the processor draws every pixel: one picture pixel per CSS pixel, and nothing at rest.
  const software = softwareWebgl();
  // Resolution: always full when the picture rests; in motion, what the device keeps up with (quality.js).
  const gov = createGovernor(Math.min(window.devicePixelRatio || 1, software ? 1 : 2), recall());
  let ratio = gov.full;
  let dirty = true, lastMotion = -1e9; // something changed and must be drawn; when the picture last moved
  renderer.setPixelRatio(ratio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // the scene is static between edits: see shadowsDirty()
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);
  renderer.domElement.className = 'cfg-canvas';

  const scene = new THREE.Scene();
  const studioSky = skyTexture('studio'), overcastSky = overcastTexture();
  scene.fog = new THREE.Fog('#151413', 14, 34);

  // day: physical sky with a movable sun. Lighting is direct (sun + sky/ground hemisphere): no environment maps,
  // whose set-up and shaders made the viewer slow to start.
  const sky = makeSky();
  scene.add(sky);
  const cubes = { day: envCube('day'), dark: envCube('dark') };
  // night: stars and a moon
  const stars = nightDome();
  scene.add(stars);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 700);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI / 2 - 0.03;
  controls.minDistance = 1.5;
  controls.maxDistance = 30;
  controls.autoRotateSpeed = 0.45;
  if (opts.embed) {
    // embedded in a page: the wheel scrolls the page and a vertical swipe scrolls it on a phone,
    // a horizontal drag turns the model
    controls.enableZoom = false;
    controls.enablePan = false;
    renderer.domElement.style.touchAction = 'pan-y';
  }

  // post-processing: bloom makes the LED lines glow
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: small || gov.full >= 1.75 ? 2 : 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.5, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // lights
  const hemi = new THREE.HemisphereLight('#f3f6ff', '#b9a98f', 0.06);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff4e2', 4.2);
  sun.position.set(-4.5, 13, 5.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  const sc = sun.shadow.camera;
  sc.left = -10; sc.right = 10; sc.top = 10; sc.bottom = -10; sc.near = 1; sc.far = 45;
  scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight('#c9d6ff', 0);
  rim.position.set(6, 6, -8);
  scene.add(rim);
  // LED light under the roof: always the same number of lights (off = intensity 0), see Kit.ledLight
  const ledPool = [0, 1, 2].map(() => {
    const l = new THREE.PointLight(LED_WARM, 0, 7, 1.6);
    scene.add(l);
    return l;
  });

  // materials
  const mats = {
    frame: new THREE.MeshStandardMaterial({ color: '#383e42', metalness: 0, roughness: 0.46 }),
    louvre: new THREE.MeshStandardMaterial({ color: '#40464a', metalness: 0, roughness: 0.5 }),
    glass: new THREE.MeshPhongMaterial({ color: '#cfe3ea', transparent: true, opacity: 0.22, shininess: 140, specular: '#ffffff', envMap: cubes.day, reflectivity: 0.5, depthWrite: false, side: THREE.DoubleSide }),
    glassMilky: new THREE.MeshPhongMaterial({ color: '#f4f4f1', transparent: true, opacity: 0.78, shininess: 60, specular: '#ffffff', envMap: cubes.day, reflectivity: 0.18, depthWrite: false, side: THREE.DoubleSide }),
    glassTinted: new THREE.MeshPhongMaterial({ color: '#4c5257', transparent: true, opacity: 0.55, shininess: 140, specular: '#ffffff', envMap: cubes.day, reflectivity: 0.45, depthWrite: false, side: THREE.DoubleSide }),
    led: new THREE.MeshBasicMaterial({ color: '#fff3dc' }),
    wall: new THREE.MeshStandardMaterial({ color: '#efebe4', roughness: 0.92 }),
    window: new THREE.MeshStandardMaterial({ color: '#1c2328', roughness: 0.12 }),
    windowFrame: new THREE.MeshStandardMaterial({ color: '#25292c', roughness: 0.4 }),
    stone: new THREE.MeshStandardMaterial({ color: '#d2cabd', roughness: 0.85 }),
    zipFabric: new THREE.MeshStandardMaterial({ color: ZIP_FABRIC, roughness: 0.95, side: THREE.DoubleSide, transparent: true, opacity: 0.92, alphaMap: meshTexture() }),
    cushion: new THREE.MeshStandardMaterial({ color: '#e7e0d4', roughness: 1 }),
    pillowA: new THREE.MeshStandardMaterial({ color: '#b07a52', roughness: 1 }),
    pillowB: new THREE.MeshStandardMaterial({ color: '#8b977a', roughness: 1 }),
    sofaFrame: new THREE.MeshStandardMaterial({ color: '#2b2a28', roughness: 0.5 }),
    stoneTop: new THREE.MeshStandardMaterial({ color: '#d9cdb8', roughness: 0.55 }),
    ceramic: new THREE.MeshStandardMaterial({ color: '#efe9df', roughness: 0.3 }),
    rug: new THREE.MeshStandardMaterial({ color: '#cfc5b4', roughness: 1 }),
    planter: new THREE.MeshStandardMaterial({ color: '#3a3836', roughness: 0.7 }),
    bark: new THREE.MeshStandardMaterial({ color: '#6b5a48', roughness: 0.9 }),
    foliage: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
    soil: new THREE.MeshStandardMaterial({ color: '#3b2f26', roughness: 1 }),
    tableTop: new THREE.MeshStandardMaterial({ color: '#8a6a4c', roughness: 0.55 }),
    lamp: new THREE.MeshBasicMaterial({ color: '#2a2826' }),
    coping: new THREE.MeshStandardMaterial({ color: '#e2dbcf', roughness: 0.7 }),
    water: poolWaterMaterial(cubes.day),
    platform: new THREE.MeshStandardMaterial({ color: '#b3ab9f', roughness: 0.42 }),
    // the frame and the louvres while the exploded view points at them
    frameHi: new THREE.MeshStandardMaterial({ color: '#383e42', metalness: 0, roughness: 0.46, emissive: '#c9964f' }),
    louvreHi: new THREE.MeshStandardMaterial({ color: '#40464a', metalness: 0, roughness: 0.5, emissive: '#c9964f' })
  };

  // studio set
  const studio = new THREE.Group();
  const studioFloor = new THREE.Mesh(new THREE.CircleGeometry(40, 96), new THREE.MeshStandardMaterial({ map: studioFloorTexture(), roughness: 0.55 }));
  studioFloor.rotation.x = -Math.PI / 2; studioFloor.receiveShadow = true;
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.05, 128), mats.platform);
  platform.position.y = 0.025; platform.receiveShadow = true;
  studio.add(studioFloor, platform);
  scene.add(studio);

  // terrace set (day / night)
  const outdoor = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.CircleGeometry(230, 64), new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  const patioTiles = tileTexture();
  const patio = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 1), new THREE.MeshStandardMaterial({ map: patioTiles, roughness: 0.8 }));
  patio.position.y = 0.015; patio.receiveShadow = true;
  const horizon = treeline();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1, 0.04, 1), new THREE.MeshStandardMaterial({ map: deckTexture(), roughness: 0.7 }));
  deck.position.y = 0.02; deck.receiveShadow = true;
  const dressing = terrace(mats);
  outdoor.add(ground, patio, deck, dressing, horizon);
  scene.add(outdoor);

  const furniture = { lounge: lounge(mats), dining: dining(mats) };
  scene.add(furniture.lounge, furniture.dining);
  let furnitureKind = 'lounge';

  // rain: dry under a closed roof
  let raining = false, hours = 16;
  const rain = makeRain(small ? 900 : 1800, () => {
    if (!kit || !(roofy || enclosed) || anim.explode > 0.02) return null;
    if (kitType === 'bioclimatic' && anim.angle > 9) return null; // open louvres let the rain through
    const { w, d, h } = dimsNow;
    return enclosed ? { x0: -w / 2 - 0.1, x1: w / 2 + 0.1, z0: -d, z1: 0.15, y: h + 0.4 } : { x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2, y: h };
  });
  scene.add(rain);

  // a warm uplight on the right-hand olive tree for the night setting (kept to one: every point light is
  // unrolled into every lit shader, which costs compile time and frame time)
  const garden = [0].map(() => {
    const l = new THREE.PointLight('#ffc98a', 0, 5, 1.6);
    scene.add(l);
    return l;
  });

  // One hidden mesh per shared material, so all shader programs exist before the first frame — including the
  // ones the current system does not use yet (glass, ZIP fabric, awning cloth).
  const warm = new THREE.Group();
  warm.visible = false;
  const warmGeo = new THREE.PlaneGeometry(0.01, 0.01);
  Object.values(mats).concat(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })).forEach((m) => warm.add(new THREE.Mesh(warmGeo, m)));
  // Only where the browser can compile shaders off the main thread; elsewhere (e.g. Firefox) compiling everything
  // up front would just lengthen the wait, so programs are built as they are first needed.
  const parallel = renderer.extensions.has('KHR_parallel_shader_compile');

  // dimension labels (HTML overlay)
  const labelLayer = document.createElement('div');
  labelLayer.className = 'cfg-labels';
  container.appendChild(labelLayer);
  const labels = {};
  ['w', 'd', 'h'].forEach((k) => {
    const el = document.createElement('span');
    el.className = 'cfg-label';
    labelLayer.appendChild(el);
    labels[k] = { el, pos: new THREE.Vector3(), on: false };
  });
  const dimGroup = new THREE.Group();
  scene.add(dimGroup);
  const dimMat = new THREE.LineDashedMaterial({ color: '#d8bc8a', dashSize: 0.08, gapSize: 0.06, transparent: true, opacity: 0.8 });
  warm.add(new THREE.Line(warmGeo, dimMat));
  if (parallel) scene.add(warm);

  let kit = null, current = null, mode = 'studio', showDims = true, showProps = true;
  let enclosed = false, userMoved = false, kitType = '';
  let roofy = true, dimsNow = { w: 4.5, d: 3.5, h: 2.6 }, view = 'corner', framed = null, firstFrame = true;
  let frameDist = FOG_REF; // framing distance of the current view and size: the fog scales with it
  const anim = { angle: 30, open: 0.3, extension: 0.8, sideOpen: 0.3, explode: 0 };
  const target = Object.assign({}, anim);
  const fly = { t: 1, from: new THREE.Vector3(), to: new THREE.Vector3(), tFrom: new THREE.Vector3(), tTo: new THREE.Vector3(), dur: 1.6 };

  const shadowsDirty = () => { renderer.shadowMap.needsUpdate = true; dirty = true; gov.skip(2); };

  // While parts move, the shadows follow on every frame, or on every other one where the device is short of time.
  let owed = false, turn = 0;
  const shadowsMove = () => {
    dirty = true;
    owed = gov.sustained < gov.full && ++turn % 2 === 1;
    if (!owed) renderer.shadowMap.needsUpdate = true;
  };

  function line(a, b) {
    const g = new THREE.BufferGeometry().setFromPoints([a, b]);
    const l = new THREE.Line(g, dimMat);
    l.computeLineDistances();
    dimGroup.add(l);
  }

  // --- exploded view -----------------------------------------------------------------------------
  // Every marked object of the kit hangs in a pivot of its own, so that the louvres still turn and the panels
  // still slide (kit.anim places the object) while it is away from its place (the pivot).
  let units = [], burstRate = 1 / 1.9, focus = null, glow = 0;
  function collectUnits() {
    const found = [];
    kit.group.traverse((m) => { if (m.userData.x) found.push(m); });
    units = found.map((obj) => {
      const pivot = new THREE.Group();
      obj.parent.add(pivot);
      pivot.add(obj);
      return Object.assign({ obj, pivot, s: 0 }, obj.userData.x);
    });
    kit.group.traverse((m) => {
      if (!m.isMesh) return;
      let p = m;
      while (p && !p.userData.x) p = p.parent;
      m.userData.part = p ? p.userData.x.part : null;
      m.userData.mat = m.material;
    });
  }
  function placeUnits() {
    for (const u of units) {
      u.s = THREE.MathUtils.clamp((anim.explode - u.win[0]) / (u.win[1] - u.win[0]), 0, 1);
      const e = burst(u.s);
      u.pivot.position.set(u.off[0] * e, u.off[1] * e, u.off[2] * e);
    }
  }
  // the parts need more room than the assembled system: the camera steps back and looks a little higher
  const spread = (x) => {
    const e = THREE.MathUtils.smoothstep(x, 0, 0.45); // with the cover, which travels furthest and leaves first
    // (an awning stands highest of all: rails, cloth and motor box above the glass above the rafters)
    if (kitType === 'awning') return { far: 1 + 0.42 * e, up: 1.15 * e, out: 0 };
    return roofy ? { far: 1 + 0.3 * e, up: 0.72 * e, out: 0 } : { far: 1 + 0.22 * e, up: 0.12 * e, out: 1.3 * e };
  };
  let framing = { far: 1, up: 0, out: 0 };
  function reframe() {
    const now = spread(intro ? 0 : anim.explode), f = now.far / framing.far;
    const move = (pos, tgt) => {
      pos.sub(tgt).multiplyScalar(f);
      tgt.y += now.up - framing.up; tgt.z += now.out - framing.out;
      pos.add(tgt);
    };
    if (view !== 'inside') {
      move(camera.position, controls.target);
      if (fly.t < 1) { move(fly.from, fly.tFrom); move(fly.to, fly.tTo); }
    }
    framing = now;
    applyFog();
  }
  // Opening: the system builds itself — posts, light, frame, and the roof last. The camera stays where it frames the
  // finished product, and nothing is named meanwhile. Before the parts move they hang in the air for a breath, and until the
  // first frames (which load everything onto the graphics chip) are over: `held` ms so far, `calm` quick frames.
  let intro = false, breath = null;
  function assemble(seconds) {
    if (!kit) return;
    intro = true; breath = { held: 0, calm: 0 };
    anim.explode = 1; target.explode = 0;
    burstRate = 1 / Math.max(0.05, seconds || 2.4);
    placeUnits(); reframe(); tellDims(); shadowsDirty();
  }
  function setExplode(v, seconds) {
    if (intro && v > 0) { intro = false; flyTo(view); } // taken apart while it is still being built: step back for it
    else if (intro) return; // it is coming together already
    target.explode = THREE.MathUtils.clamp(+v || 0, 0, 1);
    burstRate = 1 / Math.max(0.05, seconds || 1.9);
  }
  // point at one part: its profiles warm up and only its callout stays; null: all of them
  function setFocus(name) {
    if (focus === (name || null)) return;
    focus = name || null;
    glow = 0;
    paintFocus();
  }
  function paintFocus() {
    if (!kit) return;
    kit.group.traverse((m) => {
      if (!m.isMesh || !m.userData.mat) return;
      const own = m.userData.mat, on = focus && m.userData.part === focus;
      m.material = on && own === mats.frame ? mats.frameHi : on && own === mats.louvre ? mats.louvreHi : own;
    });
  }

  // Callouts: a dot on the part, a thin line and its name in a column at the side, like in a technical drawing.
  const SVG = 'http://www.w3.org/2000/svg';
  const wires = document.createElementNS(SVG, 'svg');
  wires.setAttribute('class', 'cfg-wires');
  const calloutLayer = document.createElement('div');
  calloutLayer.className = 'cfg-labels';
  calloutLayer.appendChild(wires);
  container.appendChild(calloutLayer);
  let callouts = [], inset = { t: 20, r: 20, b: 20, l: 20 };
  function setCallouts(list, room) {
    if (room) inset = Object.assign({ t: 20, r: 20, b: 20, l: 20 }, room);
    const old = callouts;
    callouts = (list || []).map((c) => {
      const same = old.find((o) => o.part === c.part);
      const L = same || { part: c.part, el: document.createElement('div'), wire: document.createElementNS(SVG, 'path'), dot: document.createElementNS(SVG, 'circle'), side: 0, x: 0, y: 0, alpha: 0 };
      if (!same) {
        L.el.className = 'cfg-callout'; L.dot.setAttribute('r', '3.5');
        L.el.style.opacity = L.wire.style.opacity = L.dot.style.opacity = 0;
        calloutLayer.appendChild(L.el); wires.append(L.wire, L.dot);
      }
      L.title = c.title; L.text = c.text || '';
      L.el.replaceChildren();
      const b = document.createElement('b'), i = document.createElement('span');
      b.textContent = L.title; i.textContent = L.text;
      L.el.append(b); if (L.text) L.el.append(i);
      L.w = 0; // measured when it is placed
      return L;
    });
    old.filter((o) => !callouts.includes(o)).forEach((o) => { o.el.remove(); o.wire.remove(); o.dot.remove(); });
  }
  const spot = new THREE.Vector3();
  function placeCallouts(dt, W, H) {
    if (!callouts.length) return false;
    let settling = false;
    const shownNow = [];
    for (const L of callouts) {
      const mine = units.filter((u) => u.part === L.part);
      const u = mine.find((x) => x.label) || mine[mine.length - 1];
      const on = u && !intro && u.s > 0.45 && anim.explode > 0.03 && (!focus || focus === L.part);
      const want = on ? 1 : 0;
      if (Math.abs(want - L.alpha) > 0.01) { L.alpha += (want - L.alpha) * Math.min(1, dt * 9); settling = true; } else L.alpha = want;
      if (u) {
        const mesh = u.obj.isMesh ? u.obj : u.obj.children.find((m) => m.isMesh) || u.obj;
        if (mesh.geometry && !mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
        spot.copy(mesh.geometry ? mesh.geometry.boundingSphere.center : spot.set(0, 0, 0));
        mesh.localToWorld(spot).project(camera);
        L.ax = ((spot.x + 1) / 2) * W; L.ay = ((1 - spot.y) / 2) * H;
        if (on) shownNow.push(L);
      }
    }
    // left or right of the model's middle, whichever the part is on; only a clear crossing changes the side
    const mid = shownNow.reduce((a, L) => a + L.ax, 0) / Math.max(1, shownNow.length);
    shownNow.sort((a, b) => a.ay - b.ay);
    shownNow.forEach((L, i) => {
      // (a part on its own: the side of the picture it is on)
      const d = L.d = (L.ax - (shownNow.length > 1 ? mid : W / 2)) / W;
      L.fresh = !L.side;
      if (!L.side) L.side = Math.abs(d) < 0.03 ? (i % 2 ? 1 : -1) : d < 0 ? -1 : 1;
      else if (d * L.side < -0.09) L.side = -L.side;
      if (!L.w) { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; }
    });
    // two columns of about the same length: names of parts near the middle can go to either side
    for (let i = 0; i < 3; i++) {
      const left = shownNow.filter((L) => L.side < 0), right = shownNow.filter((L) => L.side > 0);
      const long = left.length > right.length ? left : right;
      if (Math.abs(left.length - right.length) < 2) break;
      const pick = long.filter((L) => Math.abs(L.d) < 0.08).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))[0];
      if (!pick) break;
      pick.side = -pick.side;
    }
    for (const side of [-1, 1]) {
      const col = shownNow.filter((L) => L.side === side), gap = H < 320 ? 4 : 10;
      let y = inset.t;
      col.forEach((L) => { L.ty = Math.max(y, L.ay - L.h / 2); y = L.ty + L.h + gap; });
      let max = H - inset.b;
      for (let i = col.length - 1; i >= 0; i--) { col[i].ty = Math.min(col[i].ty, max - col[i].h); max = col[i].ty - gap; }
      col.forEach((L) => {
        // beside the part, not at the far edge of a wide stage
        L.tx = side < 0 ? Math.max(inset.l, Math.min(L.ax - L.w - 60, mid - W * 0.3 - L.w * 0.5)) : Math.min(W - inset.r - L.w, Math.max(L.ax + 60, mid + W * 0.3 - L.w * 0.5));
        // no room on the right: a single name goes to the left instead of over its own part
        if (side > 0 && shownNow.length === 1 && L.tx < L.ax + 24) L.tx = Math.max(Math.min(inset.l, L.ax - L.w - 24), L.ax - L.w - 70);
      });
    }
    for (const L of callouts) {
      if (L.tx != null && L.alpha > 0) {
        const f = L.fresh ? 1 : Math.min(1, dt * 8);
        if (Math.abs(L.tx - L.x) + Math.abs(L.ty - L.y) > 0.6 && f < 1) settling = true;
        L.x += (L.tx - L.x) * f; L.y += (L.ty - L.y) * f;
        const ex = L.x + L.w / 2 < L.ax ? L.x + L.w : L.x, ey = L.y + L.h / 2, bend = ex + (L.ax - ex) * 0.35;
        L.el.style.transform = `translate(${L.x.toFixed(1)}px, ${L.y.toFixed(1)}px)`;
        L.wire.setAttribute('d', `M${ex.toFixed(1)} ${ey.toFixed(1)}H${bend.toFixed(1)}L${L.ax.toFixed(1)} ${L.ay.toFixed(1)}`);
        L.dot.setAttribute('cx', L.ax.toFixed(1)); L.dot.setAttribute('cy', L.ay.toFixed(1));
      }
      L.el.style.opacity = L.wire.style.opacity = L.dot.style.opacity = L.alpha.toFixed(2);
      if (L.alpha === 0) L.side = 0;
    }
    return settling;
  }

  function disposeGroup(g) { g.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); }

  // camera position for a named view
  function viewPose(name) {
    const { w, d, h } = dimsNow;
    const size = Math.max(w, d, h * 1.4);
    const zoom = typeof opts.zoom === 'function' ? opts.zoom(camera.aspect) : opts.zoom || 1;
    const dist = ((size * 2.3 + 3.2) * Math.max(1, 1.35 / camera.aspect)) / zoom;
    const tgt = new THREE.Vector3(0, h * (name === 'top' ? 0.1 : 0.42), roofy ? 0 : enclosed ? -d / 2 + 0.3 : -0.3);
    let pos;
    if (name === 'inside' && enclosed) {
      // standing on the terrace, looking out through the glass / screen
      // eye height kept under the terrace roof, which rises from the gutter (h) towards the house wall
      pos = new THREE.Vector3(-w * 0.12, Math.max(0.9, Math.min(1.45, h + 0.3)), -d + 0.35);
      tgt.set(w * 0.08, h * 0.42, 1.5);
    } else if (name === 'inside' && roofy) {
      // standing inside near the front corner, looking across and up into the roof
      pos = new THREE.Vector3(-w * 0.26, 1.45, d * 0.3);
      tgt.set(w * 0.22, 2.55, -d * 0.3);
    } else {
      const v = VIEWS[name] || VIEWS.corner;
      pos = new THREE.Vector3(v[0], v[1], v[2]).normalize().multiplyScalar(dist).add(new THREE.Vector3(0, h * 0.3, 0));
      framing = spread(intro ? 0 : anim.explode);
      pos.sub(tgt).multiplyScalar(framing.far);
      tgt.y += framing.up; tgt.z += framing.out;
      pos.add(tgt);
    }
    return { pos, tgt, dist };
  }

  function flyTo(name, instant) {
    const pose = viewPose(name);
    // only the inside view may look up into the roof; elsewhere the camera stays above the ground
    controls.maxPolarAngle = name === 'inside' && (roofy || enclosed) ? Math.PI * 0.8 : Math.PI / 2 - 0.03;
    // a wider lens when standing on the enclosed terrace, so the whole opening is in view
    camera.fov = name === 'inside' && enclosed ? 58 : 30;
    camera.updateProjectionMatrix();
    controls.maxDistance = pose.dist * 2.2;
    if (Math.abs(pose.dist - frameDist) > 0.01) { frameDist = pose.dist; applyFog(); }
    if (instant) { camera.position.copy(pose.pos); controls.target.copy(pose.tgt); fly.t = 1; return; }
    fly.from.copy(camera.position); fly.to.copy(pose.pos);
    fly.tFrom.copy(controls.target); fly.tTo.copy(pose.tgt);
    fly.t = 0;
  }

  function stage() {
    const { w, d } = dimsNow;
    const studioOn = mode === 'studio';
    studio.visible = studioOn;
    outdoor.visible = !studioOn;
    platform.scale.set(Math.max(w, d) * 0.72 + 1.4, 1, Math.max(w, d) * 0.72 + 1.4);
    // the terrace area: centred on the structure, or behind the closure for Guillotine / Slide / ZIP
    const cz = enclosed ? -d / 2 + 0.12 : 0;
    const wallZ = enclosed ? -d + 0.12 : kit && kit.wallZ != null ? kit.wallZ : null;
    const hasWall = wallZ != null;
    const back = hasWall ? wallZ : cz - d / 2;
    deck.visible = roofy || enclosed;
    deck.scale.set(w + 1.8, 1, d + 1.8);
    deck.position.z = cz;

    // olive trees at the back corners (against the house wall when there is one)
    const trees = dressing.getObjectByName('trees');
    const treeZ = hasWall ? wallZ + 0.9 : back - 0.6;
    trees.children.forEach((t) => { t.position.set(t.userData.side * (w / 2 + 1.6), 0, treeZ + t.userData.dz); });
    trees.visible = showProps;
    const lit = trees.children[1];
    garden[0].position.set(lit.position.x * 0.95, 1.0, lit.position.z + 0.75);

    // pool on the left, starting just in front of the tree
    const pool = dressing.getObjectByName('pool');
    const lShape = kit && kit.o.layout === 'l-shape' && roofy;
    pool.visible = !lShape;
    const poolZ = treeZ + 0.95 + 3.25;
    pool.position.set(-(w / 2 + 2.6), 0, poolZ);

    // hedge and boxwood balls close the garden at the back; with a house wall the balls line the wall instead
    const hedges = dressing.getObjectByName('hedges');
    hedges.visible = !hasWall;
    hedges.position.z = back - 2.3;
    hedges.scale.x = Math.max(1, (w + 9) / 15);
    const balls = dressing.getObjectByName('balls');
    balls.visible = showProps;
    balls.children.forEach((bx, i) => {
      if (hasWall) {
        const spots = [[w / 2 + 0.75, 0.5], [w / 2 + 2.35, 0.55], [w / 2 + 3.0, 1.0], [-(w / 2 + 0.8), 0.5], [-(w / 2 + 2.45), 0.6]];
        bx.position.x = spots[i][0]; bx.position.z = wallZ + spots[i][1];
      } else {
        bx.position.x = THREE.MathUtils.lerp(-w / 2 + 0.2, w / 2 - 0.2, i / 4); bx.position.z = back - 1.5;
      }
    });

    // bollard lights along the front edge of the deck
    const bollards = dressing.getObjectByName('bollards');
    bollards.children.forEach((bl, i) => bl.position.set(THREE.MathUtils.lerp(-w / 2 - 0.5, w / 2 + 0.5, i / 3), 0, cz + d / 2 + 1.12));

    // stone patio under the deck and around the pool
    const left = pool.visible ? -(w / 2 + 5.1) : -(w / 2 + 2.6), right = w / 2 + 2.6;
    const pBack = hasWall ? wallZ : back - 1.05, pFront = Math.max(cz + d / 2 + 2.4, pool.visible ? poolZ + 3.25 + 0.85 : 0);
    patio.scale.set(right - left, 1, pFront - pBack);
    patio.position.set((left + right) / 2, 0.015, (pFront + pBack) / 2);
    patioTiles.repeat.set((right - left) / 1.2, (pFront - pBack) / 1.2);

    // furniture under the roof
    // (nothing pokes through the roof: low roofs get a smaller olive tree, or none, and no furniture under 1 m)
    const room = headroom();
    const fits = showProps && (roofy || enclosed) && room >= 1;
    const lounge = furniture.lounge, table = furniture.dining;
    const ls = Math.min(1, (w - 0.6) / 3.4, (d - 0.4) / 2.6);
    lounge.visible = fits && furnitureKind === 'lounge' && w >= 3 && d >= 2.5;
    lounge.position.set(0, studioOn ? 0.05 : 0.04, enclosed ? -d / 2 : -0.1);
    lounge.scale.setScalar(ls);
    const tree = lounge.userData.tree, ts = (room - 0.08) / (lounge.userData.treeH * ls);
    tree.visible = ts >= 0.7;
    tree.scale.setScalar(Math.min(1, ts));
    table.visible = fits && furnitureKind === 'dining' && w >= 2.8 && d >= 2.4;
    table.position.set(0, studioOn ? 0.05 : 0.04, cz);
    table.scale.setScalar(Math.min(1, (w - 0.5) / 3.3, (d - 0.5) / 2.4));

    // the sun's shadow covers the whole terrace
    const size = Math.max(w, d);
    const ext = size / 2 + 8;
    sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 90;
    sc.updateProjectionMatrix();
    sun.target.position.set(0, 0, cz);
    placeSun();
    shadowsDirty();
  }

  // clear height (m) under the roof where the furniture stands
  function headroom() {
    const { h } = dimsNow;
    if (enclosed) return h + 0.35; // terrace roof: gutter at h at the front, rising towards the house wall
    if (kitType === 'bioclimatic') return h - 0.24; // under the beams and the turning louvres
    return h; // glass roof: the rafters rise from the front gutter (h - 0.2) towards the back
  }

  function build(type, o) {
    if (kit) { scene.remove(kit.group); disposeGroup(kit.group); }
    mats.frame.color.set(o.color || '#383e42');
    mats.louvre.color.set(o.color || '#383e42').offsetHSL(0, 0, 0.04);
    mats.frameHi.color.copy(mats.frame.color); mats.louvreHi.color.copy(mats.louvre.color);
    mats.zipFabric.color.set(o.fabric || ZIP_FABRIC); // back to the default when no fabric is given
    kit = new Kit(o, mats);
    kitType = type;
    BUILDERS[type](kit);
    scene.add(kit.group);
    assignLeds();
    applyLights();
    kit.anim(anim);
    collectUnits(); placeUnits(); paintFocus();
    shadowsDirty();
    warmUp();

    roofy = type === 'bioclimatic' || type === 'glassroof' || type === 'awning';
    enclosed = type === 'guillotine' || type === 'slide' || type === 'zip';
    // (two awnings with different extensions: the scene is as deep as the longer one, the depth line measures the right one)
    const dOwn = (o.d || 60) * CM;
    const w = o.w * CM, d = enclosed ? TERRACE_DEPTH : Math.max(dOwn, type === 'awning' ? awningD2(o) : 0), h = o.h * CM;
    dimsNow = { w, d, h };
    stage();

    // dimension lines
    dimGroup.clear();
    const off = 0.4, y0 = 0.07;
    const front = roofy ? d / 2 : 0.15;
    line(new THREE.Vector3(-w / 2, y0, front + off), new THREE.Vector3(w / 2, y0, front + off));
    labels.w.pos.set(0, y0, front + off + 0.05);
    line(new THREE.Vector3(-w / 2 - off, 0, front), new THREE.Vector3(-w / 2 - off, h, front));
    labels.h.pos.set(-w / 2 - off, h / 2, front);
    if (roofy) {
      line(new THREE.Vector3(w / 2 + off, y0, -d / 2), new THREE.Vector3(w / 2 + off, y0, -d / 2 + dOwn));
      labels.d.pos.set(w / 2 + off, y0, -d / 2 + dOwn / 2);
    }
    setLabelText(o.dims);
    labels.d.on = roofy && !!labels.d.el.textContent;

    // frame the camera when the product or its size changes noticeably
    // (the glass roof and its awning version are one family: moving the awning slider keeps the visitor's view)
    const keyFrame = (type === 'awning' ? 'glassroof' : type) + ':' + Math.round(Math.max(w, d, h * 1.4) * 2);
    if (framed !== keyFrame) {
      framed = keyFrame;
      if (firstFrame && opts.embed) {
        // embedded: start right at the framing its poster shows, so the hand-over from the still does not jump
        firstFrame = false;
        flyTo(view, true);
      } else if (firstFrame) {
        // opening shot: glide in from high above
        firstFrame = false;
        const pose = viewPose(view);
        camera.position.copy(pose.pos).multiplyScalar(1.9).add(new THREE.Vector3(0, pose.dist * 0.9, 0));
        controls.target.copy(pose.tgt);
        fly.dur = 2.6;
        flyTo(view);
      } else {
        fly.dur = 1.4;
        flyTo(view);
      }
    }
  }

  function setLabelText(dims) {
    labels.w.el.textContent = (dims && dims.w) || '';
    labels.h.el.textContent = (dims && dims.h) || '';
    labels.d.el.textContent = (dims && dims.d) || '';
    labels.w.on = !!labels.w.el.textContent;
    labels.h.on = !!labels.h.el.textContent;
  }

  function signature(type, o) {
    const s = Object.assign({}, o);
    delete s.angle; delete s.open; delete s.extension; delete s.sideOpen; delete s.dims; delete s.frame; delete s.title;
    return type + JSON.stringify(s);
  }

  function update(type, o) {
    const sig = signature(type, o);
    if (o.angle != null) target.angle = o.angle;
    if (o.open != null) target.open = o.open;
    if (o.extension != null) target.extension = o.extension;
    if (o.sideOpen != null) target.sideOpen = o.sideOpen;
    if (sig !== current) {
      current = sig;
      if (!kit) Object.assign(anim, target);
      build(type, o);
    } else if (o.dims) setLabelText(o.dims);
  }

  const sunDir = new THREE.Vector3(), moonDir = new THREE.Vector3(-0.5, 0.42, -0.76).normalize();
  const C = { warm: new THREE.Color('#ffb066'), white: new THREE.Color('#fff4e4'), fogLow: new THREE.Color('#e6cfb3'), fogHigh: new THREE.Color('#cfdde6') };
  const smooth01 = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);

  const studioDir = new THREE.Vector3(-0.42, 0.82, 0.4).normalize();
  function placeSun() {
    const dir = mode === 'night' ? moonDir : mode === 'studio' ? studioDir : sunDirection(hours, sunDir);
    sun.position.copy(dir).multiplyScalar(45).add(sun.target.position);
  }

  function applyLights() {
    const night = mode === 'night', studioOn = mode === 'studio', day = mode === 'day';
    const wet = raining && !studioOn, clearDay = day && !wet;
    sky.visible = clearDay;
    stars.visible = night;
    rain.visible = wet;
    scene.background = studioOn ? studioSky : day && wet ? overcastSky : null;
    placeSun();
    if (day) {
      const e = sunDir.y, high = smooth01(e, 0.08, 0.62);
      sky.material.uniforms.sunPosition.value.copy(sunDir);
      sun.color.copy(C.warm).lerp(C.white, smooth01(e, 0.06, 0.5));
      sun.intensity = wet ? 1.1 : THREE.MathUtils.lerp(3.0, 5.0, high);
      if (wet) sun.color.set('#dfe6ee');
      hemi.color.set(wet ? '#cfd6dc' : '#d5e4ff');
      hemi.groundColor.set(wet ? '#8d8f88' : '#8f8a72');
      hemi.intensity = wet ? 1.5 : THREE.MathUtils.lerp(1.2, 1.7, high);
      scene.fog.color.copy(C.fogLow).lerp(C.fogHigh, high);
      if (wet) scene.fog.color.set('#b4bbc0');
      renderer.toneMappingExposure = wet ? 0.82 : 0.6;
    } else {
      scene.fog.color.set(studioOn ? '#151413' : '#0c101a');
      hemi.color.set(night ? '#6d7da8' : '#f3f1ee');
      hemi.groundColor.set(night ? '#20242c' : '#8f8a80');
      hemi.intensity = night ? 0.2 : 0.85;
      sun.intensity = studioOn ? 3.4 : 0.22;
      sun.color.set(studioOn ? '#fff1dc' : '#8aa0d6');
      renderer.toneMappingExposure = night ? 1.2 : 0.95;
    }
    applyFog();
    rim.intensity = studioOn ? 2.2 : 0;
    // reflections on glass and water: sky by day, a dark room otherwise
    const cube = day ? cubes.day : cubes.dark;
    mats.glass.envMap = cube; mats.water.envMap = cube;
    mats.glass.reflectivity = night ? 0.2 : 0.5;
    mats.glass.specular.set(night ? '#30343a' : '#ffffff');
    [mats.glassMilky, mats.glassTinted].forEach((g) => { g.envMap = cube; g.specular.set(night ? '#30343a' : '#ffffff'); });
    // pool glows at night; the house is lit from inside; path lights come on
    mats.water.emissive.set(night ? '#2aa3bd' : '#000000');
    mats.water.emissiveIntensity = night ? 0.85 : 0;
    mats.window.emissive.set(night ? '#ffb469' : '#000000');
    mats.window.emissiveIntensity = night ? 0.5 : 0;
    mats.lamp.color.set(night ? '#ffdcaa' : '#2a2826');
    horizon.userData.tone(night ? '#0d1218' : wet ? '#8d968f' : '#ffffff');
    garden.forEach((l) => { l.intensity = night && showProps ? 2.8 : 0; });
    // wet stone is darker and shinier
    patio.material.roughness = wet ? 0.3 : 0.8;
    patio.material.color.set(wet ? '#a9a39a' : '#d6d0c6');
    // LEDs shine whenever they are switched on — by day, in the studio and at night, at any time of day. The strips
    // are brighter than white (HDR) so they glow through the tone mapping; the light they cast is softer in daylight.
    const ledsOn = !!kit && kit.lights.length > 0;
    mats.led.color.set(night ? '#ffe9c4' : '#ffdcaa').multiplyScalar(night ? 1 : day ? 7 : 3);
    ledPool.forEach((l) => { l.intensity = (l.userData.intensity || 0) * (night ? 1 : day ? 0.3 : 0.55); });
    // bloom only where it shows (LED lines, the studio spot): it is several full-screen passes
    bloom.enabled = !day || ledsOn;
    bloom.strength = night ? 0.5 : day ? 0.55 : ledsOn ? 0.35 : 0.12;
    bloom.threshold = night ? 0.84 : day ? 2.4 : 0.97;
    bloom.radius = night ? 0.45 : 0.35;
    shadowsDirty();
  }

  // Fog distances, set for the default framing and scaled with the current one, so that a large system
  // (framed from further away) does not fade into the fog.
  function applyFog() {
    const k = Math.max(1, frameDist / FOG_REF) * framing.far, wet = raining && mode !== 'studio';
    const [near, far] = mode === 'day' ? (wet ? [14, 110] : [50, 420]) : mode === 'studio' ? [12, 30] : [30, 130];
    scene.fog.near = near * k; scene.fog.far = far * k;
  }

  // Serve the kit's LED light markers from the fixed pool: with more markers than lights, neighbours are merged.
  const lp = new THREE.Vector3();
  function assignLeds() {
    const marks = kit ? kit.lights : [];
    kit && kit.group.updateMatrixWorld(true);
    ledPool.forEach((l, i) => {
      l.userData.intensity = 0;
      if (!marks.length) return;
      const from = Math.floor((i * marks.length) / ledPool.length), to = Math.floor(((i + 1) * marks.length) / ledPool.length);
      if (to <= from) return;
      l.position.set(0, 0, 0);
      let sum = 0;
      for (let k = from; k < to; k++) { l.position.add(marks[k].getWorldPosition(lp)); sum += marks[k].userData.intensity; }
      l.position.multiplyScalar(1 / (to - from));
      l.userData.intensity = sum;
      l.distance = 7 + (to - from - 1) * 2;
    });
  }

  function setMode(m) { mode = m === 'night' || m === 'day' ? m : 'studio'; applyLights(); stage(); }
  function setDims(on) { showDims = !!on; tellDims(); }
  // (a size measured between parts that hang in the air would be wrong: no dimension lines in the exploded view)
  function tellDims() { const on = showDims && anim.explode < 0.02; dimGroup.visible = on; labelLayer.hidden = !on; }
  function setProps(on) { showProps = !!on; stage(); applyLights(); }
  function setTime(h) { hours = THREE.MathUtils.clamp(+h || 12, 6, 20); if (mode === 'day') applyLights(); }
  function setRain(on) { raining = !!on; applyLights(); }
  function setFurniture(kind) { furnitureKind = kind === 'dining' || kind === 'none' ? kind : 'lounge'; stage(); }
  function setAutoRotate(on) { controls.autoRotate = !!on; }
  function setView(name) { view = VIEWS.hasOwnProperty(name) ? name : 'corner'; fly.dur = 1.4; flyTo(view); controls.autoRotate = false; }
  function resetView() { setView('corner'); }

  // Shaders compile in the background (KHR_parallel_shader_compile) while the page stays responsive; the first
  // frame is drawn when they are ready. All programs are known up front: materials are shared and the number of
  // lights never changes, so nothing recompiles later.
  let ready = false, warming = false, compiling = null, shown = false;
  function warmUp() {
    if (ready || warming) return;
    warming = true;
    const done = () => {
      if (disposed || ready) return;
      ready = true;
      shadowsDirty();
      last = performance.now();
    };
    if (!parallel || !renderer.compileAsync) return done();
    // The scene is drawn into the composer's buffer (linear, no tone mapping). Programs must be compiled for
    // that output, or three.js would compile them all a second time on the first frame.
    const passes = new THREE.Scene();
    [bloom.materialHighPassFilter, bloom.compositeMaterial, bloom.blendMaterial, ...bloom.separableBlurMaterials].forEach((m) => passes.add(new THREE.Mesh(warmGeo, m)));
    const target = renderer.getRenderTarget();
    renderer.setRenderTarget(composer.readBuffer);
    const jobs = [renderer.compileAsync(scene, camera), renderer.compileAsync(passes, camera)];
    renderer.setRenderTarget(target);
    compiling = Promise.all(jobs);
    compiling.then(done, done);
  }

  // render loop, paused when off screen
  let visible = true, raf = 0, disposed = false, last = performance.now();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((e) => { visible = e[0].isIntersecting; }) : null;
  if (io) io.observe(container);

  // Resolution follows the governor: full when the picture rests, what the device sustains while it moves.
  function setRatio(r) {
    if (r === ratio) return;
    ratio = r;
    renderer.setPixelRatio(r);
    composer.setPixelRatio(r);
    resize();
    gov.skip(4);
  }

  const box = { w: 1, h: 1 }; // the size of the picture on the page, so that no frame has to ask the page for it
  function resize() {
    const r = container.getBoundingClientRect();
    const wpx = box.w = Math.max(1, r.width), hpx = box.h = Math.max(1, r.height);
    renderer.setSize(wpx, hpx, false);
    composer.setSize(wpx, hpx);
    bloom.resolution.set(wpx / 2, hpx / 2);
    const was = camera.aspect;
    camera.aspect = wpx / hpx;
    // the model beside the text that lies over the picture (fractions of the picture: right, down)
    if (opts.shift) { const [sx, sy] = opts.shift(camera.aspect); camera.setViewOffset(wpx, hpx, -sx * wpx, -sy * hpx, wpx, hpx); }
    camera.updateProjectionMatrix();
    // the framing distance depends on the aspect ratio: re-frame after a real size change
    // (e.g. a phone layout settling) unless the visitor has already moved the camera
    if (kit && !userMoved && Math.abs(was - camera.aspect) > 0.02) flyTo(view, true);
  }
  const onResize = () => { resize(); dirty = true; };
  const ro = 'ResizeObserver' in window ? new ResizeObserver(onResize) : null;
  if (ro) ro.observe(container); else window.addEventListener('resize', onResize);
  resize();

  const tmp = new THREE.Vector3();
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let dragging = false, released = -1e9, lastDraw = 0, drive = 0, run = 0, restCost = 0, afterRest = false;
  const prevCam = new THREE.Vector3().copy(camera.position);
  controls.addEventListener('end', () => { dragging = false; released = performance.now(); });

  // Frames the graphics side has been given but not finished. A device that draws slower than the page asks would
  // otherwise pile them up without end, and the whole browser waits for that queue: the page freezes. So with
  // three of them under way (normal is one or two) the next one waits for its turn.
  const gl = renderer.getContext();
  const inFlight = [];
  function backlog() {
    if (gl.isContextLost()) inFlight.length = 0;
    while (inFlight.length && gl.getSyncParameter(inFlight[0], gl.SYNC_STATUS) === gl.SIGNALED) gl.deleteSync(inFlight.shift());
    return inFlight.length >= (software ? 1 : 3);
  }
  function submitted() {
    const sync = gl.fenceSync && gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (sync) { inFlight.push(sync); gl.flush(); }
  }

  // (after the browser took the graphics context away and gave it back, the old queue means nothing)
  renderer.domElement.addEventListener('webglcontextrestored', () => { inFlight.length = 0; shadowsDirty(); });

  let held = false; // the last frame had to wait for the graphics side
  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const t = now || performance.now();
    if (backlog()) { held = true; return; }
    const ms = t - last;
    const dt = Math.min(0.25, ms / 1000);
    last = t;
    if (!ready) return; // shaders still compiling in the background
    // Off screen nothing is drawn — except the very first frame, which uploads textures and geometry and
    // builds the shadows, so that the scene is already there when it scrolls into view.
    if (!visible && shown) { run = 0; return; }
    if (afterRest) { afterRest = false; if (ms < 1000) restCost = ms; }

    let moving = false, blades = false;
    if (breath) {
      if (shown) {
        breath.held += Math.min(ms, 300);
        breath.calm = ms < 60 ? breath.calm + 1 : 0;
        if (breath.held > 300 && (breath.calm > 3 || breath.held > 900)) breath = null;
      }
      moving = true;
    } else if (target.explode !== anim.explode) {
      const diff = target.explode - anim.explode;
      if (opts.glide) {
        // led by the scroll position, which moves in jerks: follow it like on a spring, without ever stopping dead
        const k = 2 / opts.glide, x = Math.exp(-k * dt), v = (drive + k * -diff) * dt;
        const next = target.explode + (-diff + v) * x;
        drive = (drive - k * v) * x;
        anim.explode = Math.abs(diff) < 5e-4 && Math.abs(drive) < 5e-3 ? target.explode : next;
        if (anim.explode === target.explode) drive = 0;
      } else {
        // at an even pace: the pieces have their own rhythm inside it (without a graphics chip the opening keeps to
        // the clock: fewer pictures of it, not a longer one)
        const step = (software && intro ? Math.min(0.6, ms / 1000) : Math.min(0.16, dt)) * burstRate;
        anim.explode = Math.abs(diff) <= step ? target.explode : anim.explode + Math.sign(diff) * step;
      }
      placeUnits(); reframe(); tellDims();
      if (anim.explode === target.explode) intro = false;
      shadowsMove();
      moving = true;
    }
    if (focus && glow < 1) glow = Math.min(1, glow + dt * 1.6);
    if (focus) {
      // a warm pulse that stays as a soft glow
      const g = 0.1 * glow + 0.5 * Math.sin(Math.PI * glow) * (1 - glow * 0.4);
      mats.frameHi.emissiveIntensity = g; mats.louvreHi.emissiveIntensity = g;
      if (glow < 1) { moving = true; dirty = true; }
    }
    for (const k in target) {
      if (k === 'explode') continue;
      const diff = target[k] - anim[k];
      if (Math.abs(diff) > 1e-3) { anim[k] += diff * Math.min(1, dt * 7); moving = blades = true; }
    }
    if (blades && kit) { kit.anim(anim); shadowsMove(); }
    if (owed && !moving) { owed = false; renderer.shadowMap.needsUpdate = dirty = true; }
    const flying = fly.t < 1;
    if (flying) {
      fly.t = Math.min(1, fly.t + dt / fly.dur);
      const e = ease(fly.t);
      camera.position.lerpVectors(fly.from, fly.to, e);
      controls.target.lerpVectors(fly.tFrom, fly.tTo, e);
    }
    // the same turn and the same glide on a 60 Hz, a 120 Hz and a struggling screen
    controls.dampingFactor = 1 - Math.pow(0.93, dt * 60);
    controls.update(dt);
    // The picture moves while something animates, a hand is on it, or the camera still glides visibly after
    // the hand let go. The last, sub-pixel part of that glide does not count, and it has a time
    // limit: the picture sharpens soon after release.
    const drift = camera.position.distanceTo(prevCam);
    prevCam.copy(camera.position);
    const gliding = drift > camera.position.distanceTo(controls.target) * 8e-4 && t - released < 1200;
    if (moving || flying || dragging || controls.autoRotate || gliding) lastMotion = t;

    // A device that sustains less than the full resolution in motion still gets the sharp picture at rest.
    // Drawing that picture is heavy for it, so once it is there the water only shimmers at a slow pace and
    // the GPU is left to the rest of the page. Rain needs every frame: it keeps the resolution of motion.
    const weak = gov.sustained < gov.full;
    const rest = t - lastMotion > 350 && !(weak && rain.visible);
    if (rest && software && shown && !dirty) { run = 0; return; }
    if (rest && weak && shown && !dirty && t - lastDraw < Math.min(500, Math.max(100, restCost * 3))) { run = 0; return; }
    setRatio(rest ? gov.full : gov.sustained);
    if (rest) run = 0;
    // (a frame longer than 250 ms counts as a hiccup, unless it was the graphics side that took so long)
    else if (++run >= 2 && gov.sample(held ? Math.min(ms, 250) : ms, t)) remember(gov.sustained / gov.full);
    held = false;

    if (mode !== 'studio') {
      const wdt = Math.min(0.25, (t - lastDraw) / 1000);
      const wn = mats.water.normalMap;
      wn.offset.x += wdt * 0.012; wn.offset.y += wdt * 0.021;
      if (rain.visible) rain.userData.step(wdt);
    }
    // (the very first picture is drawn unseen: with the dimension lines, so that nothing is new when they appear)
    if (!shown) dimGroup.visible = true;
    composer.render();
    submitted();
    if (!shown) tellDims();
    lastDraw = t;
    dirty = false;
    afterRest = rest && weak;
    if (!shown) {
      shown = true;
      if (opts.onReady) opts.onReady();
    }
    if (callouts.length && placeCallouts(dt, box.w, box.h)) { lastMotion = t; dirty = true; }
    if (showDims && !labelLayer.hidden) {
      for (const k in labels) {
        const L = labels[k];
        if (!L.on) { L.el.style.display = 'none'; continue; }
        tmp.copy(L.pos).project(camera);
        L.el.style.display = tmp.z > 1 ? 'none' : '';
        L.el.style.transform = `translate(-50%, -50%) translate(${(((tmp.x + 1) / 2) * box.w).toFixed(1)}px, ${(((1 - tmp.y) / 2) * box.h).toFixed(1)}px)`;
      }
    }
  }
  requestAnimationFrame(frame);

  let autoBefore = false, cancelled = false;
  controls.addEventListener('start', () => {
    autoBefore = controls.autoRotate; cancelled = false;
    dragging = true; userMoved = true; controls.autoRotate = false; fly.t = 1;
    if (opts.onInteract && !opts.embed) opts.onInteract();
  });
  if (opts.embed) {
    // a vertical swipe that the browser turns into a page scroll cancels the pointer: that was no interaction
    // (capture: runs before the controls' own handler, which ends the gesture)
    renderer.domElement.addEventListener('pointercancel', () => { cancelled = true; controls.autoRotate = autoBefore; }, { capture: true });
    controls.addEventListener('end', () => { if (!cancelled && opts.onInteract) opts.onInteract(); });
  }
  applyLights();

  // Every change from outside is drawn at once and counts as motion, so that a device which needs the lower
  // resolution stays responsive while a slider is dragged and sharpens again when the hand is off it.
  const edit = (fn) => (...args) => { dirty = true; lastMotion = performance.now(); return fn(...args); };

  return {
    debug: { scene, renderer, sun, hemi, camera, controls, fly, gov, apart: () => anim.explode, quality: () => ({ ratio, full: gov.full, sustained: gov.sustained }) },
    update: edit(update),
    setMode: edit(setMode),
    setNight: edit((on) => setMode(on ? 'night' : 'studio')),
    setView: edit(setView),
    setDims: edit(setDims),
    setProps: edit(setProps),
    setTime: edit(setTime),
    setRain: edit(setRain),
    setFurniture: edit(setFurniture),
    setAutoRotate: edit(setAutoRotate),
    resetView: edit(resetView),
    setExplode: edit(setExplode),
    assemble: edit(assemble),
    setFocus: edit(setFocus),
    setCallouts: edit(setCallouts),
    isReady: () => shown,
    // always at full resolution, whatever the picture is doing
    snapshot(assembled) {
      setRatio(gov.full);
      const was = anim.explode;
      if (assembled && was) {
        // the finished product, whatever the exploded view is doing: put it together, take the picture, go on
        const wanted = target.explode;
        const show = (x) => { anim.explode = x; placeUnits(); reframe(); tellDims(); camera.lookAt(controls.target); renderer.shadowMap.needsUpdate = true; };
        show(0);
        let url;
        try { url = this.snapshot(); } finally { show(was); target.explode = wanted; dirty = true; }
        return url;
      }
      composer.render();
      const src = renderer.domElement;
      const notes = anim.explode > 0.03 ? callouts.filter((L) => L.alpha > 0.5) : [];
      const dims = showDims && !labelLayer.hidden;
      if (!dims && !notes.length) return src.toDataURL('image/png');
      // the dimension texts are HTML over the canvas: draw them into the picture, so the lines keep their numbers
      const out = document.createElement('canvas');
      out.width = src.width; out.height = src.height;
      const g = out.getContext('2d');
      g.drawImage(src, 0, 0);
      const r = container.getBoundingClientRect();
      g.scale(src.width / Math.max(1, r.width), src.height / Math.max(1, r.height));
      for (const L of notes) {
        const ex = L.x + L.w / 2 < L.ax ? L.x + L.w : L.x, ey = L.y + L.h / 2;
        g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex + (L.ax - ex) * 0.35, ey); g.lineTo(L.ax, L.ay);
        g.lineWidth = 1.2; g.strokeStyle = 'rgba(228, 211, 180, 0.8)'; g.stroke();
        g.beginPath(); g.arc(L.ax, L.ay, 3.5, 0, 7); g.fillStyle = '#e4d3b4'; g.fill();
        g.beginPath(); if (g.roundRect) g.roundRect(L.x, L.y, L.w, L.h, 12); else g.rect(L.x, L.y, L.w, L.h);
        g.fillStyle = 'rgba(20, 19, 18, 0.82)'; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(228, 211, 180, 0.35)'; g.stroke();
        const box = L.el.getBoundingClientRect();
        g.textAlign = 'left'; g.textBaseline = 'middle';
        for (const node of L.el.children) {
          const cs = getComputedStyle(node), nr = node.getBoundingClientRect();
          if (!nr.width) continue;
          g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.fillStyle = cs.color;
          // break the lines where the page does
          const lh = parseFloat(cs.lineHeight) || nr.height, words = node.textContent.split(' ');
          let row = '', y = L.y + nr.top - box.top + lh / 2;
          const x = L.x + nr.left - box.left;
          for (const word of words) {
            if (row && g.measureText(row + ' ' + word).width > nr.width + 1) { g.fillText(row, x, y); row = word; y += lh; } else row = row ? row + ' ' + word : word;
          }
          g.fillText(row, x, y);
        }
      }
      if (dims) for (const k in labels) {
        const L = labels[k];
        const text = L.el.textContent;
        if (!L.on || !text) continue;
        tmp.copy(L.pos).project(camera);
        if (tmp.z > 1) continue;
        const x = ((tmp.x + 1) / 2) * r.width, y = ((1 - tmp.y) / 2) * r.height;
        const cs = getComputedStyle(L.el);
        const fs = parseFloat(cs.fontSize) || 15;
        g.font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
        const bw = g.measureText(text).width + fs * 1.37, bh = fs * 1.9;
        g.beginPath();
        if (g.roundRect) g.roundRect(x - bw / 2, y - bh / 2, bw, bh, bh / 2); else g.rect(x - bw / 2, y - bh / 2, bw, bh);
        g.fillStyle = 'rgba(20, 19, 18, 0.72)'; g.fill();
        g.lineWidth = 1; g.strokeStyle = 'rgba(228, 211, 180, 0.45)'; g.stroke();
        g.fillStyle = cs.color || '#f4efe7'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(text, x, y + fs * 0.04);
      }
      return out.toDataURL('image/png');
    },
    dispose() {
      disposed = true; cancelAnimationFrame(raf);
      if (io) io.disconnect(); if (ro) ro.disconnect();
      container.removeChild(renderer.domElement); container.removeChild(labelLayer); container.removeChild(calloutLayer);
      // three.js polls the programs it is compiling: release the renderer only once that has finished
      const release = () => { composer.dispose(); renderer.dispose(); };
      if (compiling) compiling.then(release, release); else release();
    }
  };
}

let support; // 'none', 'software' (drawn by the processor) or 'gpu'; asked once per page
function webglSupport() {
  if (support) return support;
  support = 'none';
  try {
    const c = document.createElement('canvas');
    const gl = window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'));
    if (gl) {
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
      support = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name) ? 'software' : 'gpu';
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext(); // only a question: give the context back
    }
  } catch (e) { /* no WebGL */ }
  return support;
}

export const webglAvailable = () => webglSupport() !== 'none';
/** WebGL without a graphics chip (old PC, remote desktop): it works, but slowly and at the expense of the page. */
export const softwareWebgl = () => webglSupport() === 'software';
