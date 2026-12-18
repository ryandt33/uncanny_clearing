import { clamp, add, nrm } from '../core/math';
import { WY, wetD, forestD, CLEARING_SCALE, edgeR, ter } from '../world/terrain';
import { SP } from '../world/species';
import { trees, tree } from '../world/layout';
import { S, W, cam, cg, YM, flags, ST, STYLES, AL } from '../sim/state';
import { randomSeed } from '../sim/alien';
import { advanceClock } from '../sim/clock';
import { saveQuality } from '../gl/quality';

// The HUD and everything the visitor does: look, walk, zoom, plant, scrub time, change weather.
// Saplings persist in localStorage. R is the renderer (camera for picking, ripples, the GI toggle).
export function createControls(R) {
  const $ = (i) => document.getElementById(i),
    cv = $('gl');
  // ===== controls =====
  const SEAS = ['Spring', 'Summer', 'Autumn', 'Winter'],
    MON = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];
  const rY = $('yr'),
    rS = $('se'),
    rD = $('td'),
    st = $('status'),
    note = $('note');
  let noteT = 0;
  const say = (t) => {
    note.textContent = t;
    note.hidden = false;
    noteT = S.t + 5;
  };
  const wname = () =>
    W.snow > 0.35
      ? 'snow'
      : W.storm
        ? 'thunderstorm'
        : W.rain > 0.6
          ? 'heavy rain'
          : W.rain > 0.15
            ? 'light rain'
            : W.fog > 0.4
              ? 'mist'
              : W.cov > 0.8
                ? 'overcast'
                : W.cov > 0.5
                  ? 'cloudy'
                  : W.cov > 0.25
                    ? 'fair'
                    : 'clear';
  function hud(force) {
    const s = S.T - Math.floor(S.T),
      h = Math.floor(S.tod),
      m = Math.floor(((S.tod - h) * 60) / 10) * 10;
    const t = `${SEAS[Math.floor(s * 4) % 4]}, year ${Math.floor(S.T) + 1} · ${h}:${String(m).padStart(2, '0')} · ${wname()}, ${Math.round(W.temp)}°C`;
    if (st.textContent !== t) st.textContent = t;
    if (document.activeElement !== rY || S.play) rY.value = S.T;
    rS.value = s;
    rD.value = S.tod;
    $('yo').textContent = 'Year ' + (Math.floor(S.T) + 1);
    $('so').textContent = MON[Math.floor(s * 12 + 2) % 12];
    $('do').textContent = `${h}:${String(m).padStart(2, '0')}`;
  }
  const marks = () => {
    R.clearing();
    $('marks').replaceChildren(
      ...trees
        .filter((t) => t.user)
        .map((t) => {
          const i = document.createElement('i');
          i.style.left = (Math.max(0, t.b) / YM) * 100 + '%';
          return i;
        }),
    );
    $('undo').hidden = !trees.some((t) => t.user);
  };
  const KEY = 'living-meadow-1',
    save = () => {
      try {
        localStorage.setItem(
          KEY,
          JSON.stringify(
            trees.filter((t) => t.user).map((t) => [+t.x.toFixed(2), +t.z.toFixed(2), +t.b.toFixed(3), t.k, t.i]),
          ),
        );
      } catch (e) {}
    };
  try {
    for (const [x, z, b, k, i] of JSON.parse(localStorage.getItem(KEY) || '[]').slice(0, 40))
      if (SP[k] && isFinite(x + z + b) && Math.hypot(x, z) < 70) {
        let X = x,
          Z = z;
        for (let a = 0; wetD(X, Z) < 0.5 && a < 400; a++) {
          X = x + Math.cos(a * 2.4) * a * 0.02;
          Z = z + Math.sin(a * 2.4) * a * 0.02;
        }
        trees.push(tree(X, Z, b, k, i | 0, { user: 1 }));
      }
  } catch (e) {}
  function plant(x, z) {
    if (forestD(x, z) > 0) return say('That’s under the forest. Plant in the clearing.');
    if (wetD(x, z) < 0.5) return say('Too wet here. Plant on drier ground.');
    const nb = trees.find(
      (t) => Math.hypot(t.x - x, t.z - z) < (t.bush ? 0.8 : t.b < S.T - 12 ? 1.6 : 0.7) && t.b < S.T,
    );
    if (nb) return say('Too close to another tree. Give it some room.');
    const n = trees.filter((t) => t.user);
    if (n.length >= 40) return say('The meadow is full. Undo a sapling to plant another.');
    const i = 10 + (n.filter((t) => t.k === S.sp).length % 10);
    const t = tree(x, z, S.T - 1.15, S.sp, i, { user: 1, pop: S.t });
    trees.push(t);
    say(`${SP[S.sp].n} planted. Move the year slider to see it grow.`);
    marks();
    save();
    return t;
  }
  function ground(ex, ey) {
    const C = R.C,
      r = cv.getBoundingClientRect(),
      x = ((ex - r.left) / r.width) * 2 - 1,
      y = 1 - ((ey - r.top) / r.height) * 2,
      d = nrm(add(add(C.w, C.u, x * C.fx), C.v, y * C.fy));
    let t = 0.2;
    for (let i = 0; i < 500 && t < 160; i++) {
      const p = add(C.p, d, t),
        h = p[1] - Math.max(ter(p[0], p[2]), WY);
      if (h < 0.01) return p;
      t += Math.max(h * 0.6, 0.015);
    }
    return null;
  }
  const tool = (k) => {
    S.tool = k;
    for (const b of document.querySelectorAll('[data-t]')) b.setAttribute('aria-pressed', b.dataset.t === k);
    $('spec').hidden = k !== 'plant';
    cv.style.cursor = k === 'plant' ? 'crosshair' : 'grab';
    if (k === 'plant') say('Choose a tree, then click open ground to plant it.');
  };
  const pts = new Map();
  let pin = 0,
    mid = null,
    dn = null;
  const orbit = (x, y) => {
      cg.yaw -= x;
      cg.pitch = clamp(cg.pitch + y, -0.5, 0.95);
    },
    zoom = (k) => {
      cg.d = clamp(cg.d * k, 1.2, 34 * CLEARING_SCALE);
    },
    pan = (x, y) => {
      const k = cg.d * 0.0016 + 0.004;
      walk(-x * k, -y * k);
    };
  function walk(r, f) {
    /* r: right, f: toward viewer */ const a = cg.yaw;
    let X = cg.x + Math.cos(a) * r + Math.sin(a) * f,
      Z = cg.z - Math.sin(a) * r + Math.cos(a) * f;
    const l = Math.hypot(X, Z);
    const m = edgeR(Math.atan2(Z, X)) - 2;
    if (l > m) {
      X *= m / l;
      Z *= m / l;
    }
    cg.x = X;
    cg.z = Z;
  }
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('pointerdown', (e) => {
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (_) {}
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    dn = pts.size === 1 ? [e.clientX, e.clientY, e.button] : null;
    pin = 0;
    mid = null;
  });
  cv.addEventListener('pointermove', (e) => {
    const q = pts.get(e.pointerId);
    if (!q) return;
    const x = e.clientX - q[0],
      y = e.clientY - q[1];
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size > 1) {
      const [a, b] = [...pts.values()],
        d = Math.hypot(a[0] - b[0], a[1] - b[1]),
        m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (pin) {
        zoom(pin / Math.max(d, 1));
        pan(m[0] - mid[0], m[1] - mid[1]);
      }
      pin = d;
      mid = m;
      dn = null;
      return;
    }
    if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 5) return;
    const b = dn ? dn[2] : up.b;
    if (dn) {
      up.b = dn[2];
      dn = null;
    }
    if (S.tool === 'move' || b === 2 || e.shiftKey) pan(x, y);
    else orbit(x * 0.005, y * 0.004);
  });
  function up(e) {
    pts.delete(e.pointerId);
    pin = 0;
    if (dn && e.type === 'pointerup' && dn[2] === 0) {
      const p = ground(e.clientX, e.clientY);
      if (p) {
        if (S.tool === 'plant') plant(p[0], p[2]);
        else if (wetD(p[0], p[2]) < -0.1 && W.ice < 0.3) {
          R.ripple(p[0], p[2]);
        }
      }
    }
    dn = null;
  }
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(Math.exp(clamp(e.deltaY, -200, 200) * 0.0011));
    },
    { passive: false },
  );
  const keys = new Set();
  const KM = {
    w: 1,
    a: 1,
    s: 1,
    d: 1,
    ArrowUp: 1,
    ArrowDown: 1,
    ArrowLeft: 1,
    ArrowRight: 1,
    q: 1,
    e: 1,
    '+': 1,
    '=': 1,
    '-': 1,
  };
  cv.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (KM[k] && !e.ctrlKey && !e.metaKey) {
      keys.add(k);
      e.preventDefault();
    } else if (k === 'g') {
      R.gi = R.gi ? 0 : 1;
      say(R.gi ? 'Bounced light on.' : 'Bounced light off.');
    } else if (k === ' ') {
      e.preventDefault();
      play(!S.play);
    }
  });
  addEventListener('keyup', (e) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
  cv.addEventListener('blur', () => keys.clear());
  for (const b of document.querySelectorAll('[data-t]')) b.onclick = () => tool(b.dataset.t);
  for (const b of document.querySelectorAll('[data-s]'))
    b.onclick = () => {
      S.sp = b.dataset.s;
      for (const c of document.querySelectorAll('[data-s]')) c.setAttribute('aria-pressed', c === b);
    };
  $('undo').onclick = () => {
    for (let i = trees.length - 1; i >= 0; i--)
      if (trees[i].user) {
        trees.splice(i, 1);
        break;
      }
    marks();
    save();
    say('Last sapling removed.');
  };
  function play(v) {
    if (v && S.T >= YM - 0.001) S.T = 0;
    S.play = v;
    $('play').textContent = v ? 'Pause' : 'Play';
    $('play').setAttribute('aria-pressed', !v);
  }
  $('play').onclick = () => play(!S.play);
  $('speed').onchange = (e) => {
    S.yr = +e.target.value;
  };
  $('day').onchange = (e) => {
    S.day = +e.target.value;
  };
  $('wx').onchange = (e) => {
    S.wx = e.target.value;
    flags.fast = 3;
  };
  const quality = $('quality');
  quality.value = R.quality;
  quality.onchange = () => {
    R.setQuality(quality.value);
    saveQuality(R.quality);
  };
  // style: a preset sets every control; moving a control makes the style Custom. The renderer eases toward ST.
  const sIn = [...document.querySelectorAll('#styd input')];
  const sSet = (v) => {
    for (const k in ST) ST[k] = 0;
    Object.assign(ST, v);
    sIn.forEach((i) => (i.value = ST[i.dataset.k]));
  };
  // alien world: a mode and a seed; Randomize draws a new seed (and picks Xeno if the world was Earth)
  const alSet = () => {
    AL.mode = +$('alM').value;
    AL.seed = Math.max(1, Math.floor(+$('alSd').value) || 1);
    flags.fast = 3;
  };
  $('alM').onchange = alSet;
  $('alSd').onchange = alSet;
  $('alRn').onclick = () => {
    $('alSd').value = randomSeed();
    if ($('alM').value === '0') $('alM').value = '2';
    alSet();
  };
  $('sty').onchange = (e) => {
    if (STYLES[e.target.value]) sSet(STYLES[e.target.value]);
    else $('styd').open = true;
  };
  sIn.forEach(
    (i) =>
      (i.oninput = () => {
        ST[i.dataset.k] = +i.value;
        $('sty').value = 'custom';
      }),
  );
  rY.oninput = () => {
    S.T = Math.min(+rY.value, YM - 0.0005);
    flags.fast = 3;
    hud();
  };
  rS.oninput = () => {
    S.T = Math.min(Math.floor(S.T) + Math.min(+rS.value, 0.999), YM - 0.0005);
    flags.fast = 3;
    hud();
  };
  rD.oninput = () => {
    S.tod = +rD.value % 24;
    flags.fast = 3;
    hud();
  };
  $('hide').onclick = () => {
    const p = $('panel');
    p.hidden = !p.hidden;
    $('hide').textContent = p.hidden ? 'Show' : 'Hide';
    $('hide').setAttribute('aria-expanded', !p.hidden);
  };
  const more = (v) => {
    $('sky').hidden = !v;
    $('moreb').setAttribute('aria-expanded', v);
  };
  $('moreb').onclick = () => more($('sky').hidden);
  if (innerWidth > 1000 && innerHeight > 640) more(true);
  $('full').onclick = () => {
    const q = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    q?.catch?.(() => say('Full screen isn’t available here.'));
  };
  // per frame: move time on, ease the camera, walk with held keys, retire the note
  function update(dt) {
    if (advanceClock(dt)) play(false);
    const k = 1 - Math.exp(-dt * 9);
    for (const q in cg) cam[q] += (cg[q] - cam[q]) * k;
    const v = dt * (cg.d * 0.45 + 1.2);
    if (keys.size) {
      const K = (c) => keys.has(c);
      walk(
        ((K('d') || K('ArrowRight')) - (K('a') || K('ArrowLeft'))) * v,
        ((K('s') || K('ArrowDown')) - (K('w') || K('ArrowUp'))) * v,
      );
      if (K('q')) orbit(dt * 1.1, 0);
      if (K('e')) orbit(-dt * 1.1, 0);
      if (K('+') || K('=')) zoom(1 - dt);
      if (K('-')) zoom(1 + dt);
    }
    if (!note.hidden && S.t > noteT) note.hidden = true;
  }
  return { hud, marks, tool, play, say, plant, ground, update, note };
}
