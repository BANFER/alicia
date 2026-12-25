'use strict';
/* ==========================================================
   EL JARDÍN DE ALICIA — juego
   hecho con cariño por BANFER · Navidad 2026
   ========================================================== */

/* ==========================================================
   1. TODOS LOS TEXTOS (para cambiarlos fácil, están aquí juntos)
   ========================================================== */
const TXT = {
  bienvenida: {
    h: 'Hola, Alicia',
    p: ['Esta es la versión del juego que te estaba preparando, y quería dártela en Navidad.',
        'Aquí tú eres la arquitecta: <b>lo que dibujes con el dedo se vuelve real.</b>',
        'No se puede perder y no hay prisa. Taco es tu ingeniero en jefe (duerme en horas de trabajo).'],
    b: '¡Vamos, Taco!',
  },
  niveles: ['El pueblo sin terminar', 'La florería', 'Hielo y fuego', 'La casa de Taco', 'Tu casa'],
  carta: {
    h: 'Feliz Navidad, Alicia',
    p: ['Esta era la versión que te estaba preparando. Como sé que te gusta dibujar, la arquitectura y las flores, quise que todo lo que te gusta cupiera en este juego.',
        'Quería que la tuvieras en Navidad. No tienes que contestarme nada, solo espero que te haya sacado una sonrisa.',
        'Que te la pases muy bonito, y dale un abrazo a Taco de mi parte.'],
    f: '— Banfer',
  },
};

/* ==========================================================
   2. ESTADO
   ========================================================== */
const GUARDA = 'jardin-alicia-1';
let S = { nivel: 0, flores: 0, flor: null, casita: 0, casa: null };
try { S = Object.assign(S, JSON.parse(localStorage.getItem(GUARDA) || '{}')); } catch (e) {}
const guardar = () => { try { localStorage.setItem(GUARDA, JSON.stringify(S)); } catch (e) {} };
hornearFlor(S.flor);

const PRISA = clamp(+(new URLSearchParams(location.search).get('v') || 1), 1, 12);   // ?v=6 solo para probar rápido
const PISO = 640;
const FLORES = ['it_rosa', 'it_girasol', 'it_tulipan', 'it_margarita'];
let T = 0, modo = 'portada';
let M = null;                       // mundo actual
const A = { x: 0, y: PISO, modo: 'quieta', cara: 1, paso: 0, rap: 0 };
const P = { x: 0, y: PISO, modo: 'sigue', cara: 1, paso: 0, quieto: 0, brinco: 0 };
let rastro = [], partes = [], cam = 0, foco = null, esperas = [];

const hasta = fn => new Promise(ok => esperas.push({ fn, ok }));
const pausa = s => { const f = T + s; return hasta(() => T >= f); };

/* ==========================================================
   3. MUNDO
   ========================================================== */
const LINEA = { calle: .823, flores: .82, valle: .83, noche: .70 };   // dónde está el piso en cada fondo
function mundo(o) {
  M = Object.assign({ largo: 2000, fondo: 'calle', huecos: [], cosas: [], plantas: [], obst: [], montones: [], pintado: 0, pintaA: 0, casita: null, tinta: null, juntas: 0, total: 0 }, o);
  M.total = M.cosas.filter(c => c.flor).length;
  Object.assign(A, { x: 60, y: PISO, modo: 'quieta', cara: 1, rap: 0, meta: 60 });
  Object.assign(P, { x: -20, y: PISO, modo: 'sigue', cara: 1, brinco: 0 });
  rastro = [{ x: -40, y: PISO }, { x: 60, y: PISO }]; partes = []; cam = 0; foco = null; esperas = [];
  M.pintado = 150; hudFlores();
}
const hudFlores = () => { $('nflores').textContent = M && M.total ? M.juntas + '/' + M.total : S.flores; };
const cosaFlor = (x, y, i) => ({ x, y, flor: true, img: FLORES[i % 4], f: azar(0, 6) });

function chispas(x, y, n, tipo) {
  for (let i = 0; i < n; i++) partes.push({ x, y, vx: azar(-90, 90), vy: azar(-190, -30), t: 0, d: azar(.7, 1.5), g: azar(0, 6), tipo, c: COLORES[Math.floor(azar(0, 6))], r: azar(4, 9) });
}

function moverA(d) {
  const nx = A.x + d;
  A.cara = d < 0 ? -1 : 1; A.x = nx; A.paso += Math.abs(d);
}
function deja() {
  const u = rastro[rastro.length - 1];
  if (Math.hypot(u.x - A.x, u.y - A.y) > 4) { rastro.push({ x: A.x, y: A.y }); if (rastro.length > 700) rastro.shift(); }
}
function atras(dist) {                              // punto del camino, dist unidades detrás de Alicia
  let r = dist, b = { x: A.x, y: A.y };
  for (let i = rastro.length - 1; i >= 0; i--) {
    const a = rastro[i], d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d >= r) return { x: mezcla(b.x, a.x, r / d), y: mezcla(b.y, a.y, r / d) };
    r -= d; b = a;
  }
  return b;
}

function paso(dt) {
  T += dt;
  if (M && modo === 'nivel') {
    const vel = A.rap > 0 ? 235 : 135;
    if (A.rap > 0) { A.rap -= dt; if (Math.random() < dt * 14) partes.push({ x: A.x - 20, y: A.y - azar(5, 110), vx: -50, vy: -10, t: 0, d: .6, g: 0, tipo: 'punto', c: '#ff9fb9', r: 5 }); }
    if (A.modo === 'camina') {
      const d = Math.min(vel * dt, Math.abs(A.meta - A.x)) * Math.sign(A.meta - A.x);
      if (Math.abs(A.meta - A.x) < 1) { A.x = A.meta; A.modo = 'quieta'; } else moverA(d);
      A.y = PISO;
    } else if (A.modo === 'puente') {
      A.s += vel * dt;
      const c = A.camino; let i = A.i;
      while (i < c.length - 1 && c[i + 1].s < A.s) i++;
      A.i = i;
      if (i >= c.length - 1) { const u = c[c.length - 1]; A.x = u.x; A.y = PISO; A.modo = 'quieta'; }
      else {
        const a = c[i], b = c[i + 1], t = (A.s - a.s) / (b.s - a.s || 1), nx = mezcla(a.x, b.x, t);
        if (Math.abs(nx - A.x) > .15) A.cara = nx < A.x ? -1 : 1;
        A.x = nx; A.y = mezcla(a.y, b.y, t); A.paso += vel * dt;
      }
    }
    deja();
    M.pintado = Math.max(M.pintado, A.x + 90);
    if (M.pintaA > M.pintado) M.pintado = Math.min(M.pintaA, M.pintado + 460 * dt);
    // cosas que se juntan
    for (const c of M.cosas) {
      if (c.ya) { c.tt += dt; continue; }
      if (Math.abs(c.x - A.x) < 40 && c.y > A.y - 175 && c.y < A.y + 34) {
        c.ya = true; c.tt = 0;
        if (c.flor) { M.juntas++; S.flores++; hudFlores(); SON.flor(M.juntas); chispas(c.x, c.y, 8, 'petalo'); }
        else if (c.img === 'it_horchata') { A.rap = 4.2; SON.listo(); chispas(c.x, c.y, 12, 'punto'); globito(A, '¡Horchata de fresa!'); }
        else { SON.listo(); chispas(c.x, c.y, 16, 'petalo'); }
      }
    }
    // Taco
    if (P.modo === 'sigue') {
      const q = atras(92), d = Math.hypot(q.x - P.x, q.y - P.y);
      if (d > .4) { P.cara = q.x < P.x - .2 ? -1 : q.x > P.x + .2 ? 1 : P.cara; P.x = q.x; P.y = q.y; P.paso += d; P.quieto = 0; } else P.quieto += dt;
    } else if (P.modo === 'corre') {
      const d = Math.min(210 * dt, Math.abs(P.meta - P.x)); P.cara = P.meta < P.x ? -1 : 1; P.x += d * P.cara; P.paso += d; P.y = PISO;
      if (Math.abs(P.meta - P.x) < 1) { P.modo = P.luego || 'sentado'; P.quieto = 0; }
    }
    if (P.brinco > 0) P.brinco -= dt;
    // cámara
    const obj = foco !== null ? foco - VW / 2 : A.x - VW * .36;
    cam = mezcla(cam, clamp(obj, 0, Math.max(0, M.largo - VW)), 1 - Math.pow(.02, dt));
    for (const h of M.huecos) if (h.camino && h.crece < 1) { const a = h.crece; h.crece = Math.min(1, h.crece + dt * .75); if (Math.floor(a * 14) !== Math.floor(h.crece * 14)) SON.brota(); }
    for (const p of M.plantas) p.e = Math.min(1, p.e + dt * 1.4);
    if (M.casita) M.casita.e = Math.min(1, M.casita.e + dt * 2.2);
  }
  for (const p of partes) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.tipo !== 'nieve') p.vy += 210 * dt; p.g += dt * 3; }
  partes = partes.filter(p => p.t < p.d);
  for (let i = 0; i < esperas.length; i++) if (esperas[i].fn()) { const e = esperas.splice(i--, 1)[0]; e.ok(); }
}

/* ==========================================================
   4. DIBUJO DEL MUNDO
   ========================================================== */
function fondo(c, nom, plano, k) {                  // k: 0..1 avance de la cámara
  const im = IMG['bg_' + nom + (plano ? '_p' : '')]; if (!im) return;
  const asp = im.width / im.height, esc = nom === 'noche' ? 1.12 : 1;
  let alto = VH * esc, ancho = alto * asp;
  if (ancho < VW) { ancho = VW; alto = ancho / asp; }
  let y = PISO - alto * LINEA[nom]; if (y > 0) { const f = (PISO) / (alto * LINEA[nom]); alto *= f; ancho *= f; y = 0; }
  c.drawImage(im, -(ancho - VW) * clamp(k, 0, 1), y, ancho, alto);
}
const TIERRA = {
  calle: ['#e9c9a2', '#d9ab7d', '#c98f63', '#7fb66a'], flores: ['#f0d3bd', '#e2b59b', '#cf9a80', '#8fc17a'],
  valle: ['#dfe9f2', '#b9cfe2', '#9ab6d0', '#ffffff'], valle2: ['#e39a72', '#cc7450', '#a9543a', '#f0a04b'],
};
function suelo(c, plano) {
  if (M.fondo === 'noche') { if (plano) { c.fillStyle = '#1d4f8c'; } return; }
  const tr = []; let x = -60;
  for (const h of M.huecos) { tr.push([x, h.a]); x = h.b; }
  tr.push([x, M.largo + 60]);
  // el hueco: papel de plano sin construir
  for (const h of M.huecos) {
    if (h.b < cam || h.a > cam + VW || h.agua) continue;
    c.fillStyle = '#1a467d'; c.fillRect(h.a - 2, PISO, h.b - h.a + 4, VH - PISO + 5);
    c.strokeStyle = '#ffffff22'; c.lineWidth = 1; c.beginPath();
    for (let g = Math.ceil(h.a / 22) * 22; g < h.b; g += 22) { c.moveTo(g, PISO); c.lineTo(g, VH); }
    for (let g = PISO + 14; g < VH; g += 22) { c.moveTo(h.a, g); c.lineTo(h.b, g); }
    c.stroke();
    if (!h.camino) {                                // cota de arquitecto
      c.strokeStyle = c.fillStyle = '#dfeeff'; c.lineWidth = 1.6; const yc = PISO + 46;
      c.beginPath(); c.moveTo(h.a + 6, yc); c.lineTo(h.b - 6, yc);
      for (const e of [h.a + 6, h.b - 6]) { c.moveTo(e, yc - 9); c.lineTo(e, yc + 9); c.moveTo(e - 5, yc + 5); c.lineTo(e + 5, yc - 5); }
      c.stroke(); c.font = '700 17px Noteworthy, "Bradley Hand", cursive'; c.textAlign = 'center';
      c.fillText(((h.b - h.a) / 46).toFixed(2) + ' m', (h.a + h.b) / 2, yc - 9);
    }
  }
  for (const [a, b] of tr) {
    if (b < cam - 10 || a > cam + VW + 10) continue;
    const a0 = Math.max(a, cam - 30), b0 = Math.min(b, cam + VW + 30);
    if (plano) {
      c.fillStyle = '#1d4f8c'; c.fillRect(a0, PISO, b0 - a0, VH - PISO + 5);
      c.save(); c.beginPath(); c.rect(a0, PISO, b0 - a0, VH - PISO); c.clip();
      c.strokeStyle = '#ffffff30'; c.lineWidth = 1.2; c.beginPath();
      for (let g = Math.floor((a0 - 220) / 15) * 15; g < b0; g += 15) { c.moveTo(g, VH); c.lineTo(g + 210, PISO); }
      c.stroke(); c.restore();
      c.strokeStyle = '#fff'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(a0, PISO); c.lineTo(b0, PISO);
      if (a > cam - 30) { c.moveTo(a, PISO); c.lineTo(a, VH); } if (b < cam + VW + 30) { c.moveTo(b, PISO); c.lineTo(b, VH); } c.stroke();
    } else {
      const q = M.fondo === 'valle' ? ((a0 + b0) / 2 > M.largo * .5 ? TIERRA.valle2 : TIERRA.valle) : TIERRA[M.fondo];
      c.fillStyle = q[0]; c.fillRect(a0, PISO, b0 - a0, VH - PISO + 5);
      c.fillStyle = q[1]; c.beginPath(); c.moveTo(a0, VH + 5);
      for (let g = a0; g <= b0 + 12; g += 12) c.lineTo(Math.min(g, b0), PISO + 62 + Math.sin(g * .021) * 9 + Math.sin(g * .05) * 4); c.lineTo(b0, VH + 5); c.fill();
      c.fillStyle = q[2]; c.beginPath(); c.moveTo(a0, VH + 5);
      for (let g = a0; g <= b0 + 12; g += 12) c.lineTo(Math.min(g, b0), PISO + 138 + Math.sin(g * .017 + 2) * 11); c.lineTo(b0, VH + 5); c.fill();
      for (let g = Math.floor(a0 / 46) * 46; g < b0; g += 46) {     // piedritas
        if (g < a + 14 || g > b - 26) continue; const s = sem(g);
        c.fillStyle = s > .5 ? '#ffffff55' : '#3b241822'; c.beginPath(); c.ellipse(g + s * 20, PISO + 34 + sem(g + 5) * 150, 5 + s * 6, 3.5 + s * 3, s, 0, 7); c.fill();
      }
      c.fillStyle = q[3]; c.strokeStyle = '#3b2418'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(a0, PISO + 15);
      c.lineTo(a0, PISO); c.lineTo(b0, PISO); c.lineTo(b0, PISO + 15);
      for (let g = b0; g > a0; g -= 13) c.quadraticCurveTo(g - 6, PISO + 25 + sem(Math.round(g / 13)) * 6, Math.max(a0, g - 13), PISO + 13);
      c.fill(); c.stroke();
      c.beginPath(); if (a > cam - 30) { c.moveTo(a, PISO); c.lineTo(a, VH); } if (b < cam + VW + 30) { c.moveTo(b, PISO); c.lineTo(b, VH); } c.stroke();
    }
  }
}

function trazoCam(c, pts, hastaS) {
  c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
  for (const p of pts) { if (p.s > hastaS) break; c.lineTo(p.x, p.y); }
}
function puente(c, h) {
  const pts = h.camino, tot = pts[pts.length - 1].s, s = tot * h.crece;
  c.lineCap = c.lineJoin = 'round';
  // primero el trazo a lápiz, luego se vuelve puente
  c.strokeStyle = '#ffffffcc'; c.lineWidth = 3; trazoCam(c, pts, tot); c.stroke();
  for (const [w, col, dy] of [[21, '#3b2418', 5], [16, '#a8683f', 5], [10, '#d99a62', 2]]) { c.save(); c.translate(0, dy); c.strokeStyle = col; c.lineWidth = w; trazoCam(c, pts, s); c.stroke(); c.restore(); }
  c.strokeStyle = '#3b241866'; c.lineWidth = 1.7; c.beginPath();
  for (const p of pts) if (p.s <= s && Math.floor(p.s / 7) % 3 === 0) { c.moveTo(p.x - p.ty * 6, p.y + 2 + p.tx * -6); c.lineTo(p.x + p.ty * 6, p.y + 6 + p.tx * 6); } c.stroke();
  // enredadera
  c.strokeStyle = '#3f8f4c'; c.lineWidth = 3.4; c.beginPath(); let ini = true;
  for (const p of pts) { if (p.s > s) break; const o = Math.sin(p.s * .085) * 10; const X = p.x - p.ty * o, Y = p.y + 7 + p.tx * o; ini ? c.moveTo(X, Y) : c.lineTo(X, Y); ini = false; } c.stroke();
  for (let i = 0; i < pts.length; i += 3) {
    const p = pts[i]; if (p.s > s) break; const e = clamp((s - p.s) / 60, 0, 1), L = i % 2 ? 1 : -1;
    c.save(); c.translate(p.x, p.y + 8); c.rotate(L * 1 + sem(i) * .8 + Math.sin(T * 1.6 + i) * .06); c.scale(e, e);
    c.fillStyle = i % 4 ? '#63b566' : '#8bcf78'; c.strokeStyle = '#2f5f35'; c.lineWidth = 1.3;
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(8, -9, 0, -19); c.quadraticCurveTo(-8, -9, 0, 0); c.fill(); c.stroke(); c.restore();
  }
}
function puenteFlores(c, h, frente) {
  const pts = h.camino, s = pts[pts.length - 1].s * h.crece; let n = 0;
  for (let q = 16; q < pts[pts.length - 1].s - 8; q += 25) {
    n++; if ((n % 2 === 0) !== frente) continue; if (q > s) break;
    let i = 0; while (i < pts.length - 1 && pts[i].s < q) i++;
    const p = pts[i], t = clamp((s - q) / 70, 0, 1), e = t < 1 ? 1.25 * Math.sin(t * 1.9) : 1, al = (frente ? 32 : 50) + sem(n) * 18;
    const vai = Math.sin(T * 1.5 + n) * .06;
    if (florCache && n % 3 !== 0) florPropia(c, p.x, p.y + (frente ? 17 : 3), al, T * 1.5 + n, clamp(e, .01, 1.2));
    else figura(c, FLORES[Math.floor(sem(n + 3) * 4)], p.x, p.y + (frente ? 17 : 3), al * clamp(e, .01, 1.2), { giro: vai });
  }
}

function alicia(c) {
  let nom, al = 150, y = A.y, o = { voltea: A.cara < 0 };
  if (A.modo === 'camina' || A.modo === 'puente') {
    const f = Math.floor(A.paso / 27) % 4; nom = ['ali_w0', 'ali_paso', 'ali_w1', 'ali_paso'][f];
    al = f % 2 ? 149 : 146; y -= f % 2 ? 2.5 : 0; o.giro = .02 * A.cara;
  } else {
    nom = { dibuja: 'ali_dibuja', feliz: 'ali_feliz', hinca: 'ali_hinca' }[A.modo] || 'ali_frente';
    al = { feliz: 158, hinca: 122 }[A.modo] || 150;
    const r = Math.sin(T * 2.4); o.sy = 1 + r * .008; o.sx = 1 - r * .006;
    if (A.modo === 'feliz') y -= Math.abs(Math.sin(T * 6)) * 14;
  }
  sombra(c, A.x, A.y, 34); figura(c, nom, A.x, y + 2, al, o);
}
function taco(c) {
  let nom, al = 74, y = P.y, o = { voltea: P.cara < 0 };
  if (P.modo === 'duerme') { nom = 'taco_duerme'; al = 50; o.sy = 1 + Math.sin(T * 1.8) * .035; if (Math.floor(T * 2) % 3 === 0 && Math.random() < .03) partes.push({ x: P.x + 40, y: P.y - 44, vx: 10, vy: -40, t: 0, d: 1.6, g: 0, tipo: 'zeta', r: 1 }); }
  else if (P.modo === 'cava') { nom = 'taco_cava'; al = 66; o.dx = Math.sin(T * 22) * 1.6; }
  else if (P.modo === 'corre' || (P.modo === 'sigue' && P.quieto < .12)) { const f = Math.floor(P.paso / 17) % 4; nom = 'taco_w' + f; y -= f % 2 ? 3 : 0; }
  else { nom = 'taco_sienta'; al = 84; o.sy = 1 + Math.sin(T * 3) * .012; }
  if (P.brinco > 0) { nom = 'taco_salta'; al = 84; y -= Math.sin((1 - P.brinco / .55) * Math.PI) * 48; }
  sombra(c, P.x, P.y, 40); figura(c, nom, P.x, y + 3, al, o);
}
const sombra = (c, x, y, r) => { c.fillStyle = '#3b241826'; c.beginPath(); c.ellipse(x, y + 2, r, 6, 0, 0, 7); c.fill(); };

function dibPartes(c) {
  for (const p of partes) {
    const a = clamp((p.d - p.t) * 2.2, 0, 1); c.save(); c.globalAlpha = a; c.translate(p.x, p.y); c.rotate(p.g);
    if (p.tipo === 'petalo') { c.fillStyle = p.c; c.strokeStyle = '#3b241888'; c.lineWidth = 1; c.beginPath(); c.ellipse(0, 0, p.r, p.r * .55, 0, 0, 7); c.fill(); c.stroke(); }
    else if (p.tipo === 'corazon') { c.rotate(-p.g); c.font = (p.r * 3.2) + 'px sans-serif'; c.textAlign = 'center'; c.fillText('❤️', 0, 0); }
    else if (p.tipo === 'texto') { c.rotate(-p.g); c.font = '46px sans-serif'; c.textAlign = 'center'; c.fillText(p.c, 0, 0); }
    else if (p.tipo === 'zeta') { c.rotate(-p.g); c.fillStyle = '#fff'; c.font = '700 ' + (16 + p.t * 9) + 'px Noteworthy, cursive'; c.fillText('z', 0, 0); }
    else if (p.tipo === 'copo' || p.tipo === 'nieve') { c.strokeStyle = '#fff'; c.lineWidth = 1.7; c.beginPath(); for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.moveTo(-p.r, 0); c.lineTo(p.r, 0); } c.stroke(); }
    else { c.fillStyle = p.c || '#fff'; c.beginPath(); c.arc(0, 0, p.r * .6, 0, 7); c.fill(); }
    c.restore();
  }
}
let letrero = null;
const globito = (q, t) => { letrero = { q, t, f: T + 1.9 }; };
function dibLetrero(c) {
  if (!letrero || T > letrero.f) return;
  const q = letrero.q, y = q.y - (q === A ? 176 : 112) - Math.sin(T * 3) * 2;
  c.font = '700 19px Noteworthy, "Bradley Hand", cursive'; c.textAlign = 'center';
  const w = c.measureText(letrero.t).width + 26, x = clamp(q.x, cam + w / 2 + 8, cam + VW - w / 2 - 8);
  c.fillStyle = '#fbf3e2'; c.strokeStyle = '#3b2418'; c.lineWidth = 2.4;
  c.beginPath(); c.roundRect(x - w / 2, y - 23, w, 34, 13); c.fill(); c.stroke(); c.fillStyle = '#3b2418'; c.fillText(letrero.t, x, y);
}

/* agua y hielo del nivel 3 */
function obstaculo(c, o) {
  const w = o.b - o.a, n = o.cel.length, cw = w / n;
  if (o.tipo === 'agua') {
    c.fillStyle = '#3f86c4'; c.fillRect(o.a, PISO + 12, w, VH - PISO); c.fillStyle = '#6fb2e0'; c.beginPath(); c.moveTo(o.a, PISO + 70);
    for (let x = o.a; x <= o.b; x += 8) c.lineTo(x, PISO + 14 + Math.sin(x * .05 + T * 2.4) * 5); c.lineTo(o.b, PISO + 70); c.fill();
    for (let i = 0; i < n; i++) {
      const v = o.cel[i]; if (v <= 0) continue; const x = o.a + i * cw, h = 12 + v * 46;
      c.fillStyle = 'rgba(226,246,255,' + (.35 + v * .6) + ')'; c.fillRect(x - .5, PISO, cw + 1, h);
      c.fillStyle = '#ffffffcc'; c.fillRect(x - .5, PISO, cw + 1, 5 * v);
      c.strokeStyle = '#9fd0ee'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x + cw * sem(i), PISO + 8); c.lineTo(x + cw * sem(i + 4), PISO + h - 6); c.stroke();
      if (v > .95 && i % 4 === 1) { c.globalAlpha = .55; figura(c, FLORES[i % 3], x, PISO + 54, 42, { giro: sem(i) - .5 }); c.globalAlpha = 1; }
    }
    c.strokeStyle = '#3b2418'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(o.a, PISO); c.lineTo(o.a, VH); c.moveTo(o.b, PISO); c.lineTo(o.b, VH); c.stroke();
    if (o.listo) { c.strokeStyle = '#5b9cc6'; c.beginPath(); c.moveTo(o.a, PISO); c.lineTo(o.b, PISO); c.stroke(); }
  } else {
    if (o.listo) { for (let i = 0; i < 5; i++) figura(c, FLORES[i % 4], o.a + 12 + i * (w - 24) / 4, PISO + 6, 46 + sem(i) * 16, { giro: Math.sin(T + i) * .05 }); return; }
    const alt = i => (o.alto || 230) * (.72 + sem(i * 3 + o.a) * .28) * (1 - o.cel[i]);
    c.beginPath(); c.moveTo(o.a, PISO + 4);
    for (let i = 0; i < n; i++) { const x = o.a + i * cw, h = alt(i); c.lineTo(x + cw * .12, PISO - h * .93); c.lineTo(x + cw * .5, PISO - h); c.lineTo(x + cw * .92, PISO - h * .86); }
    c.lineTo(o.b, PISO + 4); c.closePath();
    const g = c.createLinearGradient(0, PISO - 230, 0, PISO); g.addColorStop(0, '#f2fbff'); g.addColorStop(1, '#8cc8ee'); c.fillStyle = g; c.globalAlpha = .93; c.fill(); c.globalAlpha = 1;
    c.strokeStyle = '#3b2418'; c.lineWidth = 2.6; c.lineJoin = 'round'; c.stroke();
    c.strokeStyle = '#ffffffcc'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < n; i++) { const h = alt(i); if (h < 30) continue; const x = o.a + (i + .3) * cw; c.moveTo(x, PISO - h * .8); c.lineTo(x + cw * .2, PISO - h * .35); } c.stroke();
  }
}

function escena(c) {
  const k = M.largo > VW ? cam / (M.largo - VW) : 0, ola = M.pintado - cam, todo = ola > VW + 40;
  const capa = plano => {
    fondo(c, M.fondo, plano, k);
    c.save(); c.translate(-cam, 0);
    for (const o of M.obst) if (o.tipo === 'agua') obstaculo(c, o);
    suelo(c, plano); c.restore();
  };
  if (!todo) capa(true);
  if (ola > -30) {
    c.save();
    if (!todo) {                                     // el color entra como una brochada
      c.beginPath(); c.moveTo(-5, -5);
      for (let y = -5; y <= VH + 12; y += 12) c.lineTo(ola + Math.sin(y * .021 + T * 1.1) * 15 + Math.sin(y * .067 - T * .8) * 7 + Math.sin(y * .19) * 4, y);
      c.lineTo(-5, VH + 12); c.closePath(); c.clip();
    }
    capa(false); c.restore();
  }
  c.save(); c.translate(-cam, 0);
  for (const h of M.huecos) if (h.camino) { puenteFlores(c, h, false); puente(c, h); }
  for (const p of M.plantas) florPropia(c, p.x, p.y, p.alto, T * 1.4 + p.x, Math.sin(p.e * 1.9) * 1.06);
  for (const o of M.obst) if (o.tipo === 'muro') obstaculo(c, o);
  for (const m of M.montones) { if (m.ya) continue; c.fillStyle = '#8a5a3a'; c.strokeStyle = '#3b2418'; c.lineWidth = 2.4; c.beginPath(); c.ellipse(m.x, PISO + 8, 36, 27 + Math.sin(T * 4 + m.x) * 2, 0, Math.PI, 0); c.closePath(); c.fill(); c.stroke(); }
  if (M.casita) figura(c, 'casa_' + M.casita.n, M.casita.x, PISO + 16, 200 * (M.casita.e < 1 ? Math.sin(M.casita.e * 1.9) * 1.06 : 1));
  for (const q of M.cosas) {
    if (q.ya) { if (q.tt < .5) figura(c, q.img, q.x, q.y + 26 - q.tt * 120, 52 * (1 + q.tt), { alfa: 1 - q.tt * 2 }); continue; }
    const y = q.y + Math.sin(T * 2 + (q.f || 0)) * 5, g = c.createRadialGradient(q.x, y, 4, q.x, y, 42);
    g.addColorStop(0, '#fff8d8cc'); g.addColorStop(1, '#fff8d800'); c.fillStyle = g; c.fillRect(q.x - 44, y - 44, 88, 88);
    figura(c, q.img, q.x, y + 28, q.gr || 56, { giro: Math.sin(T * 1.7 + (q.f || 0)) * .09 });
  }
  if (M.tinta && M.tinta.pts.length > 1) {
    c.lineCap = c.lineJoin = 'round'; for (const [w, col] of [[9, '#3b2418'], [5, '#fff']]) { c.strokeStyle = col; c.globalAlpha = M.tinta.alfa; c.lineWidth = w; c.beginPath(); M.tinta.pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke(); } c.globalAlpha = 1;
  }
  if (M.guia) guia(c, M.guia);
  taco(c); alicia(c);
  for (const h of M.huecos) if (h.camino) puenteFlores(c, h, true);
  dibPartes(c); dibLetrero(c);
  c.restore();
}
function guia(c, h) {                                // manita que enseña cómo dibujar
  if (M.tinta && M.tinta.on) return;
  const t = (T * .45) % 1.25, f = clamp(t, 0, 1), px = u => mezcla(h.a - 12, h.b + 12, u), py = u => PISO - Math.sin(u * Math.PI) * 120;
  c.setLineDash([9, 10]); c.lineWidth = 3.5; c.strokeStyle = '#ffffff'; c.beginPath();
  for (let u = 0; u <= 1.001; u += .05) u ? c.lineTo(px(u), py(u)) : c.moveTo(px(u), py(u)); c.stroke(); c.setLineDash([]);
  if (t < 1.05) { c.font = '42px sans-serif'; c.textAlign = 'center'; c.fillText('✏️', px(f) + 15, py(f) + 4); }
}

/* ==========================================================
   5. TOQUES
   ========================================================== */
let toque = null;                                    // {baja, mueve, sube} de lo que esté activo
let alza = 0;                                        // en el editor la escena sube para que la charola no la tape
const aMundo = e => ({ x: e.clientX / K + (M ? cam : 0), y: e.clientY / K + alza });
let dedo = null;
cv.addEventListener('pointerdown', e => { e.preventDefault(); audio(); if (dedo !== null) return; dedo = e.pointerId; try { cv.setPointerCapture(dedo); } catch (_) {} const p = aMundo(e); if (toque && toque.baja) toque.baja(p); else caricia(p); });
cv.addEventListener('pointermove', e => { if (e.pointerId !== dedo) return; const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const q of ev.length ? ev : [e]) if (toque && toque.mueve) toque.mueve(aMundo(q)); });
const suelta = e => { if (e.pointerId !== dedo) return; dedo = null; if (toque && toque.sube) toque.sube(aMundo(e)); };
cv.addEventListener('pointerup', suelta); cv.addEventListener('pointercancel', suelta);
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click']) document.addEventListener(ev, audio, true);   // iPhone despierta el sonido al soltar

function caricia(p) {                                // tocar a Taco o a Alicia siempre hace algo
  if (modo !== 'nivel') return;
  if (Math.abs(p.x - P.x) < 48 && p.y > P.y - 95 && p.y < P.y + 15 && P.modo !== 'duerme') { P.brinco = .55; SON.guau(); chispas(P.x, P.y - 70, 3, 'corazon'); globito(P, ['¡Guau!', '¡Guau guau!', '*mueve la colita*', '¿Croquetas?'][Math.floor(azar(0, 4))]); }
  else if (Math.abs(p.x - A.x) < 42 && p.y > A.y - 155 && p.y < A.y) { chispas(A.x, A.y - 140, 7, 'petalo'); SON.brota(); }
}

/* ---------- piezas de guion ---------- */
const pista = t => { const e = $('pista'); e.classList.add('oculto'); if (t) { e.innerHTML = t; void e.offsetWidth; e.classList.remove('oculto'); } };
function decir(quien, texto) {
  return new Promise(ok => {
    const g = $('globo'), c = $('cara'), t = $('texto');
    g.classList.toggle('sin', !quien);
    if (quien === 'alicia') { c.style.backgroundImage = 'url(img/ali_frente.webp)'; c.style.backgroundSize = '132px'; c.style.backgroundPosition = '-24px -2px'; }
    if (quien === 'taco') { c.style.backgroundImage = 'url(img/taco_sienta.webp)'; c.style.backgroundSize = '104px'; c.style.backgroundPosition = '-14px -4px'; SON.guau(); }
    ver('globo', true); let n = 0, vivo = true;
    const id = setInterval(() => { n += 2; t.textContent = texto.slice(0, n); if (n >= texto.length) clearInterval(id); }, 28 / PRISA);
    const antes = toque;
    const seguir = () => {
      if (!vivo) return;
      if (n < texto.length) { n = texto.length; t.textContent = texto; return; }
      vivo = false; clearInterval(id); ver('globo', false); toque = antes; SON.toque(); ok();
    };
    toque = { baja: seguir };
  });
}
const caminar = x => { A.meta = x; A.modo = 'camina'; return hasta(() => A.modo !== 'camina'); };

function suavizar(pts) {
  const re = (q, d) => { const r = [q[0]]; let ac = 0; for (let i = 1; i < q.length; i++) { let a = q[i - 1], b = q[i], L = Math.hypot(b.x - a.x, b.y - a.y); while (ac + L >= d) { const t = (d - ac) / L; a = { x: mezcla(a.x, b.x, t), y: mezcla(a.y, b.y, t) }; r.push(a); L = Math.hypot(b.x - a.x, b.y - a.y); ac = 0; } ac += L; } r.push(q[q.length - 1]); return r; };
  let q = re(pts, 7);
  for (let k = 0; k < 6; k++) q = q.map((p, i) => i && i < q.length - 1 ? { x: (q[i - 1].x + p.x * 2 + q[i + 1].x) / 4, y: (q[i - 1].y + p.y * 2 + q[i + 1].y) / 4 } : p);
  q = re(q, 7); let s = 0;
  q.forEach((p, i) => { if (i) s += Math.hypot(p.x - q[i - 1].x, p.y - q[i - 1].y); p.s = s; const n = q[Math.min(i + 1, q.length - 1)], a = q[Math.max(i - 1, 0)], L = Math.hypot(n.x - a.x, n.y - a.y) || 1; p.tx = (n.x - a.x) / L; p.ty = (n.y - a.y) / L; });
  return q;
}
function hacerPuente(pts, h) {
  if (pts.length < 2) return null;
  if (pts[0].x > pts[pts.length - 1].x) pts = pts.slice().reverse();
  if (pts[0].x > h.a + 95 || pts[pts.length - 1].x < h.b - 95) return null;
  let i = 0, j = pts.length - 1;
  while (i < j && pts[i].x < h.a) i++; while (j > i && pts[j].x > h.b) j--;
  const q = pts.slice(i, j + 1).map(p => ({ x: clamp(p.x, h.a - 40, h.b + 40), y: clamp(p.y, 190, VH - 40) }));
  return suavizar([{ x: h.a - 8, y: PISO }, ...q, { x: h.b + 8, y: PISO }]);
}
async function cruzar(h, texto, guiar) {
  A.modo = 'dibuja'; foco = (h.a + h.b) / 2; pista(texto); if (guiar) M.guia = h;
  await new Promise(ok => {
    let on = false, fallas = 0;
    toque = {
      baja: p => { on = true; M.tinta = { pts: [p], alfa: 1, on: true }; },
      mueve: p => { if (!on) return; const u = M.tinta.pts[M.tinta.pts.length - 1]; if (Math.hypot(u.x - p.x, u.y - p.y) > 4) { M.tinta.pts.push(p); if (M.tinta.pts.length % 4 === 0) SON.lapiz(); } },
      sube: () => {
        if (!on) return; on = false; const c = hacerPuente(M.tinta.pts, h);
        if (c) { h.camino = c; h.crece = 0; M.tinta = null; M.guia = null; toque = null; ok(); }
        else { M.tinta.on = false; const m = M.tinta; const id = setInterval(() => { m.alfa -= .08; if (m.alfa <= 0) { clearInterval(id); if (M.tinta === m) M.tinta = null; } }, 30); SON.no(); if (++fallas >= 1) { pista('Empieza de este lado y llega <b>hasta el otro</b> ✏️'); M.guia = h; } }
      },
    };
  });
  pista(''); SON.listo(); await hasta(() => h.crece >= 1); foco = null;
  Object.assign(A, { modo: 'puente', camino: h.camino, s: 0, i: 0 });
  await hasta(() => A.modo !== 'puente');
}
async function acabarNivel(n) {
  foco = null; A.modo = 'feliz'; A.cara = 1; P.brinco = .55; SON.listo(); M.pintaA = M.largo + 120;
  for (let i = 0; i < 4; i++) { chispas(A.x + azar(-120, 120), azar(260, 480), 12, 'petalo'); P.brinco = .55; await pausa(.42); }
  S.nivel = Math.max(S.nivel, n); guardar();
}
function tarjeta(o) {
  return new Promise(ok => {
    $('papel').className = 'papel' + (o.cls ? ' ' + o.cls : '');
    $('papel').innerHTML = `<h2>${o.h}</h2>${o.p.map(t => `<p>${t}</p>`).join('')}${o.f ? `<p class="firma">${o.f}</p>` : ''}<button class="btn">${o.b}</button>`;
    ver('tarjeta', true);
    $('papel').querySelector('.btn').onclick = () => { ver('tarjeta', false); SON.toque(); ok(); };
  });
}

/* ==========================================================
   6. NIVELES
   ========================================================== */
async function nivel1() {
  mundo({ fondo: 'calle', largo: 2320,
    huecos: [{ a: 430, b: 640 }, { a: 1000, b: 1240 }, { a: 1590, b: 1850 }],
    cosas: [cosaFlor(480, 440, 0), cosaFlor(535, 400, 1), cosaFlor(590, 440, 2), cosaFlor(820, 580, 3),
      cosaFlor(1050, 420, 1), { x: 1120, y: 590, img: 'it_horchata', gr: 62 }, cosaFlor(1190, 420, 0),
      cosaFlor(1640, 370, 2), cosaFlor(1720, 690, 3), cosaFlor(1800, 370, 1), cosaFlor(2020, 580, 0)] });
  await pausa(.6);
  await decir('alicia', 'Mira, Taco… este pueblo es puro plano. Nadie lo terminó.');
  await decir('taco', '¡Guau! (Traducción: pues termínalo tú, arquitecta.)');
  await caminar(394);
  await cruzar(M.huecos[0], 'Dibuja un puente con tu dedo, de un lado al otro', true);
  await decir('alicia', '¡Se hizo de verdad! Y hasta le salieron flores.');
  await caminar(964);
  await cruzar(M.huecos[1], 'Pasa cerca de las flores para juntarlas 🌼');
  await caminar(1554);
  await cruzar(M.huecos[2], 'Este hazlo como quieras: curvo, loco, con vueltas…');
  await caminar(2140); await acabarNivel(1);
}

async function nivel2() {
  mundo({ fondo: 'flores', largo: 2080, huecos: [{ a: 1240, b: 1490 }],
    cosas: [{ x: 1080, y: 590, img: 'it_horchata', gr: 62 }, cosaFlor(1290, 400, 0), cosaFlor(1365, 330, 1), cosaFlor(1440, 400, 2), cosaFlor(1700, 580, 3)] });
  await pausa(.5); await caminar(330);
  await decir('alicia', '¡Una florería! Pero les faltan flores nuevas… ¿y si invento una?');
  A.modo = 'dibuja'; await disenarFlor();
  A.modo = 'feliz'; SON.listo(); chispas(A.x, 440, 20, 'petalo');
  await decir('alicia', 'Esa flor no existía hasta hoy. ¡Vamos a sembrarla!');
  await caminar(560); A.modo = 'hinca'; foco = 690;
  pista('Toca la tierra para sembrar tus flores 🌱');
  await new Promise(ok => {
    toque = { baja: p => {
      if (p.y < 380) return;
      const x = clamp(p.x, cam + 20, cam + VW - 20);
      M.plantas.push({ x, y: PISO + 4 + azar(0, 10), alto: azar(76, 150), e: 0 }); M.plantas.sort((a, b) => a.y - b.y);
      SON.flor(M.plantas.length); chispas(x, PISO - 20, 6, 'petalo');
      pista(M.plantas.length < 8 ? `Van ${M.plantas.length} de 8 🌱` : '¡Qué bonito quedó!');
      if (M.plantas.length >= 8) { toque = null; ok(); }
    } };
  });
  await pausa(1.1); pista(''); foco = null;
  await caminar(1204);
  await cruzar(M.huecos[0], 'Dibuja otro puente. Ahora va a florecer <b>con tu flor</b>');
  await caminar(1890); await acabarNivel(2);
}

async function nivel3() {
  const ag = (a, b) => ({ tipo: 'agua', a, b, cel: Array(14).fill(0) }), mu = (a, b) => ({ tipo: 'muro', a, b, cel: Array(9).fill(0) });
  const o = [ag(620, 850), mu(1110, 1240), mu(1500, 1600), ag(1720, 1960)];
  mundo({ fondo: 'valle', largo: 2400, obst: o, huecos: o.filter(q => q.tipo === 'agua').map(q => ({ a: q.a, b: q.b, agua: true })),
    cosas: [{ x: 330, y: 560, img: 'it_magica', gr: 92 }, cosaFlor(960, 580, 3), cosaFlor(1360, 580, 0), cosaFlor(2090, 580, 1), cosaFlor(2180, 580, 2)] });
  await pausa(.5); await caminar(330); A.modo = 'feliz';
  await decir('alicia', 'Mitad hielo, mitad fuego… esta flor me recuerda a cierto personaje.');
  await decir('taco', '¡Guau! (Traducción: Todoroki estaría orgulloso.)');
  await caminar(575); await poder(o[0], 'Elige un poder y <b>frota con el dedo</b> para cruzar el agua');
  await caminar(1066); await poder(o[1], 'Un muro de hielo… ¿con qué se quita?');
  await caminar(1456); await poder(o[2], 'Otro muro. Ya sabes qué hacer 😎');
  await caminar(1680); await poder(o[3], 'Y el último río');
  await caminar(2230); await acabarNivel(3);
}
let poderAct = null;
document.querySelectorAll('#poderes button').forEach(b => b.onclick = () => { poderAct = b.dataset.p; SON[poderAct](); document.querySelectorAll('#poderes button').forEach(q => q.classList.toggle('on', q === b)); });
async function poder(o, texto) {
  A.modo = 'dibuja'; foco = (o.a + o.b) / 2; pista(texto); ver('poderes', true);
  const bueno = o.tipo === 'agua' ? 'hielo' : 'fuego', cw = (o.b - o.a) / o.cel.length; let on = false, son = 0, queja = 0;
  const frota = p => {
    if (!poderAct) { if (T > queja) { queja = T + 1.5; pista('Primero elige: ❄️ o 🔥'); } return; }
    if (T > son) { son = T + .09; SON[poderAct](); }
    partes.push({ x: p.x + azar(-14, 14), y: p.y + azar(-14, 14), vx: azar(-30, 30), vy: poderAct === 'hielo' ? azar(0, 40) : azar(-130, -50), t: 0, d: .7, g: azar(0, 6), tipo: poderAct === 'hielo' ? 'copo' : 'punto', c: ['#ff6a2b', '#ffb03a', '#ffe07a'][Math.floor(azar(0, 3))], r: azar(5, 10) });
    if (p.x < o.a - 40 || p.x > o.b + 40 || p.y < PISO - 280) return;
    if (poderAct !== bueno) { if (T > queja) { queja = T + 2.2; SON.no(); pista(bueno === 'hielo' ? 'El fuego nomás hizo vapor. Prueba con ❄️' : 'Más hielo al hielo no ayuda. Prueba con 🔥'); } return; }
    for (let i = 0; i < o.cel.length; i++) { const d = Math.abs(o.a + (i + .5) * cw - p.x); if (d < 34) o.cel[i] = Math.min(1, o.cel[i] + (1 - d / 40) * .13); }
  };
  toque = { baja: p => { on = true; frota(p); }, mueve: p => on && frota(p), sube: () => { on = false; } };
  await hasta(() => o.cel.reduce((a, b) => a + b, 0) / o.cel.length > .86);
  toque = null; ver('poderes', false); pista(''); SON.listo();
  for (let k = 0; k < 8; k++) { o.cel = o.cel.map(v => Math.min(1, v + .15)); await pausa(.03); }
  o.listo = true; chispas((o.a + o.b) / 2, PISO - 40, 16, o.tipo === 'agua' ? 'copo' : 'petalo'); foco = null; await pausa(.35);
}

async function nivel4() {
  mundo({ fondo: 'noche', largo: 1700, cosas: [cosaFlor(260, 580, 0), cosaFlor(1010, 580, 1)],
    montones: [{ x: 700, da: '🧦' }, { x: 790, da: '🔑' }, { x: 880, da: 'hueso' }] });
  await pausa(.4); P.modo = 'corre'; P.meta = 420; P.luego = 'duerme';
  await caminar(285); await hasta(() => P.modo === 'duerme'); await pausa(.5);
  await decir('alicia', 'Taco… no te puedes dormir a medio camino.');
  A.modo = 'hinca'; pista('Hazle cariñitos a Taco para que despierte 🐶');
  await new Promise(ok => {
    let amor = 0, on = false; const frota = p => {
      if (Math.abs(p.x - P.x) > 85 || p.y < P.y - 110 || p.y > P.y + 40) return;
      amor++; if (amor % 5 === 0) { partes.push({ x: p.x, y: p.y - 14, vx: azar(-24, 24), vy: -100, t: 0, d: 1.1, g: 0, tipo: 'corazon', r: azar(5, 9) }); SON.brota(); }
      if (amor > 55) { toque = null; ok(); }
    };
    toque = { baja: p => { on = true; amor += 4; frota(p); }, mueve: p => on && frota(p), sube: () => { on = false; } };
  });
  pista(''); P.modo = 'sentado'; P.brinco = .55; SON.guau(); chispas(P.x, P.y - 60, 10, 'corazon');
  await decir('taco', '¡GUAU! (Traducción: estaba supervisando con los ojos cerrados.)');
  P.modo = 'corre'; P.meta = 610; P.luego = 'cava'; await caminar(540); await hasta(() => P.modo === 'cava'); foco = 745;
  A.modo = 'quieta'; pista('Taco enterró algo por aquí. ¡Toca los montoncitos!');
  await new Promise(ok => {
    toque = { baja: p => {
      const m = M.montones.find(q => !q.ya && Math.abs(q.x - p.x) < 46 && p.y > PISO - 90 && p.y < PISO + 60); if (!m) return caricia(p);
      const quedan = M.montones.filter(q => !q.ya).length, da = quedan === 1 ? 'hueso' : quedan === 3 ? '🧦' : '🔑';
      m.ya = true; ruido(.2, 400, .2); chispas(m.x, PISO - 6, 9, 'punto');
      if (da === 'hueso') { M.cosas.push({ x: m.x, y: PISO - 90, img: 'it_hueso', gr: 58, f: 0 }); SON.listo(); chispas(m.x, PISO - 80, 14, 'petalo'); P.brinco = .55; pista('¡El hueso perdido!'); toque = null; ok(); }
      else { partes.push({ x: m.x, y: PISO - 30, vx: 0, vy: -170, t: 0, d: 1.6, g: 0, tipo: 'texto', c: da, r: 1 }); pista(da === '🧦' ? 'Un calcetín… ¡con razón faltaba uno!' : '¡Ahí estaban las llaves!'); }
    } };
  });
  await pausa(1.5); pista(''); foco = null; P.modo = 'sigue'; rastro.push({ x: A.x - 1, y: PISO });
  rastro = [{ x: P.x - 1, y: PISO }, { x: P.x, y: PISO }, { x: A.x, y: PISO }];
  await caminar(1225);
  await decir('alicia', 'Un perro tan trabajador se merece casa propia. ¿Cuál le gusta?');
  await elegirCasita(1400);
  P.modo = 'corre'; P.meta = 1400; P.luego = 'sentado'; await hasta(() => P.modo === 'sentado'); P.brinco = .55; SON.guau(); chispas(1400, PISO - 90, 12, 'corazon');
  await decir('taco', ['¡Guau! (Clásica. Elegante. Como yo.)', '¡Guau! (Techo verde: una siesta sustentable.)', '¡Guau! (¡Tiene balcón! Voy a saludar al pueblo.)', '¡GUAU! (Una casa de Taco… con forma de taco.)'][S.casita]);
  await acabarNivel(4);
}
async function elegirCasita(x) {
  M.casita = { x, n: S.casita, e: 0 }; foco = x - 40; A.modo = 'dibuja'; ver('elegir', true);
  const cambia = d => { M.casita.n = (M.casita.n + d + 4) % 4; M.casita.e = .25; SON.brota(); };
  $('cizq').onclick = () => cambia(-1); $('cder').onclick = () => cambia(1);
  await new Promise(ok => { $('cok').onclick = ok; });
  ver('elegir', false); S.casita = M.casita.n; M.pintaA = x + 230; guardar(); SON.listo(); chispas(x, PISO - 120, 20, 'petalo'); foco = null;
}

/* ==========================================================
   7. DISEÑAR LA FLOR
   ========================================================== */
function disenarFlor() {
  const F = S.flor && S.flor.trazos.length ? S.flor : { n: 6, trazos: [] };
  let col = COLORES[1], relleno = true, act = null; const k = $('cf'), c = k.getContext('2d');
  ver('flor', true);
  const lado = k.clientWidth; k.width = k.height = Math.round(lado * DPR);
  const R = k.width / 2 * .9;
  const pinta = () => {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, k.width, k.height); c.translate(k.width / 2, k.height / 2);
    c.strokeStyle = '#1d4f8c22'; c.lineWidth = DPR; c.beginPath();
    for (let i = 0; i < F.n; i++) { c.moveTo(0, 0); c.lineTo(Math.cos(i * 2 * Math.PI / F.n - Math.PI / 2) * R * 1.4, Math.sin(i * 2 * Math.PI / F.n - Math.PI / 2) * R * 1.4); }
    for (const r of [.33, .66, 1]) { c.moveTo(R * r, 0); c.arc(0, 0, R * r, 0, 7); } c.stroke();
    if (!F.trazos.length && !act) { c.setLineDash([6 * DPR, 6 * DPR]); c.strokeStyle = '#ff8fb8'; c.lineWidth = 3 * DPR; c.beginPath(); c.moveTo(0, -R * .12); c.bezierCurveTo(R * .42, -R * .4, R * .25, -R * .85, 0, -R * .9); c.bezierCurveTo(-R * .25, -R * .85, -R * .42, -R * .4, 0, -R * .12); c.stroke(); c.setLineDash([]); }
    pintarFlor(c, { n: F.n, trazos: act ? [...F.trazos, act] : F.trazos }, R);
  };
  $('colores').innerHTML = ''; COLORES.forEach(q => { const b = document.createElement('button'); b.style.background = q; b.className = q === col ? 'on' : ''; b.onclick = () => { col = q; [...$('colores').children].forEach(z => z.classList.toggle('on', z === b)); SON.toque(); }; $('colores').appendChild(b); });
  $('fherr').textContent = '🌸 pétalo'; $('fherr').onclick = () => { relleno = !relleno; $('fherr').textContent = relleno ? '🌸 pétalo' : '〰️ línea'; };
  $('fnum').textContent = '× ' + F.n; $('fnum').onclick = () => { F.n = { 5: 6, 6: 8, 8: 12, 12: 5 }[F.n] || 6; $('fnum').textContent = '× ' + F.n; SON.toque(); pinta(); };
  $('fundo').onclick = () => { F.trazos.pop(); SON.toque(); pinta(); };
  const pos = e => { const r = k.getBoundingClientRect(), f = r.width / 2 * .9; return [(e.clientX - r.left - k.clientLeft - r.width / 2 + k.clientLeft) / f, (e.clientY - r.top - r.height / 2) / f]; };
  k.onpointerdown = e => { e.preventDefault(); try { k.setPointerCapture(e.pointerId); } catch (_) {} act = { c: col, relleno, p: [pos(e)] }; };
  k.onpointermove = e => { if (!act) return; const p = pos(e), u = act.p[act.p.length - 1]; if (Math.hypot(p[0] - u[0], p[1] - u[1]) > .025) { act.p.push([+p[0].toFixed(3), +p[1].toFixed(3)]); if (act.p.length % 5 === 0) SON.lapiz(); pinta(); } };
  k.onpointerup = k.onpointercancel = () => { if (!act) return; if (act.p.length > 2) { F.trazos.push(act); if (F.trazos.length > 40) F.trazos.shift(); SON.brota(); } act = null; pinta(); };
  pinta();
  return new Promise(ok => {
    $('flista').onclick = () => {
      if (!F.trazos.length) { SON.no(); $('flor').querySelector('.chico').textContent = 'Dibuja aunque sea un pétalo 🌸'; return; }
      S.flor = F; hornearFlor(F); guardar(); ver('flor', false); ok();
    };
  });
}

/* ==========================================================
   8. SU CASA (editor)
   ========================================================== */
const PAREDES = ['#f6d9c4', '#f3b8a5', '#bfe0cf', '#fbeec9', '#c9dcef', '#e7c9df', '#ffffff', '#d9785f'];
let C = null, sel = -1, lapiz = false, luces = 0, conGente = false;
const casaNueva = () => ({ pared: 0, techo: 0, cosas: [
  { i: 'casa', dx: 128, y: PISO + 122, h: 112 }], rayas: [] });
const ALTO_NUEVO = { ar_ventana: 96, ar_balcon: 108, ar_redonda: 70, ar_cuadrada: 74, ar_puerta: 118, ar_buga: 78, ar_palma: 190, ar_farol: 170, flor: 92, it_rosa: 74, it_girasol: 86, it_tulipan: 74, it_margarita: 72, it_regalo: 56, it_horchata: 50, casa: 120 };
function casaBase(c, q, ox) {
  const w = 268, h = 262, x = ox - w / 2, y = PISO + 34, t = y - h, borde = '#3b2418';
  c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = borde;
  c.fillStyle = '#3b241822'; c.beginPath(); c.ellipse(ox, y + 3, w * .58, 12, 0, 0, 7); c.fill();
  c.fillStyle = PAREDES[q.pared]; c.beginPath(); c.rect(x, t, w, h); c.fill(); c.stroke();
  c.save(); c.beginPath(); c.rect(x, t, w, h); c.clip(); c.fillStyle = '#ffffff30'; for (let i = 0; i < 26; i++) c.fillRect(x + sem(i) * w, t + sem(i + 40) * h, 26 + sem(i + 9) * 40, 3); c.fillStyle = '#3b241812'; c.fillRect(x + w - 26, t, 26, h); c.restore();
  c.fillStyle = '#e8d6bd'; c.fillRect(x - 5, y - 20, w + 10, 20); c.strokeRect(x - 5, y - 20, w + 10, 20);           // zoclo
  c.fillStyle = '#fff6e6'; c.fillRect(x - 6, t + h * .47, w + 12, 11); c.strokeRect(x - 6, t + h * .47, w + 12, 11);     // entrepiso
  if (q.techo === 0) {                              // teja de dos aguas
    c.fillStyle = '#c9573d'; c.beginPath(); c.moveTo(x - 24, t + 6); c.lineTo(ox, t - 104); c.lineTo(x + w + 24, t + 6); c.closePath(); c.fill(); c.stroke();
    c.save(); c.clip(); c.strokeStyle = '#8d3725'; c.lineWidth = 2; for (let f = 0; f < 8; f++) for (let g = -1; g < 15; g++) { c.beginPath(); c.arc(x - 24 + g * 24 + (f % 2) * 12, t - 104 + f * 15, 12, 0, Math.PI); c.stroke(); } c.restore();
  } else if (q.techo === 1) {                       // cornisa clásica
    c.fillStyle = '#fff6e6'; c.beginPath(); c.rect(x - 12, t - 16, w + 24, 22); c.fill(); c.stroke();
    for (let g = 0; g < 13; g++) { c.beginPath(); c.roundRect(x + 4 + g * (w - 8) / 13, t - 48, 11, 32, 5); c.fill(); c.stroke(); }
    c.beginPath(); c.rect(x - 8, t - 58, w + 16, 11); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(ox - 52, t - 58); c.quadraticCurveTo(ox - 30, t - 64, ox - 26, t - 84); c.quadraticCurveTo(ox, t - 112, ox + 26, t - 84); c.quadraticCurveTo(ox + 30, t - 64, ox + 52, t - 58); c.closePath(); c.fill(); c.stroke();
  } else if (q.techo === 2) {                       // moderna con jardín arriba
    c.fillStyle = '#5b4a42'; c.beginPath(); c.rect(x - 34, t - 14, w + 68, 20); c.fill(); c.stroke();
    c.fillStyle = '#6fb56a'; c.beginPath(); c.moveTo(x - 20, t - 14); for (let g = 0; g <= w + 40; g += 20) c.quadraticCurveTo(x - 20 + g - 10, t - 44 - sem(g) * 16, x - 20 + g, t - 24); c.lineTo(x + w + 20, t - 14); c.closePath(); c.fill(); c.stroke();
    for (let g = 0; g < 7; g++) figura(c, FLORES[g % 4], x + 12 + g * 41, t - 16, 46 + sem(g) * 12, { giro: Math.sin(T + g) * .04 });
  } else {                                          // estilo misión
    c.fillStyle = PAREDES[q.pared]; c.beginPath(); c.moveTo(x, t + 3); c.lineTo(x, t - 22); c.quadraticCurveTo(x + 42, t - 22, x + 52, t - 50); c.quadraticCurveTo(x + 92, t - 52, x + 98, t - 78); c.quadraticCurveTo(ox, t - 128, x + w - 98, t - 78); c.quadraticCurveTo(x + w - 92, t - 52, x + w - 52, t - 50); c.quadraticCurveTo(x + w - 42, t - 22, x + w, t - 22); c.lineTo(x + w, t + 3); c.fill(); c.stroke();
    c.fillStyle = '#5a3a2c'; c.beginPath(); c.arc(ox, t - 56, 15, 0, 7); c.fill(); c.stroke();
  }
}
function foquitos(c, ox) {                           // foquitos de Navidad
  const w = 268, x = ox - w / 2, t = PISO + 34 - 262;
  if (luces > 0) {
    const n = 15, py = u => t + 14 + Math.abs(Math.sin(u * Math.PI * 4)) * 17; c.strokeStyle = '#2f5f35'; c.lineWidth = 2.4; c.beginPath(); for (let i = 0; i <= 60; i++) c.lineTo(x + w * i / 60, py(i / 60)); c.stroke();
    for (let i = 0; i <= n * luces; i++) { const u = i / n, col = ['#ff4b3e', '#ffd23f', '#58c46b', '#5fb0ff', '#ff8fd0'][i % 5], b = .55 + .45 * Math.sin(T * 3 + i * 1.7), X = x + w * u, Y = py(u) + 6; const g = c.createRadialGradient(X, Y, 1, X, Y, 22); g.addColorStop(0, col + 'cc'); g.addColorStop(1, col + '00'); c.globalAlpha = b; c.fillStyle = g; c.fillRect(X - 22, Y - 22, 44, 44); c.globalAlpha = 1; c.fillStyle = col; c.beginPath(); c.ellipse(X, Y, 4.5, 6.5, 0, 0, 7); c.fill(); }
  }
}
const imgCosa = s => s.i === 'casa' ? 'casa_' + S.casita : s.i;
function anchoCosa(s) { if (s.i === 'flor') return s.h * .62; const im = IMG[imgCosa(s)]; return im ? s.h * im.width / im.height : s.h; }
function escenaCasa(c, ox, foto) {
  fondo(c, 'noche', false, .62);
  if (foto !== 'ya') { c.fillStyle = '#1b2a5a22'; c.fillRect(0, -40, VW, VH + 440); }
  casaBase(c, C, ox);
  for (const r of C.rayas) { c.lineCap = c.lineJoin = 'round'; c.strokeStyle = r.c; c.lineWidth = 5; c.beginPath(); r.p.forEach((p, i) => i ? c.lineTo(ox + p[0], p[1]) : c.moveTo(ox + p[0], p[1])); c.stroke(); }
  C.cosas.forEach((s, i) => {
    const x = ox + s.dx;
    if (s.i === 'flor') { c.save(); if (s.v) { c.translate(x, 0); c.scale(-1, 1); c.translate(-x, 0); } florPropia(c, x, s.y, s.h, T * 1.3 + i); c.restore(); }
    else figura(c, imgCosa(s), x, s.y, s.h, { voltea: s.v });
    if (i === sel && !foto) { const w = anchoCosa(s); c.setLineDash([7, 6]); c.strokeStyle = '#fff'; c.lineWidth = 2.6; c.strokeRect(x - w / 2 - 6, s.y - s.h - 6, w + 12, s.h + 12); c.setLineDash([]); }
  });
  foquitos(c, ox);
  if (conGente) {
    const y = PISO + 128; sombra(c, ox - 78, y, 36); figura(c, 'ali_feliz', ox - 78, y + 2 - Math.abs(Math.sin(T * 3)) * 5, 158);
    sombra(c, ox + 18, y + 14, 38); figura(c, 'taco_sienta', ox + 18, y + 16, 84, { sy: 1 + Math.sin(T * 3) * .012 });
  }
  dibPartes(c);
}
let colLapiz = 0;
function editor() {
  C = S.casa || casaNueva(); sel = -1; lapiz = false; luces = 0; conGente = false; M = null; cam = 0; modo = 'casa'; partes = [];
  ponerPieza('noche'); ver('hud', true); $('nflores').textContent = S.flores; $('nombre').textContent = TXT.niveles[4]; ver('editor', true);
  const ch = $('charola'); ch.innerHTML = '';
  const lista = ['ar_puerta', 'ar_ventana', 'ar_balcon', 'ar_cuadrada', 'ar_redonda', 'flor', 'ar_buga', 'ar_farol', 'ar_palma', 'it_rosa', 'it_girasol', 'it_tulipan', 'it_margarita', 'it_regalo', 'it_horchata', 'casa'];
  const elige = i => { sel = i; ver('selbar', i >= 0); if (i >= 0) pista(''); };
  const guardaC = () => { S.casa = C; guardar(); };
  for (const q of lista) {
    const b = document.createElement('button');
    if (q === 'flor') { const k = document.createElement('canvas'); k.width = 108; k.height = 120; const z = k.getContext('2d'); florPropia(z, 54, 116, 112, 0); b.appendChild(k); }
    else { const im = document.createElement('img'); im.src = 'img/' + (q === 'casa' ? 'casa_' + S.casita : q) + '.webp'; b.appendChild(im); }
    b.onclick = () => { if (C.cosas.length > 70) return; const abajo = /flor|it_|buga|farol|palma|casa/.test(q) ; C.cosas.push({ i: q, dx: azar(-50, 50), y: abajo ? PISO + azar(60, 100) : PISO - azar(60, 120), h: ALTO_NUEVO[q] }); elige(C.cosas.length - 1); lapiz = false; $('elapiz').classList.remove('on'); SON.brota(); guardaC(); };
    ch.appendChild(b);
  }
  let agarre = null, raya = null;
  const ox = () => VW / 2;
  toque = {
    baja: p => {
      if (lapiz) { raya = { c: COLORES[colLapiz], p: [[p.x - ox(), p.y]] }; C.rayas.push(raya); elige(-1); return; }
      for (let i = C.cosas.length - 1; i >= 0; i--) { const s = C.cosas[i], w = Math.max(44, anchoCosa(s)); if (Math.abs(p.x - ox() - s.dx) < w / 2 + 6 && p.y < s.y + 8 && p.y > s.y - s.h - 8) { C.cosas.push(C.cosas.splice(i, 1)[0]); elige(C.cosas.length - 1); agarre = { s, dx: s.dx - p.x, dy: s.y - p.y }; SON.toque(); return; } }
      elige(-1);
    },
    mueve: p => {
      if (raya) { const u = raya.p[raya.p.length - 1], q = [p.x - ox(), p.y]; if (Math.hypot(u[0] - q[0], u[1] - q[1]) > 3) { raya.p.push(q.map(v => +v.toFixed(1))); if (raya.p.length % 5 === 0) SON.lapiz(); } }
      else if (agarre) { agarre.s.dx = clamp(p.x + agarre.dx, -VW / 2, VW / 2); agarre.s.y = clamp(p.y + agarre.dy, 200, VH - 30); }
    },
    sube: () => { if (raya || agarre) guardaC(); raya = agarre = null; },
  };
  $('elapiz').classList.remove('on'); $('elapiz').innerHTML = '✏️ lápiz'; colLapiz = 0;
  document.querySelectorAll('#selbar button').forEach(b => b.onclick = () => {
    const s = C.cosas[sel]; if (!s) return; const a = b.dataset.a;
    if (a === 'mas') s.h = Math.min(330, s.h * 1.15); if (a === 'menos') s.h = Math.max(26, s.h / 1.15); if (a === 'gira') s.v = !s.v; if (a === 'borra') { C.cosas.splice(sel, 1); elige(-1); } SON.toque(); guardaC();
  });
  $('epared').onclick = () => { C.pared = (C.pared + 1) % PAREDES.length; SON.toque(); guardaC(); };
  $('etecho').onclick = () => { C.techo = (C.techo + 1) % 4; SON.brota(); guardaC(); };
  $('elapiz').onclick = () => { if (lapiz && colLapiz < COLORES.length - 1) colLapiz++; else if (lapiz) { lapiz = false; colLapiz = 0; } else lapiz = true; elige(-1); $('elapiz').classList.toggle('on', lapiz); $('elapiz').innerHTML = lapiz ? `✏️ <span style="display:inline-block;width:18px;height:18px;border-radius:50%;border:2px solid #3b2418;vertical-align:-4px;background:${COLORES[colLapiz]}"></span>` : '✏️ lápiz'; };
  $('eundo').onclick = () => { if (C.rayas.length && lapiz) C.rayas.pop(); else if (C.cosas.length) C.cosas.pop(); elige(-1); SON.toque(); guardaC(); };
  $('elisto').onclick = async () => { guardaC(); elige(-1); toque = null; ver('editor', false); pista(''); await gran_final(); };
}
async function nivel5() {
  editor(); pista('Diseña tu casa: toca una pieza y <b>arrástrala</b> a donde quieras');
  await new Promise(ok => setTimeout(ok, 5200)); if (modo === 'casa' && !$('editor').classList.contains('oculto')) pista('');
}
async function gran_final() {
  conGente = true; SON.listo(); modo = 'final'; S.nivel = 5; guardar(); ver('hud', false);
  for (let i = 1; i <= 15; i++) { luces = i / 15; SON.brota(); await pausa(.09); }
  for (let i = 0; i < 4; i++) { chispas(VW / 2 + azar(-120, 120), azar(220, 420), 14, 'petalo'); await pausa(.4); }
  await pausa(1.4);
  await tarjeta(Object.assign({ cls: 'carta', b: 'Ver mi casa' }, TXT.carta));
  pantallaFinal();
}
function foto() {
  const AL = 1560, k = document.createElement('canvas'); k.width = 1080; k.height = AL; const c = k.getContext('2d'), vw0 = VW, m = 44;
  c.fillStyle = '#fbf3e2'; c.fillRect(0, 0, 1080, AL);
  const w = 1080 - m * 2, h = AL - 220, e = w / 440; c.save(); c.beginPath(); c.roundRect(m, m, w, h, 26); c.clip();
  VW = 440; c.translate(m, m); c.scale(e, e); c.translate(0, -(PISO + 165 - h / e)); const pt = partes; partes = []; escenaCasa(c, 220, 'ya'); partes = pt; VW = vw0; c.restore();
  c.lineWidth = 6; c.strokeStyle = '#3b2418'; c.beginPath(); c.roundRect(m, m, w, h, 26); c.stroke();
  c.fillStyle = '#3b2418'; c.textAlign = 'center'; c.font = '700 66px Noteworthy, "Bradley Hand", cursive'; c.fillText('La casa de Alicia', 540, AL - 88);
  c.font = '700 34px Noteworthy, "Bradley Hand", cursive'; c.fillText('Arq. Alicia · Ing. Taco · Navidad 2026', 540, AL - 34);
  return k;
}
function pantallaFinal() {
  const k = foto(), url = k.toDataURL('image/jpeg', .9);
  $('papel').className = 'papel carta';
  $('papel').innerHTML = `<img class="final" src="${url}" alt="La casa de Alicia"><div class="acciones"><button class="btn" id="gfoto">Guardar mi dibujo</button><button class="btn claro" id="gmas">Seguir decorando</button><button class="btn claro" id="gotra">Jugar otra vez</button></div>`;
  ver('tarjeta', true);
  let f = null; k.toBlob(b => { f = new File([b], 'la-casa-de-alicia.jpg', { type: 'image/jpeg' }); }, 'image/jpeg', .92);   // lista antes del toque: el iPhone lo exige
  $('gfoto').onclick = async () => {
    if (!f) return;
    try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = url; a.download = f.name; a.click();
  };
  $('gmas').onclick = () => { ver('tarjeta', false); editor(); };
  $('gotra').onclick = () => { ver('tarjeta', false); jugar(0); };
}

/* ==========================================================
   9. ARRANQUE
   ========================================================== */
const NIVELES = [nivel1, nivel2, nivel3, nivel4, nivel5];
async function jugar(desde) {
  ver('portada', false);
  for (let n = desde; n < 5; n++) {
    ver('hud', true); $('nombre').textContent = TXT.niveles[n]; ponerPieza(n >= 3 ? 'noche' : 'jardin');
    if (n < 4) {
      modo = 'nivel'; conGente = false; await NIVELES[n]();
      const j = M.juntas, t = M.total;
      await tarjeta({ h: ['¡Lo terminaste!', '¡Floreció!', '¡Hielo y fuego!', '¡Taco tiene casa!'][n], p: [`Juntaste <b>${j} de ${t}</b> flores.`, ['El pueblo ya tiene color y tres puentes con tu firma.', 'Tu flor ya existe. Va a salir en todo el juego.', 'Congelaste dos ríos y derretiste dos muros. Con un dedo.', 'Ahora falta la más importante: la tuya.'][n]], b: n < 3 ? 'Siguiente' : 'Diseñar mi casa' });
    } else await nivel5();
  }
}
function portada() {
  modo = 'portada'; ver('portada', true); ver('hud', false);
  mundo({ fondo: 'calle', largo: 1500, huecos: [] }); A.x = VW * .42;
}
let ultimo = performance.now();
function cuadro(t) {
  requestAnimationFrame(cuadro);
  let dt = Math.min(.05, (t - ultimo) / 1000); ultimo = t;
  if (modo === 'portada' && M) {
    T += dt; P.y = PISO; P.modo = 'sigue';
    if (A.x < 1500 - VW * .4) { A.modo = 'camina'; A.x += 46 * dt; A.paso += 74 * dt; P.paso += 64 * dt; P.quieto = 0; M.fin = T + 4; }
    else { A.modo = 'feliz'; P.quieto = 1; if (T > M.fin) A.x = VW * .42; }
    P.x = A.x - 105;
    cam = clamp(A.x - VW * .5, 0, 1500 - VW); M.pintado = A.x + 8;
  } else for (let i = 0; i < PRISA; i++) paso(dt);
  if ((modo === 'final' || modo === 'casa') && Math.random() < dt * 7) partes.push({ x: azar(0, VW), y: -10, vx: azar(-12, 12), vy: azar(38, 70), t: 0, d: 13, g: 0, tipo: 'nieve', r: azar(2.5, 5) });
  cx.setTransform(K * DPR, 0, 0, K * DPR, 0, 0);
  cx.clearRect(0, 0, VW, VH);
  if (modo === 'casa' || modo === 'final') {
    const meta = modo === 'casa' ? Math.max(0, PISO + 142 - (VH - $('editor').offsetHeight / K)) : 0;
    alza = mezcla(alza, meta, 1 - Math.pow(.004, dt)); cx.save(); cx.translate(0, -alza); escenaCasa(cx, VW / 2, modo === 'final' ? 'si' : null); cx.restore();
  } else { alza = 0; if (M) escena(cx); }
}
$('musica').onclick = () => { musicaOn = !musicaOn; $('musica').classList.toggle('no', !musicaOn); };
cargar(p => { $('carga').style.width = (p * 100) + '%'; }).then(() => {
  document.querySelector('.barra').classList.add('oculto'); ver('jugar', true); ver('continuar', S.nivel > 0);
  portada(); requestAnimationFrame(cuadro);
  $('jugar').onclick = async () => { audio(); SON.listo(); ver('portada', false); await tarjeta(TXT.bienvenida); jugar(0); };
  $('continuar').onclick = () => { audio(); SON.listo(); jugar(Math.min(S.nivel, 4)); };
});
