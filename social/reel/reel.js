// render(t): dibuixa el fotograma del segon t. Tot es calcula a partir de t (sense animacions CSS),
// així cada fotograma surt igual cada vegada.
const S = D.S, L = D.L, TOT = D.T, TR = 0.32;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const io = (t, a, b) => cl((t - a) / (b - a));
const ease = x => 1 - Math.pow(1 - cl(x), 3);
const inout = x => { x = cl(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const back = x => { x = cl(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const DIR = [[1, 1], [-1, .5], [.6, -1], [-1, -.6], [0, 1], [1, -.3]];

function kb(ph, p, i, punch) {
  // Ken Burns amb una mica d'empenta al principi (punch)
  const [dx, dy] = DIR[i % DIR.length];
  const z = 1.06 + .12 * p + (punch ? .16 * (1 - ease(punch)) : 0);
  for (const k of $$('.kb', ph)) {
    const fg = k.classList.contains('fg');
    const tr = `translate(${dx * 2.2 * (p - .5)}%, ${dy * 1.6 * (p - .5)}%) scale(${fg ? 1 + (z - 1) * .45 : z})`;
    k.style.transform = fg ? 'translateY(-50%) ' + tr : tr;
  }
}
function words(el, t, t0, gap = .09, dy = 70) {
  $$('.w', el).forEach((w, j) => {
    const p = io(t, t0 + j * gap, t0 + j * gap + .42);
    w.style.opacity = ease(p * 1.6);
    w.style.transform = `translateY(${(1 - back(p)) * dy}px) rotate(${(1 - ease(p)) * (j % 2 ? 4 : -4)}deg) scale(${.85 + .15 * back(p)})`;
  });
}
function pop(el, t, t0, dy = 50, d = .45) {
  if (!el) return; const p = io(t, t0, t0 + d);
  el.style.opacity = ease(p * 1.4); el.style.transform = `translateY(${(1 - back(p)) * dy}px)`;
}
function shake(t, t0, amp = 14) {
  const p = io(t, t0, t0 + .35); if (p <= 0 || p >= 1) return '';
  const a = amp * (1 - p); return `translate(${Math.sin(p * 40) * a}px, ${Math.cos(p * 33) * a * .6}px)`;
}

const R = {
  gancho(el, e, t, i) {
    const ph = $$('.ph', el), n = ph.length, d = e.b - e.a, seg = d / n;
    ph.forEach((p, j) => { const a = e.a + j * seg; const on = t >= a && (j === n - 1 || t < a + seg + .05);
      p.style.opacity = on ? 1 : 0; if (on) kb(p, io(t, a, a + seg + .4), i + j, io(t, a, a + .55)); });
    words($('.top', el), t, e.a + .12, .1, 90);
    pop($('.sub', el), t, e.a + .9, 30);
    el.style.transform = shake(t, e.a + .5, 10);
  },
  fotos(el, e, t, i) {
    const ph = $$('.ph', el), n = ph.length, d = e.b - e.a + TR, seg = d / n;
    ph.forEach((p, j) => { const a = e.a + j * seg; const on = t >= a && (j === n - 1 || t < a + seg);
      p.style.opacity = on ? 1 : 0; if (on) kb(p, io(t, a, a + seg), i + j, io(t, a, a + .4)); });
    words($('.top', el), t, e.a + .15, .08, 70);
  },
  lista(el, e, t) {
    words($('.lh', el), t, e.a + .1, .07, 60);
    $$('.st', el).forEach((s, j) => {
      const v = e.veus[j] || [e.a + .6 + j * .7, e.a + 1.2 + j * .7];
      const p = io(t, v[0] - .2, v[0] + .25);
      s.style.opacity = ease(p * 1.5);
      s.style.transform = `translateX(${(1 - back(p)) * (j % 2 ? 160 : -160)}px)`;
      s.classList.toggle('act', t >= v[0] - .2 && t < v[1] + .1);
      const c = $('.ck', s), q = io(t, v[1] - .1, v[1] + .25);
      c.style.opacity = q; c.style.transform = `scale(${.3 + .7 * back(q)}) rotate(${(1 - q) * -40}deg)`;
    });
  },
  antesdespues(el, e, t, i) {
    const d = e.b - e.a, m = e.a + Math.min(1.6, d * .32);
    const A = $('.ph.a', el), B = $('.ph.d', el);
    A.style.opacity = 1; kb(A, io(t, e.a, m + .5), i, io(t, e.a, e.a + .5));
    const p = inout(io(t, m, m + .55));
    B.style.opacity = 1; B.style.clipPath = `inset(0 0 0 ${(1 - p) * 100}%)`;
    kb(B, io(t, m, e.b), i + 1, io(t, m, m + .6));
    const f = io(t, m - .02, m + .2); $('.flash', el).style.opacity = (f > 0 && f < 1) ? .55 * (1 - f) : 0;
    const ca = $('.chip.ca', el), cd = $('.chip.cd', el);
    pop(ca, t, e.a + .2, 40); if (t > m) ca.style.opacity = 1 - io(t, m, m + .3);
    pop(cd, t, m + .35, 40);
    words($('.top', el), t, e.a + .15, .08, 60);
    el.style.transform = shake(t, m + .05, 12);
  },
  dato(el, e, t) {
    pop($('.dk', el), t, e.a + .1, 30);
    const n = $('.num', el), p = ease(io(t, e.a + .3, e.a + Math.min(1.8, (e.b - e.a) * .5)));
    const v = (e.numero || 0) * p, dec = e.decimales || 0;
    n.textContent = v.toFixed(dec).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const dn = $('.dn', el); dn.style.transform = `scale(${.7 + .3 * back(io(t, e.a + .25, e.a + .8))})`; dn.style.opacity = ease(io(t, e.a + .25, e.a + .5));
    dn.style.transformOrigin = 'left center';
    pop($('.dl', el), t, e.a + .9, 40); pop($('.dnota', el), t, e.a + 1.3, 20);
  },
  mapa(el, e, t) {
    words($('.mt', el), t, e.a + .1, .08, 60);
    const pins = $$('.pin', el), n = pins.length, a0 = e.a + .7, a1 = e.b - .8, step = n > 1 ? (a1 - a0) / (n - 1) : 0;
    pins.forEach((g, j) => {
      const a = a0 + j * step, p = io(t, a, a + .45);
      g.style.opacity = ease(p * 1.5);
      const ln = $('.ln', g);
      if (ln) { ln.style.strokeDasharray = '1400'; ln.style.strokeDashoffset = 1400 * (1 - ease(io(t, a - .1, a + .4))); }
      const dt = $('.dt', g); dt.style.transformBox = 'fill-box'; dt.style.transformOrigin = 'center';
      dt.style.transform = `scale(${back(p)})`;
      const rp = $('.rp', g), q = io(t, a + .1, a + .9);
      rp.style.transformBox = 'fill-box'; rp.style.transformOrigin = 'center';
      rp.style.transform = `scale(${1 + q * 2.6})`; rp.style.opacity = q > 0 && q < 1 ? 1 - q : 0;
    });
    const gl = $('.glow', el); if (gl) gl.style.opacity = .6 + .4 * Math.sin(t * 3);
    $$('.ring', el).forEach((r, j) => { r.style.opacity = ease(io(t, e.a + .2 + j * .15, e.a + .7 + j * .15)); });
  },
  plano(el, e, t) {
    const v = e.veus, ini = e.intro || 0, np = e.npasos;
    const tRev = e.hayfinal && v.length ? v[v.length - 1][0] - .3 : e.b - 1.6;
    const pasT = k => (v[ini + k] ? v[ini + k][0] : e.a + .8 + k * 1.6);
    const A = $('.pl.a', el), B = $('.pl.d', el);
    A.style.transform = `scale(${1.02 + .07 * io(t, e.a, tRev)})`;
    // marques: cada una es dibuixa quan comença el seu pas
    $$('.mk', el).forEach(m => {
      const st = pasT(+m.dataset.p) + +m.dataset.j * .22, ss = $$('.s', m), n = ss.length;
      const p = io(t, st, st + .32 * n + .2);
      ss.forEach((s, q) => { const L = +s.dataset.l, pq = ease(cl(p * n - q)); s.style.strokeDashoffset = L * (1 - pq); });
      const et = $('.mket', m); if (et) { et.style.opacity = ease(io(t, st + .3, st + .6)); }
      m.style.opacity = t >= st ? 1 : 0;
    });
    // etiqueta del pas
    $$('.pchip:not(.fin)', el).forEach((c, k) => {
      const st = pasT(k), en = k + 1 < np ? pasT(k + 1) : tRev;
      const on = t >= st - .1 && t < en - .05; c.style.opacity = on ? ease(io(t, st - .1, st + .2)) : 0;
      c.style.transform = `translate(-50%, ${on ? (1 - back(io(t, st - .1, st + .3))) * 30 : 0}px)`;
    });
    const et = $('.pet', el); if (et) { et.style.opacity = t < (np ? pasT(0) - .1 : tRev) ? ease(io(t, e.a + .5, e.a + .9)) : 0; }
    // títol: el de l'inici i, al final, el del després
    const t1 = $('.pt1', el), t2 = $('.pt2', el);
    words(t1, t, e.a + .12, .08, 60); t1.style.opacity = 1 - io(t, tRev, tRev + .25);
    words(t2, t, tRev + .4, .08, 60); t2.style.display = t >= tRev + .3 ? '' : 'none'; t1.style.display = t >= tRev + .25 ? 'none' : '';
    t2.style.opacity = ease(io(t, tRev + .3, tRev + .55));
    // el després: cortina des de l'esquerra, flaix i zoom suau
    const p = inout(io(t, tRev, tRev + .6));
    B.style.opacity = t >= tRev ? 1 : 0; B.style.clipPath = `inset(0 0 0 ${(1 - p) * 100}%)`;
    B.style.transform = `scale(${1.1 - .08 * ease(io(t, tRev, e.b))})`;
    const f = io(t, tRev + .45, tRev + .75); $('.flash', el).style.opacity = (f > 0 && f < 1) ? .5 * (1 - f) : 0;
    pop($('.pchip.fin', el), t, tRev + .7, 30);
    const cf = $('.pchip.fin', el); cf.style.transform = `translate(-50%, ${(1 - back(io(t, tRev + .7, tRev + 1.15))) * 30}px)`;
    el.style.transform = shake(t, tRev + .5, 10);
  },
  cine(el, e, t) {
    const v = e.veus, n = e.nplanos;
    const st = k => (k === 0 ? e.a : v[k][0] - .06), en = k => (k + 1 < n ? st(k + 1) : e.b + .4);
    let cur = 0; for (let k = 0; k < n; k++) if (t >= st(k)) cur = k;
    $$('.cp', el).forEach((c, k) => {
      const on = k === cur || (k === cur - 1 && t < st(cur) + .16);
      c.style.opacity = on ? 1 : 0; c.style.zIndex = k === cur ? 2 : 1;
      if (!on) return;
      const a = st(k), b = en(k), p = io(t, a, b), pe = inout(p), m = c.dataset.m;
      let z = 1.12, x = 0, y = 0, r = 0;
      if (m === 'in') z = 1.08 + .26 * pe; else if (m === 'out') z = 1.34 - .24 * pe;
      else if (m === 'izq') { z = 1.22; x = 5 - 10 * pe; } else if (m === 'der') { z = 1.22; x = -5 + 10 * pe; }
      else if (m === 'sube') { z = 1.2; y = 5 - 10 * pe; } else if (m === 'baja') { z = 1.2; y = -5 + 10 * pe; }
      r = (k % 2 ? 1 : -1) * .8 * (pe - .5);
      // entrada en «latigazo»: s'entra lliscant amb desenfocament de moviment
      const w = io(t, a, a + .22), dir = k % 2 ? 1 : -1;
      x += dir * 22 * Math.pow(1 - w, 2) * (k ? 1 : 0);
      const blur = (k ? 16 * Math.pow(1 - w, 2) : 0) + 7 * Math.pow(1 - io(t, a + .1, a + .6), 2) * (k % 3 === 1 ? 1 : 0) + (k === 0 ? 10 * Math.pow(1 - io(t, a, a + .7), 2) : 0);
      const img = $('img', c);
      img.style.transform = `translate(${x}%, ${y}%) scale(${z}) rotate(${r}deg)`;
      img.style.filter = `blur(${blur.toFixed(1)}px) contrast(1.12) saturate(1.18) brightness(${(.92 + .12 * Math.sin(p * 3.1)).toFixed(3)})`;
      const sw = $('.sweep', c), q = io(t, a + .15, b);
      sw.style.transform = `translateX(${-120 + 240 * q}%) rotate(18deg)`; sw.style.opacity = .55 * Math.sin(Math.PI * q);
    });
    // flaix a cada tall
    const tc = cur ? st(cur) : -9, fp = io(t, tc, tc + .18);
    $('.flash', el).style.opacity = fp > 0 && fp < 1 ? .35 * (1 - fp) : 0;
    // partícules (pols o gotes) que suren davant de la càmera
    $$('.pt', el).forEach(pt => {
      const s = +pt.dataset.s, y = ((+pt.dataset.y - t * +pt.dataset.v) % 1 + 1) % 1, x = +pt.dataset.x + .02 * Math.sin(t * .7 + +pt.dataset.f);
      pt.style.transform = `translate(${x * 1080}px, ${y * 1920}px)`; pt.style.width = pt.style.height = s + 'px';
      pt.style.opacity = (.25 + .35 * Math.sin(t * 1.3 + +pt.dataset.f) ** 2) * (s > 14 ? .5 : 1); pt.style.filter = `blur(${s > 12 ? 3 : .6}px)`;
    });
    const g = $('.gra', el), fr = Math.floor(t * 24);
    g.style.backgroundPosition = `${(fr * 73) % 256}px ${(fr * 151) % 256}px`;
  },
  cierre(el, e, t) {
    const lg = $('.endlogo', el), p = io(t, e.a + .05, e.a + .55);
    lg.style.opacity = ease(p * 1.5); lg.style.transform = `scale(${.4 + .6 * back(p)}) rotate(${(1 - ease(p)) * -12}deg)`;
    pop($('.endname', el), t, e.a + .3, 40);
    pop($('.e1', el), t, e.a + .8, 30); pop($('.e2', el), t, e.a + 1.2, 30);
    pop($('.e3', el), t, e.a + 1.6, 20); pop($('.e4', el), t, e.a + 1.8, 20);
  },
};

let lastCap = '';
function caption(t) {
  let h = '';
  const e = S.find(s => t >= s.a && t < s.b + TR) || S[S.length - 1];
  const amagat = ['lista', 'cierre', 'mapa'].includes(e.tipo);
  const cap = $('#cap');
  if (e.tipo === 'cine') {
    cap.classList.add('cine'); cap.style.top = '430px';
    const ie = S.indexOf(e);
    for (const l of L) {
      if (l.e !== ie || t < l.a - .05 || t > l.b + .2) continue;
      const ws = l.s.split(' '), tot = l.s.length; let acc = 0; const tm = [];
      ws.forEach(w => { const a = l.a + (acc / tot) * (l.b - l.a); acc += w.length + 1; tm.push([a, l.a + (acc / tot) * (l.b - l.a)]); });
      const grups = []; let g = [], len = 0;
      ws.forEach((w, j) => { g.push(j); len += w.length + 1; if (len > 15 || /[.,;:?!]$/.test(w) || g.length >= 4) { grups.push(g); g = []; len = 0; } });
      if (g.length) grups.push(g);
      let ara = 0; ws.forEach((w, j) => { if (t >= tm[j][0]) ara = j; });
      const gr = grups.find(x => x.includes(ara)) || grups[0];
      const mig = Math.ceil(gr.length / 2);
      h = gr.map((j, q) => { const c = j < ara ? 'on' : j === ara ? 'now' : 'fut';
        return (q === mig && gr.length > 2 ? '<br>' : '') + `<span class="${c}">${ws[j].replace(/</g, '&lt;')}</span>`; }).join(' ');
    }
    if (h !== lastCap) { cap.innerHTML = h; lastCap = h; }
    return;
  }
  cap.classList.remove('cine');
  for (const l of L) {
    if (amagat || t < l.a - .05 || t > l.b + .25) continue;
    const ws = l.s.split(' '), tot = l.s.length; let acc = 0;
    h = '<span class="box">' + ws.map(w => { const st = l.a + (acc / tot) * (l.b - l.a); acc += w.length + 1;
      const fi = l.a + (acc / tot) * (l.b - l.a); const c = t >= fi ? 'on' : (t >= st ? 'now' : 'k');
      return `<span class="${c}">${w.replace(/</g, '&lt;')}</span>`; }).join(' ') + '</span>';
  }
  cap.style.top = e.tipo === 'dato' ? '1090px' : e.tipo === 'plano' ? '1330px' : '1170px';
  if (h !== lastCap) { cap.innerHTML = h; lastCap = h; }
}

window.render = function (t) {
  S.forEach((e, i) => {
    const el = document.getElementById('s' + i);
    const fi = i === S.length - 1 ? TOT + 1 : e.b + TR;
    if (t < e.a || t >= fi) { el.style.opacity = 0; el.style.zIndex = 0; return; }
    el.style.zIndex = 10 + i;
    // entrada: zoom «a través» (de més gran a la mida) i fosa ràpida
    const p = io(t, e.a, e.a + TR);
    el.style.opacity = i === 0 ? 1 : ease(p);
    R[e.tipo](el, e, t, i);
    const z = i === 0 ? 1 : 1.12 - .12 * ease(p);
    el.style.transform = (el.style.transform && el.style.transform.startsWith('translate') ? el.style.transform + ' ' : '') + `scale(${z})`;
  });
  caption(t);
  $('#bar').style.width = (100 * cl(t / TOT)) + '%';
};
