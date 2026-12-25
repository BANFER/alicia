'use strict';
/* ==========================================================
   EL JARDÍN DE ALICIA — arte: imágenes, pantalla, sonido
   ========================================================== */
const $ = id => document.getElementById(id);
const ver = (id, si) => $(id).classList.toggle('oculto', !si);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mezcla = (a, b, t) => a + (b - a) * t;
const azar = (a, b) => a + Math.random() * (b - a);
const sem = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/* ---------- pantalla ---------- */
const cv = $('c'), cx = cv.getContext('2d');
const VH = 844;            // alto del mundo en unidades propias
let VW = 390, K = 1, DPR = 1;
function medir() {
  DPR = Math.min(window.devicePixelRatio || 1, 2.5);
  const w = window.innerWidth, h = window.innerHeight;
  cv.width = Math.round(w * DPR); cv.height = Math.round(h * DPR);
  K = h / VH; VW = w / K;
}
addEventListener('resize', medir);
addEventListener('orientationchange', () => setTimeout(medir, 350));
medir();

if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {   // iPhones viejitos
  this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
};

/* ---------- imágenes ---------- */
const NOMBRES = [
  'ali_w0','ali_w1','ali_w2','ali_paso','ali_frente','ali_dibuja','ali_feliz','ali_hinca',
  'taco_w0','taco_w1','taco_w2','taco_w3','taco_sienta','taco_duerme','taco_cava','taco_salta',
  'it_rosa','it_girasol','it_tulipan','it_margarita','it_magica','it_horchata','it_hueso','it_regalo',
  'ar_ventana','ar_balcon','ar_redonda','ar_cuadrada','ar_puerta','ar_buga','ar_palma','ar_farol',
  'casa_0','casa_1','casa_2','casa_3',
  'bg_calle','bg_calle_p','bg_flores','bg_flores_p','bg_valle','bg_valle_p','bg_noche','bg_noche_p',
];
const IMG = {};
function cargar(avance) {
  let n = 0;
  return Promise.all(NOMBRES.map(nom => new Promise(ok => {
    const im = new Image();
    const fin = () => { avance(++n / NOMBRES.length); ok(); };
    im.onload = () => { IMG[nom] = im; fin(); };
    im.onerror = () => {               // un segundo intento por si falla el internet
      const im2 = new Image();
      im2.onload = () => { IMG[nom] = im2; fin(); };
      im2.onerror = fin;
      im2.src = 'img/' + nom + '.webp?2';
    };
    im.src = 'img/' + nom + '.webp';
  })));
}

/* dibuja una figura parada en (x, y): y es el piso */
function figura(c, nom, x, y, alto, o) {
  const im = IMG[nom]; if (!im) return;
  o = o || {};
  const e = alto / im.height, w = im.width * e;
  c.save();
  c.translate(x, y);
  if (o.giro) c.rotate(o.giro);
  c.scale((o.voltea ? -1 : 1) * (o.sx || 1), o.sy || 1);
  if (o.alfa !== undefined) c.globalAlpha *= o.alfa;
  c.drawImage(im, -w / 2 + (o.dx || 0), -alto, w, alto);
  c.restore();
}

/* ---------- la flor que ella diseña ---------- */
const COLORES = ['#e2342f', '#ff8fb8', '#ff9d3b', '#ffd23f', '#9b6bd6', '#4a90d9', '#ffffff', '#3f9b57'];
function pintarFlor(c, F, R) {
  for (const t of F.trazos) {
    for (let k = 0; k < F.n; k++) for (let esp = 0; esp < 2; esp++) {
      c.save();
      c.rotate(k * Math.PI * 2 / F.n);
      if (esp) c.scale(-1, 1);
      c.beginPath();
      t.p.forEach((p, i) => i ? c.lineTo(p[0] * R, p[1] * R) : c.moveTo(p[0] * R, p[1] * R));
      c.lineJoin = c.lineCap = 'round';
      if (t.relleno) { c.closePath(); c.fillStyle = t.c; c.fill(); c.lineWidth = R * .028; c.strokeStyle = '#3b2418'; c.stroke(); }
      else { c.lineWidth = R * .055; c.strokeStyle = t.c; c.stroke(); }
      c.restore();
    }
  }
  c.beginPath(); c.arc(0, 0, R * .15, 0, 7);
  c.fillStyle = '#ffc93c'; c.fill(); c.lineWidth = R * .03; c.strokeStyle = '#3b2418'; c.stroke();
}
let florCache = null;
function hornearFlor(F) {
  if (!F || !F.trazos.length) { florCache = null; return; }
  const s = 260, k = document.createElement('canvas'); k.width = k.height = s;
  const c = k.getContext('2d'); c.translate(s / 2, s / 2); pintarFlor(c, F, s / 2 - 8);
  florCache = k;
}
/* flor de ella con tallo, parada en (x,y) */
function florPropia(c, x, y, alto, vaiven, e) {
  if (!florCache) { figura(c, 'it_margarita', x, y, alto * (e || 1)); return; }
  e = e === undefined ? 1 : e;
  const h = alto * e, r = alto * .30 * Math.min(1, e * 1.1), dx = Math.sin(vaiven || 0) * alto * .05;
  c.save(); c.translate(x, y);
  c.lineCap = 'round';
  for (const [w, col] of [[alto * .07 + 2, '#3b2418'], [alto * .045, '#4c9a52']]) {
    c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(dx * -.6, -h * .4, dx, -(h - r)); c.stroke();
  }
  for (const s of [-1, 1]) {
    c.save(); c.translate(0, -h * .28); c.rotate(s * .9); c.scale(e, e);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(alto * .09, -alto * .12, 0, -alto * .24); c.quadraticCurveTo(-alto * .09, -alto * .12, 0, 0);
    c.fillStyle = '#5fae62'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#3b2418'; c.stroke(); c.restore();
  }
  c.translate(dx, -(h - r)); c.rotate(dx * .02);
  c.drawImage(florCache, -r, -r, r * 2, r * 2);
  c.restore();
}

/* ---------- sonido: cajita de música, sin archivos ---------- */
let AC = null, salida = null, musicaOn = true, pieza = 'jardin', notaT = 0, notaI = 0;
function audio() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      salida = AC.createGain(); salida.gain.value = .9;
      const eco = AC.createDelay(1), re = AC.createGain(), hu = AC.createGain();
      eco.delayTime.value = .27; re.gain.value = .3; hu.gain.value = .28;
      salida.connect(AC.destination); salida.connect(hu); hu.connect(eco); eco.connect(re); re.connect(eco); eco.connect(AC.destination);
      notaT = AC.currentTime + .2;
      setInterval(tocar, 90);
    } catch (e) { AC = null; }
  }
  if (AC && AC.state !== 'running') AC.resume();
}
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function campana(m, t, v, d) {
  if (!AC) return;
  const o = AC.createOscillator(), p = AC.createOscillator(), g = AC.createGain(), g2 = AC.createGain();
  o.type = 'sine'; o.frequency.value = hz(m); p.type = 'sine'; p.frequency.value = hz(m) * 3.01; g2.gain.value = .16;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + (d || 1.3));
  o.connect(g); p.connect(g2); g2.connect(g); g.connect(salida);
  o.start(t); p.start(t); o.stop(t + (d || 1.3) + .05); p.stop(t + (d || 1.3) + .05);
}
function ruido(d, f, v) {
  if (!AC) return;
  const n = Math.floor(AC.sampleRate * d), b = AC.createBuffer(1, n, AC.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = AC.createBufferSource(), q = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = .8; g.gain.value = v;
  s.connect(q); q.connect(g); g.connect(salida); s.start();
}
const SON = {
  toque: () => AC && campana(84, AC.currentTime, .06, .3),
  flor: n => AC && [0, 4, 7].forEach((k, i) => campana(76 + k + (n % 5), AC.currentTime + i * .06, .11, .7)),
  listo: () => AC && [60, 64, 67, 72, 76, 79].forEach((m, i) => campana(m + 12, AC.currentTime + i * .08, .1, 1.2)),
  brota: () => AC && campana(72 + [0, 2, 4, 7, 9][Math.floor(Math.random() * 5)], AC.currentTime, .035, .5),
  lapiz: () => ruido(.05, 3200, .05),
  hielo: () => { ruido(.12, 6000, .06); AC && campana(96 + Math.floor(Math.random() * 6), AC.currentTime, .025, .4); },
  fuego: () => ruido(.16, 500, .16),
  no: () => AC && campana(52, AC.currentTime, .12, .5),
  guau: () => {
    if (!AC) return;
    for (const dt of [0, .2]) {
      const t = AC.currentTime + dt, o = AC.createOscillator(), g = AC.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(310, t); o.frequency.exponentialRampToValueAtTime(130, t + .12);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.13, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + .14);
      const q = AC.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = 900;
      o.connect(q); q.connect(g); g.connect(salida); o.start(t); o.stop(t + .16);
    }
  },
};
/* Noche de paz (dominio público) */
const NOCHE = [
  [67,1.5],[69,.5],[67,1],[64,3],[67,1.5],[69,.5],[67,1],[64,3],[74,2],[74,1],[71,3],[72,2],[72,1],[67,3],
  [69,2],[69,1],[72,1.5],[71,.5],[69,1],[67,1.5],[69,.5],[67,1],[64,3],[69,2],[69,1],[72,1.5],[71,.5],[69,1],[67,1.5],[69,.5],[67,1],[64,3],
  [74,2],[74,1],[77,1.5],[74,.5],[71,1],[72,3],[76,3],[72,1.5],[67,.5],[64,1],[67,1.5],[65,.5],[62,1],[60,6],[0,3],
];
const AC_NOCHE = 'CCCCGGCCFFCCFFCCGGCCCGCCC'.split('');
const BAJO = { C: [48, 55, 64], G: [43, 55, 62], F: [41, 53, 60], A: [45, 57, 60], D: [50, 57, 65] };
const JARDIN = ['C', 'A', 'F', 'G', 'C', 'A', 'D', 'G'];
const MELO = [76,0,79,0,84,83,79,0, 76,0,72,0,74,76,0,0, 77,0,81,0,84,81,77,0, 79,0,74,0,71,74,0,0,
              76,79,0,84,0,88,86,84, 0,83,84,0,76,0,0,0, 81,0,77,0,74,77,81,0, 79,0,83,0,86,0,0,0];
let compT = 0;
function pasoMusica(t) {
  if (pieza === 'noche') {
    const b = .62, n = NOCHE[notaI % NOCHE.length];
    if (notaI % NOCHE.length === 0) compT = 0;
    if (n[0]) campana(n[0] + 12, t, .075, 1.9);
    let r = n[1];                                    // acompañamiento de vals
    for (let q = Math.ceil(compT); q < compT + r; q++) {
      const ac = BAJO[AC_NOCHE[Math.floor(q / 3) % AC_NOCHE.length]];
      campana(ac[q % 3] + (q % 3 ? 0 : 12), t + (q - compT) * b, q % 3 ? .02 : .04, 1.1);
    }
    compT += r; notaI++; return r * b;
  }
  const b = .27, i = notaI % 64, ac = BAJO[JARDIN[Math.floor(i / 8)]];
  if (i % 8 === 0) campana(ac[0] + 12, t, .05, 1.8);
  if (i % 4 === 2) campana(ac[1] + 12, t, .022, .9);
  if (i % 4 === 0 && i % 8) campana(ac[2] + 12, t, .022, .9);
  if (MELO[i] && (Math.floor(notaI / 64) % 3 !== 2 || i % 2 === 0)) campana(MELO[i], t, .05, 1.3);
  notaI++; return b;
}
function tocar() {
  if (!AC || AC.state !== 'running') return;
  if (notaT < AC.currentTime - .3) notaT = AC.currentTime + .1;
  while (notaT < AC.currentTime + .35) {
    if (!musicaOn) { notaT += .3; continue; }
    notaT += pasoMusica(notaT);
  }
}
function ponerPieza(p) { if (pieza !== p) { pieza = p; notaI = 0; compT = 0; if (AC) notaT = AC.currentTime + .4; } }
document.addEventListener('visibilitychange', () => {
  if (!AC) return;
  document.hidden ? AC.suspend() : AC.resume();
});
