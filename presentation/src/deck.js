/* ============================================================
   Seasonal Herding in the Himachal Hills, 1881–1961
   Slide engine and visuals. No external libraries; data in window.D.
   ============================================================ */
(() => {
"use strict";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const NS = "http://www.w3.org/2000/svg";
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const fmt = n => n.toLocaleString("en-IN");
const STATIC = /static/.test(location.search);
if (STATIC) document.documentElement.classList.add("static");
function S(tag, attrs = {}, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
function T(parent, x, y, text, attrs = {}) { const t = S("text", { x, y, ...attrs }, parent); t.textContent = text; return t; }
function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function tween(ms, fn, done) {
  if (true) { fn(1, 1); if (done) done(); return; }
  const t0 = performance.now();
  const tick = now => { const t = Math.min(1, (now - t0) / ms); fn(ease(t), t); if (t < 1) requestAnimationFrame(tick); else if (done) done(); };
  requestAnimationFrame(tick);
}
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const SOURCE_NAME = { Brahmaur: "Brahmaur survey", Newell: "Newell", Rose: "Rose's Glossary, Vol. 2", "1881": "1881 census", Kupha: "Kupha survey" };
const srcLabel = k => { const [s, p] = k.split(":"); return `${SOURCE_NAME[s] || s + (/^\d/.test(s) ? "" : " survey")}, PDF p. ${p}`; };

/* ---------------- slide engine ---------------- */
const stage = $("#stage");
const slides = $$(".slide");
const H = {};
let cur = 0, step = 0, timers = [];
const later = (fn, ms) => fn();
function clearTimers() { timers.forEach(clearTimeout); timers = []; }
function stepsOf(el) {
  return 0;
  let n = 0;
  $$(".frag", el).forEach(f => n = Math.max(n, +f.dataset.step || 0));
  const h = H[el.id]; if (h && h.steps) n = Math.max(n, h.steps);
  return n;
}
function fit() { const s = Math.min(innerWidth / 1600, innerHeight / 900); stage.style.transform = `translate(${-800 * s}px, ${-450 * s}px) scale(${s})`; }
function applyStep(el, i) {
  $$(".frag", el).forEach(f => f.classList.toggle("on", (+f.dataset.step || 0) <= i));
  const h = H[el.id]; if (h && h.step) h.step(el, 99);
  const n = stepsOf(el); if (!$("#stepdots")) return;
  $("#stepdots").innerHTML = n ? Array.from({ length: n + 1 }, (_, k) => `<i class="${k <= i ? "on" : ""}"></i>`).join("") : "";
}
function go(n, st = 0, force = false) {
  n = Math.max(0, Math.min(slides.length - 1, n));
  if (n !== cur || force) {
    const old = slides[cur]; old.classList.remove("active");
    const ho = H[old.id]; if (ho && ho.leave) ho.leave(old);
    clearTimers();
    cur = n;
    const el = slides[cur]; el.classList.add("active");
    const h = H[el.id]; if (h && h.enter) h.enter(el);
  }
  step = Math.max(0, Math.min(st, stepsOf(slides[cur])));
  applyStep(slides[cur], step);
  chrome();
}
function next() { const n = stepsOf(slides[cur]); if (step < n) { step++; applyStep(slides[cur], step); chrome(); } else if (cur < slides.length - 1) go(cur + 1, 0); }
function prev() { if (step > 0) { step--; applyStep(slides[cur], step); chrome(); } else if (cur > 0) go(cur - 1, stepsOf(slides[cur - 1])); }
function chrome() {
  const el = slides[cur];
  document.body.classList.toggle("photo-slide", el.classList.contains("photo") || el.id === "s-title");
  $("#foot-mid").textContent = el.dataset.section || "";
  $("#counter").textContent = `${cur + 1} of ${slides.length}`;
  $("#progress .bar").style.width = `${(cur / (slides.length - 1)) * 100}%`;
  history.replaceState(null, "", `#${cur + 1}${step ? "." + step : ""}`);
  if ($("#notes").classList.contains("open")) renderNotes();
  syncPresenter();
}

/* ---------------- photos and credits ---------------- */
$$(".slide.photo").forEach(s => { const k = s.dataset.photo; $(".photo-bg", s).style.backgroundImage = `url(${D.photos[k]})`; });
$$(".title-photo").forEach(p => p.style.backgroundImage = `url(${D.photos[p.dataset.photo]})`);
$$("[data-credit]").forEach(c => { const k = c.dataset.credit, m = D.credits[k]; if (m) c.textContent = `Photo: ${m.artist}, ${m.license}, via Wikimedia Commons`; });
$("#credit-list").innerHTML = Object.entries(D.credits).map(([k, m]) => `<div><b>${m.title.replace(/\.(jpe?g|JPG)$/, "")}</b>, by ${m.artist}. ${m.license}. <span class="muted">${m.page}</span></div>`).join("");
$$("img[data-img]").forEach(i => i.src = D.imgs[i.dataset.img] || "");

/* ---------------- overlays ---------------- */
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 1600); }
function notesHTML(el) { const a = $("aside.notes", el); return `<h4>Slide ${cur + 1}: ${el.dataset.title || ""}</h4>${a ? a.innerHTML : "<p class='muted'>No notes for this slide.</p>"}`; }
function renderNotes() { $("#notes .panel").innerHTML = notesHTML(slides[cur]); }
function toggle(id) { const o = $(id); o.classList.toggle("open"); return o.classList.contains("open"); }
function overview() {
  const g = $("#overview .grid");
  g.innerHTML = slides.map((s, i) => `<div class="thumb ${i === cur ? "cur" : ""}" data-i="${i}"><div class="n">Slide ${i + 1}</div><div class="t">${s.dataset.title || ""}</div><div class="s">${s.dataset.section || ""}</div></div>`).join("");
  $$(".thumb", g).forEach(t => t.onclick = () => { $("#overview").classList.remove("open"); go(+t.dataset.i, 0); });
}
function openPage(k) {
  const src = D.pages[k];
  if (!src) { toast("That page image is not embedded in the deck"); return; }
  const lb = $("#lightbox"); $("img", lb).src = src; $(".cap", lb).textContent = srcLabel(k); lb.classList.add("open");
}
document.addEventListener("click", e => {
  const c = e.target.closest(".cite.page");
  if (c) { openPage(c.dataset.k); return; }
  if (e.target.closest("#lightbox")) $("#lightbox").classList.remove("open");
});

/* presenter window */
let pres = null, presT0 = 0;
function openPresenter() {
  pres = window.open("", "deck-presenter", "width=980,height=700");
  if (!pres) { toast("Allow pop-ups to open the presenter view"); return; }
  presT0 = Date.now();
  pres.document.write(`<!doctype html><title>Presenter View</title><style>
    body{font-family:'Source Sans 3',Segoe UI,system-ui,sans-serif;margin:0;background:#f8f4ec;color:#23202a;display:grid;grid-template-rows:auto 1fr auto;height:100vh}
    header{display:flex;justify-content:space-between;align-items:center;padding:14px 22px;background:#23202a;color:#fff7e8}
    #clock{font:600 34px/1 ui-monospace,Consolas,monospace} #pos{font-size:18px}
    main{padding:18px 26px;overflow:auto;font-size:22px;line-height:1.5} main h4{font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#74695f;margin:0 0 8px}
    main ul{padding-left:22px} footer{padding:12px 22px;border-top:2px solid #e2d6c2;font-size:17px;color:#74695f;display:flex;justify-content:space-between}
    button{font:inherit;padding:6px 16px;border-radius:8px;border:1px solid #c9b9a2;background:#fffaf2;cursor:pointer}</style>
    <header><div id="pos"></div><div id="clock">00:00</div><div><button id="rs">Reset Timer</button></div></header>
    <main id="nt"></main><footer><div id="nx"></div><div><button id="pv">Back</button> <button id="nv">Next</button></div></footer>`);
  pres.document.close();
  const d = pres.document;
  d.getElementById("nv").onclick = () => next(); d.getElementById("pv").onclick = () => prev(); d.getElementById("rs").onclick = () => presT0 = Date.now();
  pres.addEventListener("keydown", onKey);
  syncPresenter();
}
function syncPresenter() {
  if (!pres || pres.closed) return;
  try {
    const d = pres.document, el = slides[cur], n = stepsOf(el);
    d.getElementById("pos").textContent = `Slide ${cur + 1} of ${slides.length}${n ? `, step ${step} of ${n}` : ""}${el.dataset.section ? `, ${el.dataset.section}` : ""}`;
    d.getElementById("nt").innerHTML = notesHTML(el);
    const nx = slides[cur + 1]; d.getElementById("nx").textContent = nx ? `Next: ${nx.dataset.title}` : "End of presentation";
  } catch (e) {}
}
setInterval(() => {
  if (!pres || pres.closed) return;
  const s = Math.floor((Date.now() - presT0) / 1000);
  try { pres.document.getElementById("clock").textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; } catch (e) {}
}, 500);

const THEMES = ["pahari", "archive", "alpine"];
function setTheme(t) { document.documentElement.dataset.theme = t; localStorage.setItem("deck-theme", t); go(cur, step, true); }
function onKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (["ArrowRight", "ArrowDown", " ", "PageDown", "Enter"].includes(k)) { e.preventDefault(); next(); }
  else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(k)) { e.preventDefault(); prev(); }
  else if (k === "Home") go(0); else if (k === "End") go(slides.length - 1);
  else if (k === "n" || k === "N") { if (toggle("#notes")) renderNotes(); }
  else if (k === "o" || k === "O") { overview(); toggle("#overview"); }
  else if (k === "p" || k === "P") openPresenter();
  else if (k === "t" || k === "T") { const t = THEMES[(THEMES.indexOf(document.documentElement.dataset.theme) + 1) % THEMES.length]; setTheme(t); toast(`Colour theme: ${t}`); }
  else if (k === "f" || k === "F") { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); }
  else if (k === "?") toggle("#help");
  else if (k === "Escape") $$(".overlay.open").forEach(o => o.classList.remove("open"));
}
document.addEventListener("keydown", onKey);

/* river textures */
(function riverPatterns() {
  const surf = `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='120'><g fill='none' stroke='#ffffff' stroke-width='3' stroke-linecap='round' opacity='.9'><path d='M10 30 q12 -8 24 0 t24 0'/><path d='M150 70 q12 -8 24 0 t24 0'/><path d='M280 40 q12 -8 24 0 t24 0'/><path d='M60 95 q10 -6 20 0 t20 0'/><path d='M330 100 q10 -6 20 0'/><path d='M220 15 q10 -6 20 0'/></g></svg>`;
  const deep = `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='160'><g fill='none' stroke='#ffffff' stroke-width='2.4' opacity='.55'><path d='M0 40 C100 20 300 60 400 40'/><path d='M0 90 C100 110 300 70 400 90'/><path d='M0 135 C120 120 280 150 400 135'/></g></svg>`;
  let peb = ""; const r = rng(3);
  for (let i = 0; i < 26; i++) peb += `<ellipse cx='${(r() * 400).toFixed(0)}' cy='${(20 + r() * 110).toFixed(0)}' rx='${(5 + r() * 13).toFixed(0)}' ry='${(3 + r() * 6).toFixed(0)}' fill='#8a6a3a' opacity='${(.15 + r() * .25).toFixed(2)}'/>`;
  const bed = `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='140'>${peb}</svg>`;
  const u = s => `url("data:image/svg+xml;utf8,${encodeURIComponent(s)}")`;
  $$(".river").forEach(rv => { $(".surface .flow", rv).style.backgroundImage = u(surf); $(".deep .flow", rv).style.backgroundImage = u(deep); $(".bed .flow", rv).style.backgroundImage = u(bed); });
})();

/* ================================================================ VISUALS */
const RIVER_COL = () => ({ Ravi: css("--blue"), Sutlej: css("--green"), Chenab: css("--plum"), Beas: css("--ochre"), Yamuna: css("--red"), "": css("--faint") });

/* ---------- title slide ---------- */
let titleRAF = 0;
H["s-title"] = {
  enter() {
    // contour lines, drawn in on entry
    const cs = $("#title-contours"); clear(cs);
    const r = rng(11);
    [[1180, 260, 11], [260, 760, 6]].forEach(([cx, cy, n]) => {
      for (let k = 1; k <= n; k++) {
        const R = 30 + k * 44, a1 = r() * 6, a2 = r() * 6, pts = [];
        for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2, rr = R * (1 + .09 * Math.sin(3 * a + a1) + .05 * Math.sin(5 * a + a2)); pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a) * .7).toFixed(1)}`); }
        const p = S("polyline", { points: pts.join(" "), fill: "none", stroke: "#8a785f", "stroke-opacity": .16, "stroke-width": 1.2 }, cs);
        if (!STATIC) { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; p.style.transition = `stroke-dashoffset ${2.4 + k * .15}s ease ${.1 * k}s`; requestAnimationFrame(() => requestAnimationFrame(() => p.style.strokeDashoffset = 0)); }
      }
    });
    // elevation profile along the Gaddi route (real terrain data)
    const svg = $("#title-profile"); clear(svg);
    const P = D.map.profile, M = D.map.marks, maxD = P[P.length - 1][0];
    const X = d => 40 + d / maxD * 1520, Y = e => 880 - e / 6000 * 205;
    const line = P.map(([d, e]) => `${X(d).toFixed(1)},${Y(e).toFixed(1)}`).join(" L");
    const defs = S("defs", {}, svg), gr = S("linearGradient", { id: "pg", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    S("stop", { offset: "0", "stop-color": css("--paper2"), "stop-opacity": .97 }, gr); S("stop", { offset: "1", "stop-color": css("--bg"), "stop-opacity": 1 }, gr);
    const area = S("path", { d: `M${X(0)},900 L${line} L${X(maxD)},900 Z`, fill: "url(#pg)" }, svg);
    [2000, 4000].forEach(e => { S("line", { x1: 40, x2: 1560, y1: Y(e), y2: Y(e), stroke: css("--line"), "stroke-dasharray": "3 6" }, svg); T(svg, 44, Y(e) - 5, `${fmt(e)} m`, { "font-size": 12, fill: css("--muted") }); });
    const pl = S("path", { d: `M${line}`, fill: "none", stroke: css("--ink"), "stroke-width": 2.2, "stroke-linejoin": "round" }, svg);
    const marks = S("g", { class: "t-in", style: "--d:2.2s" }, svg);
    M.forEach(([n, d, e]) => {
      const peak = /Range/.test(n), x = X(d), y = Y(e);
      S("circle", { cx: x, cy: y, r: peak ? 3.5 : 5, fill: peak ? css("--ink") : css("--red") }, marks);
      const label = n === "Keylong" ? "Lahaul (Keylong)" : n;
      const sub = peak ? `c. ${fmt(Math.round(e / 100) * 100)} m` : (n === "Kangra" ? "winter grazing" : n === "Keylong" ? "summer pastures" : "home village");
      const anchor = n === "Kangra" ? "start" : n === "Keylong" ? "end" : "middle";
      T(marks, x + (n === "Kangra" ? 8 : 0), y - 30, label, { "text-anchor": anchor, "font-size": 15, "font-weight": 700, "font-style": peak ? "italic" : "normal", fill: css("--ink"), stroke: css("--bg"), "stroke-width": 4, "paint-order": "stroke" });
      T(marks, x + (n === "Kangra" ? 8 : 0), y - 13, sub, { "text-anchor": anchor, "font-size": 12.5, fill: css("--muted"), stroke: css("--bg"), "stroke-width": 4, "paint-order": "stroke" });
    });
    if (!STATIC) {
      const L = pl.getTotalLength(); pl.style.strokeDasharray = L; pl.style.strokeDashoffset = L; pl.style.transition = "stroke-dashoffset 2.6s cubic-bezier(.4,.1,.2,1) .5s";
      area.style.opacity = 0; area.style.transition = "opacity 1.2s ease 1.2s";
      requestAnimationFrame(() => requestAnimationFrame(() => { pl.style.strokeDashoffset = 0; area.style.opacity = 1; }));
    }
    // a flock moving with the seasons: Jan–Mar Kangra, Apr up to Brahmaur, Jul over to Lahaul, Sep back, Oct–Nov down
    const flock = S("g", { class: "flock" }, svg), rr = rng(4);
    const sheep = Array.from({ length: 13 }, () => ({ c: S("circle", { r: 3.6 + rr() * 1.6, fill: "#fffaf0", stroke: css("--ink"), "stroke-width": 1.2 }, flock), lag: rr() * .018, dy: -6 - rr() * 10, dx: (rr() - .5) * 18 }));
    const tag = T(svg, 1560, 858, "", { "text-anchor": "end", "font-size": 15, "font-weight": 700, fill: css("--red"), stroke: css("--bg"), "stroke-width": 4, "paint-order": "stroke" });
    const ub = M.find(m => m[0] === "Brahmaur")[1] / maxD;
    const uAt = t => { const m = t * 12; if (m < 3) return 0; if (m < 4) return ease(m - 3) * ub; if (m < 6) return ub; if (m < 6.6) return ub + ease((m - 6) / .6) * (1 - ub); if (m < 8.2) return 1; if (m < 8.8) return 1 - ease((m - 8.2) / .6) * (1 - ub); if (m < 9.4) return ub; if (m < 11) return ub - ease((m - 9.4) / 1.6) * ub; return 0; };
    const elevAt = d => { let i = P.findIndex(p => p[0] >= d); if (i <= 0) return P[0][1]; const [d0, e0] = P[i - 1], [d1, e1] = P[i]; return e0 + (e1 - e0) * (d - d0) / (d1 - d0 || 1); };
    const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const PLACE = m => m < 3 || m >= 11 ? "in the low hills of Kangra" : m < 4 ? "climbing to Brahmaur" : m < 6 ? "at Brahmaur" : m < 6.6 ? "crossing into Lahaul" : m < 8.2 ? "on the summer pastures" : m < 8.8 ? "returning over the pass" : m < 9.4 ? "at Brahmaur" : "descending to Kangra";
    const t0 = performance.now(), start = STATIC ? 0 : 3200;
    cancelAnimationFrame(titleRAF);
    const loop = now => {
      const el = now - t0;
      if (el > start || STATIC) {
        const T0 = STATIC ? .42 : ((el - start) / 22000) % 1;
        sheep.forEach(s => { const d = uAt((T0 - s.lag + 1) % 1) * maxD; s.c.setAttribute("cx", X(d) + s.dx); s.c.setAttribute("cy", Y(elevAt(d)) + s.dy); });
        const d = uAt(T0) * maxD, m = T0 * 12;
        tag.textContent = `${MONTHS[Math.floor(m)]}: the flock is ${PLACE(m)}`;
      }
      if (!STATIC) titleRAF = requestAnimationFrame(loop);
    };
    titleRAF = requestAnimationFrame(loop);
  },
  leave() { cancelAnimationFrame(titleRAF); }
};

/* ---------- relief map ---------- */
function proj(lon, lat) {
  const M = D.map, n = 2 ** M.z;
  const x = (lon + 180) / 360 * n;
  const y = (1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * n;
  return [(x - M.fx0) * 256 * M.up, (y - M.fy0) * 256 * M.up];
}
const STUDY = ["Brahmaur", "Chitrari", "Devi-Kothi", "Maingal", "Kanum", "Kothi", "Nachar", "Shakrori", "Kupha", "Tandi", "Bir", "Chaupal"];
H["s-region"] = {
  steps: 2,
  enter() {
    const svg = $("#map-svg"); clear(svg);
    const [vx0] = proj(75.82, 32), [vx1] = proj(78.98, 32), [, vyc] = proj(77, 32.05), vw = vx1 - vx0, vh = vw * 600 / 780;
    svg.setAttribute("viewBox", `${vx0} ${vyc - vh / 2} ${vw} ${vh}`);
    S("image", { href: D.relief, x: 0, y: 0, width: D.map.w, height: D.map.h }, svg);
    const halo = { stroke: "#fbf8f0", "stroke-width": 14, "paint-order": "stroke", "stroke-linejoin": "round" };
    // regions of 1961 (approximate label positions)
    [["CHAMBA", 32.78, 76.08], ["PANGI", 33.17, 76.85], ["LAHAUL", 32.62, 77.35], ["SPITI", 32.2, 78.05], ["KANGRA", 32.02, 76.2], ["KULLU", 31.86, 77.38],
     ["MANDI", 31.6, 76.92], ["KINNAUR", 31.3, 78.5], ["MAHASU", 31.12, 77.55], ["SIRMUR", 30.62, 77.42]].forEach(([n, la, lo]) => {
      const [x, y] = proj(lo, la); T(svg, x, y, n, { "text-anchor": "middle", "font-size": 60, "letter-spacing": 14, fill: "#7d7262", "font-weight": 600, ...halo, "stroke-width": 10 });
    });
    { const [x1, y1] = proj(76.2, 32.2), [x2, y2] = proj(76.85, 32.32); const a = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
      T(svg, (x1 + x2) / 2, (y1 + y2) / 2, "Dhauladhar Range", { "text-anchor": "middle", "font-size": 54, "font-style": "italic", fill: "#6b5b45", transform: `rotate(${a} ${(x1 + x2) / 2} ${(y1 + y2) / 2})`, ...halo, "stroke-width": 9 }); }
    // rivers
    const rg = S("g", {}, svg);
    Object.entries(D.map.rivers).forEach(([name, lines]) => {
      let best = lines[0];
      lines.forEach(l => { S("path", { d: "M" + l.map(p => p.join(",")).join("L"), fill: "none", stroke: "#2f78b7", "stroke-width": 13, "stroke-linejoin": "round", "stroke-linecap": "round", opacity: .9 }, rg); if (l.length > best.length) best = l; });
      const p = best[Math.floor(best.length * .42)];
      T(rg, p[0] + 40, p[1] - 30, name, { "font-size": 66, "font-style": "italic", "font-weight": 700, fill: "#1f5f97", ...halo, "stroke-width": 12 });
    });
    // towns and passes for orientation
    [["Chamba", 32.556, 76.126], ["Kangra", 32.1, 76.27], ["Rampur", 31.449, 77.63]].forEach(([n, la, lo]) => { const [x, y] = proj(lo, la);
      S("rect", { x: x - 13, y: y - 13, width: 26, height: 26, fill: "#5b5047" }, svg); T(svg, x + 30, y + 18, n, { "font-size": 50, fill: "#4a4038", ...halo, "stroke-width": 9 }); });
    [["Rohtang Pass", 32.371, 77.246], ["Shipki La", 31.82, 78.76]].forEach(([n, la, lo]) => { const [x, y] = proj(lo, la);
      S("path", { d: `M${x},${y - 22} L${x + 20},${y + 14} L${x - 20},${y + 14} Z`, fill: "#3a3330" }, svg); T(svg, x + 30, y + 14, n, { "font-size": 48, "font-style": "italic", fill: "#3a3330", ...halo, "stroke-width": 9 }); });
    // villages
    this.vg = S("g", { opacity: 0 }, svg);
    const C = RIVER_COL();
    D.villages.filter(v => v.lat != null && STUDY.includes(v.name)).forEach(v => {
      const [x, y] = proj(v.lon, v.lat);
      S("circle", { cx: x, cy: y, r: 30, fill: C[v.river] || C[""], stroke: "#fff", "stroke-width": 9 }, this.vg);
      const dy = v.name === "Kothi" ? 80 : v.name === "Nachar" ? -36 : 20, dx = v.name === "Nachar" ? -42 : 44, anchor = v.name === "Nachar" ? "end" : "start";
      T(this.vg, x + dx, y + dy, v.name, { "font-size": 64, "font-weight": 700, fill: "#23202a", "text-anchor": anchor, ...halo });
    });
    // routes
    this.rt = S("g", { opacity: 0 }, svg);
    const route = (a, b, c, bend, col) => {
      const [x1, y1] = proj(a[1], a[0]), [x2, y2] = proj(b[1], b[0]);
      const mx = (x1 + x2) / 2 + bend[0], my = (y1 + y2) / 2 + bend[1];
      const p = S("path", { d: `M${x1},${y1} Q${mx},${my} ${x2},${y2}`, fill: "none", stroke: col, "stroke-width": 16, "stroke-dasharray": "40 26", "stroke-linecap": "round" }, this.rt);
      const ang = Math.atan2(y2 - my, x2 - mx);
      S("path", { d: `M${x2},${y2} L${x2 - 70 * Math.cos(ang - .45)},${y2 - 70 * Math.sin(ang - .45)} L${x2 - 70 * Math.cos(ang + .45)},${y2 - 70 * Math.sin(ang + .45)} Z`, fill: col }, this.rt);
      return p;
    };
    const B = [32.44, 76.53];
    route(B, [32.12, 76.32], "winter", [-120, 40], css("--ochre"));
    route(B, [33.02, 76.48], "summer", [-90, 0], css("--green"));
    route(B, [32.6, 77.05], "summer", [0, -120], css("--green"));
    route([31.66, 78.45], [31.45, 77.66], "winter", [0, 110], css("--ochre"));
  },
  step(el, i) { if (!this.vg) return; this.vg.style.transition = this.rt.style.transition = "opacity .6s"; this.vg.setAttribute("opacity", i >= 1 ? 1 : 0); this.rt.setAttribute("opacity", i >= 2 ? 1 : 0); }
};

/* ---------- period timeline ---------- */
H["s-period"] = {
  enter() {
    const svg = $("#period-svg"); clear(svg);
    const x = y => 210 + (y - 1870) / (1966 - 1870) * 1200;
    const rows = [
      { name: "Kangra and Lahaul", segs: [[1870, 1947, "British Punjab", "--red"], [1947, 1966, "Punjab, India", "--ochre"]] },
      { name: "Chamba", segs: [[1870, 1948.3, "Princely state of Chamba", "--plum"], [1948.3, 1966, "Himachal Pradesh", "--green"]] },
      { name: "Bushahr (Kinnaur)", segs: [[1870, 1948.3, "Princely state of Rampur Bushahr", "--plum"], [1948.3, 1966, "Himachal Pradesh", "--green"]] },
    ];
    rows.forEach((r, i) => {
      const y = 30 + i * 76;
      T(svg, 195, y + 30, r.name, { "text-anchor": "end", "font-size": 20, "font-weight": 700 });
      r.segs.forEach(([a, b, lab, c], j) => {
        const rect = S("rect", { x: x(a), y, width: 0, height: 46, rx: 6, fill: css(c), opacity: .88 }, svg);
        const w = x(b) - x(a) - 4;
        later(() => tween(800, t => rect.setAttribute("width", w * t)), 200 + i * 200 + j * 400);
        T(svg, x(a) + 14, y + 30, lab, { "font-size": 18, fill: "#fff", "font-weight": 600 });
      });
    });
    const mx = x(1948.3);
    S("line", { x1: mx, x2: mx, y1: 14, y2: 280, stroke: css("--ink"), "stroke-dasharray": "5 5" }, svg);
    T(svg, mx - 10, 272, "15 April 1948: Himachal Pradesh formed", { "font-size": 17, "font-weight": 700, "text-anchor": "end" });
    const ay = 320;
    S("line", { x1: x(1870), x2: x(1966), y1: ay, y2: ay, stroke: css("--muted"), "stroke-width": 2 }, svg);
    for (let yy = 1880; yy <= 1960; yy += 10) { S("line", { x1: x(yy), x2: x(yy), y1: ay - 6, y2: ay + 6, stroke: css("--muted") }, svg); T(svg, x(yy), ay + 26, yy, { "text-anchor": "middle", "font-size": 16, fill: css("--muted") }); }
    T(svg, 195, 420, "Our sources", { "text-anchor": "end", "font-size": 20, "font-weight": 700 });
    [[1881, "1881 census"], [1891, "1891 forest report"], [1911, "Rose's Glossary"], [1931, "1931 census"], [1961, "1961 surveys and Newell"]].forEach(([yy, lab], i) => {
      S("line", { x1: x(yy), x2: x(yy), y1: ay, y2: 402, stroke: css("--blue"), "stroke-width": 2 }, svg);
      S("rect", { x: x(yy) - 9, y: 400, width: 18, height: 24, rx: 2, fill: css("--blue") }, svg);
      T(svg, x(yy), 456 + (i % 2) * 26, lab, { "text-anchor": yy === 1961 ? "end" : "middle", "font-size": 17, "font-weight": 600, fill: css("--blue") });
    });
  }
};

/* ---------- sources shelf ---------- */


/* ---------- page-score heat map ---------- */
function drawHeat(progress) {
  const cv = $("#kg-heat"), ctx = cv.getContext("2d"), W = 1060, LBL = 180, pitch = 7, cols = Math.floor((W - LBL) / pitch);
  const blocks = [[D.heat[0], "--blue", "1961 volumes", "3,754 pages, 428 read"], [D.heat[1], "--plum", "Colonial volumes", "2,939 pages, 82 read"]];
  const hts = blocks.map(b => Math.ceil(b[0].length / cols) * pitch), gap = 30, total = hts[0] + gap + hts[1];
  cv.width = W * 2; cv.height = total * 2; cv.style.height = total + "px"; ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, W, total);
  const red = css("--red"), paper = css("--paper"), ink = css("--ink"), muted = css("--muted");
  let y0 = 0;
  blocks.forEach(([s, c, name, sub], bi) => {
    const base = css(c), shown = Math.floor(s.length * progress);
    ctx.fillStyle = ink; ctx.font = "700 17px 'Source Sans 3', sans-serif"; ctx.fillText(name, 0, y0 + 18);
    ctx.fillStyle = muted; ctx.font = "15px 'Source Sans 3', sans-serif"; ctx.fillText(sub, 0, y0 + 40);
    for (let i = 0; i < s.length; i++) {
      const ch = s[i], sel = ch >= "A" && ch <= "J", v = sel ? ch.charCodeAt(0) - 65 : +ch;
      const x = LBL + (i % cols) * pitch, y = y0 + Math.floor(i / cols) * pitch;
      if (i >= shown) { ctx.fillStyle = paper; ctx.globalAlpha = 1; }
      else if (sel) { ctx.fillStyle = red; ctx.globalAlpha = 1; }
      else { ctx.fillStyle = base; ctx.globalAlpha = .07 + v * .075; }
      ctx.fillRect(x, y, pitch - 1, pitch - 1);
    }
    ctx.globalAlpha = 1; y0 += hts[bi] + gap;
  });
}


/* ---------- 3D knowledge graph ---------- */
const CONJ = [["cycle", "Herding cycle", "--green"], ["standing", "Standing order", "--muted"], ["two_sovereigns", "Two sovereigns", "--plum"], ["princely_pastures", "Raja's pastures", "--plum"],
  ["forest_department", "Forest Department", "--red"], ["roads_and_wages", "Roads and wages", "--ochre"], ["trade_and_credit", "Trade and credit", "--blue"]];
const TYPE_COL = ["--blue", "--green", "--ochre", "--plum", "--red", "--faint", "--red", "--sky"];
const TYPE_NAME = ["Groups", "Roles", "Places", "Authorities", "Events", "Things", "People", "Rivers"];
const G3 = { yaw: .2, pitch: .8, sel: -1, layer: -1, hover: -1, raf: 0, drag: null, idle: 0, zoom: 1 };
// node: [x, y, z, layer, type, degree, label, counts by conjuncture]
function g3Setup() {
  const N = D.graph.nodes, E = D.graph.edges;
  G3.adj = N.map(() => []);
  E.forEach((e, i) => { G3.adj[e[0]].push(i); G3.adj[e[1]].push(i); });
  G3.cl = CONJ.map((_, k) => {
    const m = N.map((n, i) => [n, i]).filter(([n]) => n[3] === k);
    if (!m.length) return null;
    const c = [0, 1, 2].map(d => m.reduce((s, [n]) => s + n[d], 0) / m.length);
    const r = Math.max(.05, ...m.map(([n]) => Math.hypot(n[0] - c[0], n[1] - c[1], n[2] - c[2])));
    const top = m.sort((a, b) => b[0][5] - a[0][5]).slice(0, 2).map(([, i]) => i);
    return { c, r, n: m.length, top };
  });
  G3.cross = E.filter(e => N[e[0]][3] !== N[e[1]][3]).length;
}
function g3Draw() {
  const cv = $("#g3"), W = 1020, Hh = 640, ctx = cv.getContext("2d");
  if (cv.width !== W * 2) { cv.width = W * 2; cv.height = Hh * 2; }
  ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.clearRect(0, 0, W, Hh);
  const N = D.graph.nodes, E = D.graph.edges, SC = 215 * G3.zoom, f = 1500, Dc = 1900, cx = W / 2, cy = Hh / 2 + 10;
  const cyw = Math.cos(G3.yaw), syw = Math.sin(G3.yaw), cp = Math.cos(G3.pitch), sp = Math.sin(G3.pitch);
  const P = (x, y, z) => { x *= SC; y *= SC; z *= SC; const x1 = x * cyw - z * syw, z1 = x * syw + z * cyw; const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp; const s = f / (Dc + z2); return [cx + x1 * s, cy - y2 * s, z2, s]; };
  const pos = N.map(n => P(n[0], n[1], n[2]));
  const hasSel = G3.sel >= 0, hasLayer = G3.layer >= 0;
  const selEdges = hasSel ? new Set(G3.adj[G3.sel]) : null;
  const near = new Set(); if (hasSel) G3.adj[G3.sel].forEach(i => { near.add(E[i][0]); near.add(E[i][1]); });
  // cluster halos, far first
  const cl = G3.cl.map((c, k) => c && { k, p: P(c.c[0], c.c[1], c.c[2]), r: c.r * SC, c }).filter(Boolean).sort((a, b) => b.p[2] - a.p[2]);
  cl.forEach(({ k, p, r }) => {
    const on = !hasLayer || G3.layer === k, rr = r * p[3] * 1.18;
    const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], rr);
    const col = css(CONJ[k][2]);
    g.addColorStop(0, col); g.addColorStop(1, "transparent");
    ctx.globalAlpha = on ? (hasLayer ? .22 : .13) : .04; ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p[0], p[1], rr, 0, 7); ctx.fill();
  });
  ctx.globalAlpha = 1;
  // edges
  E.forEach((e, i) => {
    const a = pos[e[0]], b = pos[e[1]], crossE = N[e[0]][3] !== N[e[1]][3];
    let alpha = crossE ? .07 : .12, col = css("--muted"), w = .6;
    if (hasSel) { if (selEdges.has(i)) { alpha = .9; col = css(CONJ[e[2]][2]); w = 1.7; } else alpha = .02; }
    else if (hasLayer) { if (e[2] === G3.layer) { alpha = .55; col = css(CONJ[e[2]][2]); w = 1.1; } else alpha = .02; }
    ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  });
  // nodes, far to near, with depth fog
  const order = N.map((_, i) => i).sort((a, b) => pos[b][2] - pos[a][2]);
  const zs = pos.map(p => p[2]), zmin = Math.min(...zs), zmax = Math.max(...zs);
  order.forEach(i => {
    const n = N[i], [x, y, z, s] = pos[i], depth = 1 - (z - zmin) / (zmax - zmin + 1e-6);
    let a = .35 + .65 * depth;
    if (hasSel) a = (i === G3.sel || near.has(i)) ? 1 : .08;
    else if (hasLayer) a = n[7][G3.layer] > 0 ? 1 : .07;
    const r = (1.8 + Math.sqrt(n[5]) * .75) * s * 1.35;
    ctx.globalAlpha = a; ctx.fillStyle = css(TYPE_COL[n[4]]);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    if (r > 4) { ctx.globalAlpha = a * .5; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x - r * .3, y - r * .3, r * .35, 0, 7); ctx.fill(); }
    if (i === G3.sel || i === G3.hover) { ctx.globalAlpha = 1; ctx.strokeStyle = css("--ink"); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 2, 0, 7); ctx.stroke(); }
  });
  ctx.globalAlpha = 1;
  // cluster titles
  ctx.textAlign = "center";
  const placed = [];
  [...cl].sort((a, b) => (a.p[1] - a.r * a.p[3]) - (b.p[1] - b.r * b.p[3])).forEach(o => {
    let y = o.p[1] - o.r * o.p[3] * 1.05 - 8;
    placed.forEach(q => { if (Math.abs(q.x - o.p[0]) < 150 && Math.abs(q.y - y) < 34) y = q.y + 36; });
    placed.push({ x: o.p[0], y }); o.ty = y;
  });
  cl.forEach(({ k, p, r, ty }) => {
    const on = !hasLayer || G3.layer === k; if (hasSel && !on) return;
    const y = ty;
    ctx.globalAlpha = on ? 1 : .3; ctx.font = "700 15px 'Source Sans 3', sans-serif";
    ctx.lineWidth = 4; ctx.strokeStyle = css("--paper"); ctx.strokeText(CONJ[k][1], p[0], y); ctx.fillStyle = css(CONJ[k][2]); ctx.fillText(CONJ[k][1], p[0], y);
    ctx.font = "13px 'Source Sans 3', sans-serif"; ctx.fillStyle = css("--muted"); ctx.strokeText(`${G3.cl[k].n} actors`, p[0], y + 15); ctx.fillText(`${G3.cl[k].n} actors`, p[0], y + 15);
  });
  ctx.globalAlpha = 1; ctx.textAlign = "left";
  // node labels
  let lbl = [];
  if (hasSel) lbl = [G3.sel, ...[...near].filter(i => i !== G3.sel).sort((a, b) => N[b][5] - N[a][5]).slice(0, 9)];
  else if (hasLayer) lbl = N.map((n, i) => [n[7][G3.layer], i]).sort((a, b) => b[0] - a[0]).slice(0, 7).map(x => x[1]);
  else lbl = G3.cl.filter(Boolean).map(c => c.top[0]);
  if (G3.hover >= 0 && !lbl.includes(G3.hover)) lbl.push(G3.hover);
  ctx.font = "600 13.5px 'Source Sans 3', sans-serif";
  lbl.forEach(i => { const [x, y] = pos[i]; ctx.lineWidth = 4; ctx.strokeStyle = css("--paper"); ctx.strokeText(N[i][6], x + 8, y + 4); ctx.fillStyle = i === G3.sel ? css("--red") : css("--ink"); ctx.fillText(N[i][6], x + 8, y + 4); });
  G3.pos = pos;
}
function g3Info() {
  const box = $("#g3-info"), N = D.graph.nodes, E = D.graph.edges;
  if (G3.sel < 0) {
    if (G3.layer >= 0) {
      const top = N.map((n, i) => [n[7][G3.layer], i]).sort((a, b) => b[0] - a[0]).slice(0, 6);
      box.innerHTML = `<h4>${CONJ[G3.layer][1]}</h4><div>${fmt(D.stats.by_conj[CONJ[G3.layer][0]] || 0)} claims. The actors most often involved:</div>` + top.map(([c, i]) => `<div class="cl">${N[i][6]}: ${c} claims</div>`).join("");
    } else box.innerHTML = `<h4>How to Read This Graph</h4><div>${fmt(D.stats.edges)} claims link ${fmt(D.stats.nodes)} actors. ${fmt(G3.cross)} claims cross from one conjuncture's cluster to another: these are the actors whose relations changed between conjunctures.</div><div class="cl">Click a dot to read its claims, each with its quotation and page.</div>`;
    return;
  }
  const n = N[G3.sel], ids = G3.adj[G3.sel];
  const spans = n[7].map((c, k) => c ? `${CONJ[k][1]} (${c})` : "").filter(Boolean).join(", ");
  const items = ids.slice(0, 6).map(i => {
    const e = E[i], other = N[e[0] === G3.sel ? e[1] : e[0]][6], c = D.claims[e[3]], rel = c[0].toLowerCase().replace(/_/g, " ");
    return `<div class="cl"><b>${e[0] === G3.sel ? `${n[6]} ${rel} ${other}` : `${other} ${rel} ${n[6]}`}</b><br><i>“${c[3]}”</i><br><span class="cite page" data-k="${c[1]}:${c[2]}">${srcLabel(c[1] + ":" + c[2])}</span></div>`;
  }).join("");
  box.innerHTML = `<h4>${n[6]}</h4><div>${ids.length} claims across ${n[7].filter(Boolean).length} conjunctures: ${spans}</div>${items}${ids.length > 6 ? `<div class="cl muted">and ${ids.length - 6} more claims</div>` : ""}`;
}
function g3Pick(e) {
  const cv = $("#g3"), r = cv.getBoundingClientRect(), sc = r.width / 1020;
  const mx = (e.clientX - r.left) / sc, my = (e.clientY - r.top) / sc;
  let best = -1, bd = 110;
  (G3.pos || []).forEach(([x, y], i) => { const d = (x - mx) ** 2 + (y - my) ** 2; if (d < bd) { bd = d; best = i; } });
  return [best, mx, my];
}
H["s-graph"] = {
  enter() {
    if (!G3.adj) g3Setup();
    const b = $("#g3-btns"); b.innerHTML = "";
    const mk = (k, lab, col) => {
      const x = document.createElement("button"); x.className = "btn"; x.textContent = lab;
      x.onclick = () => { G3.layer = k; G3.sel = -1; $$(".btn", b).forEach(y => { y.classList.remove("on"); y.style.background = ""; }); x.classList.add("on"); x.style.background = css(col); g3Info(); g3Draw(); };
      b.appendChild(x); return x;
    };
    const all = mk(-1, "All conjunctures", "--ink"); all.classList.add("on"); all.style.background = css("--ink");
    CONJ.forEach(([, l, c], k) => mk(k, l, c));
    $("#g3-legend").innerHTML = [0, 1, 2, 3, 4, 5].map(k => `<span><i style="background:${css(TYPE_COL[k])}"></i>${TYPE_NAME[k]}</span>`).join("");
    G3.sel = -1; G3.layer = -1; g3Info();
    const cv = $("#g3"), tip = $("#g3-tip");
    cv.onmousedown = e => { G3.drag = [e.clientX, e.clientY, G3.yaw, G3.pitch, false]; };
    window.onmouseup = e => { if (G3.drag && !G3.drag[4] && slides[cur].id === "s-graph") { const [i] = g3Pick(e); G3.sel = i; if (i >= 0) G3.layer = -1; g3Info(); g3Draw(); } G3.drag = null; };
    cv.onwheel = e => { e.preventDefault(); G3.zoom = Math.max(.6, Math.min(2.4, G3.zoom * (e.deltaY < 0 ? 1.08 : .93))); };
    cv.onmousemove = e => {
      if (G3.drag) { const dx = e.clientX - G3.drag[0], dy = e.clientY - G3.drag[1]; if (Math.abs(dx) + Math.abs(dy) > 4) G3.drag[4] = true; G3.yaw = G3.drag[2] + dx * .006; G3.pitch = Math.max(-1.2, Math.min(1.3, G3.drag[3] + dy * .005)); G3.idle = performance.now(); return; }
      const [i, mx, my] = g3Pick(e); G3.hover = i;
      if (i >= 0) { tip.textContent = `${D.graph.nodes[i][6]}: ${D.graph.nodes[i][5]} claims`; tip.style.left = mx + 14 + "px"; tip.style.top = my - 12 + "px"; tip.style.opacity = 1; } else tip.style.opacity = 0;
    };
    cv.onmouseleave = () => { G3.hover = -1; tip.style.opacity = 0; };
    cancelAnimationFrame(G3.raf);
    const loop = () => { g3Draw(); G3.raf = requestAnimationFrame(loop); };
    if (STATIC) g3Draw(); else G3.raf = requestAnimationFrame(loop);
  },
  leave() { cancelAnimationFrame(G3.raf); window.onmouseup = null; }
};

/* ---------- river of time ---------- */
function riverSplashes(rv, items) {
  $$(".splash", rv).forEach(s => s.remove());
  items.forEach(([yr, lab], i) => {
    const s = document.createElement("div"); s.className = "splash";
    s.style.left = `${14 + (yr - 1870) / (1966 - 1870) * 82}%`;
    s.innerHTML = `<div class="ring"></div><div class="lbl" style="margin-top:${4 + (i % 2) * 26}px">${lab}</div>`;
    rv.appendChild(s); later(() => s.classList.add("on"), 900 + i * 500);
  });
}

const LEVEL_CHIPS = [[".bed", ["months of the moves", "height of the pastures", "passes shut by snow"]], [".deep", ["Raja's grazing fee", "Forest Department permits", "Tibet trade", "roads", "credit"]], [".surface", ["1874 lease", "1948 merger", "sheep disease", "India–China dispute"]]];


/* ---------- altitude ---------- */
const ALT_ORDER = ["Tandi", "Kanum", "Kothi", "Chaupal", "Maingal", "Devi-Kothi", "Brahmaur", "Kalath", "Chitrari", "Chergaon", "Rajana", "Chaunri", "Kot", "Bir", "Moginand", "Shakrori"];
H["s-altitude"] = {
  steps: 3,
  enter() {
    const svg = $("#alt-svg"); clear(svg);
    const V = ALT_ORDER.map(n => D.villages.find(v => v.name === n)).filter(v => v && v.alt && v.per != null);
    const top = 36, bot = 570, ax = 140, aY = a => bot - a / 3200 * (bot - top);
    S("polygon", { points: `0,${bot} 40,${aY(900)} 90,${aY(2300)} 140,${aY(3150)} 200,${aY(2400)} 260,${aY(1400)} 300,${aY(600)} 320,${bot}`, fill: css("--paper2"), stroke: css("--line") }, svg);
    S("rect", { x: 146, y: aY(2130), width: 230, height: aY(1070) - aY(2130), fill: css("--ochre"), opacity: .22 }, svg);
    S("rect", { x: 146, y: aY(3200), width: 230, height: aY(2130) - aY(3200), fill: css("--red"), opacity: .07 }, svg);
    T(svg, 160, aY(1350), "Barnes (1881): Gaddi", { "font-size": 15, "font-weight": 700, fill: "#7a5512" });
    T(svg, 160, aY(1350) + 19, "villages and fields", { "font-size": 15, fill: "#7a5512" });
    T(svg, 160, aY(3050), "little or no cultivation", { "font-size": 15, "font-weight": 700, fill: css("--red") });
    S("line", { x1: ax, x2: ax, y1: top, y2: bot, stroke: css("--muted"), "stroke-width": 2 }, svg);
    for (let a = 0; a <= 3000; a += 500) { S("line", { x1: ax - 6, x2: ax + 6, y1: aY(a), y2: aY(a), stroke: css("--muted") }, svg); T(svg, ax - 12, aY(a) + 5, `${fmt(a)} m`, { "text-anchor": "end", "font-size": 14, fill: css("--muted") }); }
    T(svg, 20, 18, "Altitude", { "font-size": 15, "font-weight": 700, fill: css("--muted") });
    const rowY = i => top + 10 + i * ((bot - top - 6) / V.length), bx = 790, bw = 540, maxv = 50;
    const ah = S("g", { opacity: 0 }, svg);
    [0, 10, 20, 30, 40, 50].forEach(n => { const x = bx + n / maxv * bw; S("line", { x1: x, x2: x, y1: top, y2: bot, stroke: css("--line") }, ah); T(ah, x, bot + 22, n, { "text-anchor": "middle", "font-size": 14, fill: css("--muted") }); });
    T(ah, bx + bw / 2, bot + 44, "Sheep and goats per household", { "text-anchor": "middle", "font-size": 16, "font-weight": 700, fill: css("--muted") });
    this.ah = ah;
    const C = RIVER_COL();
    this.rows = V.map((v, i) => {
      const y = rowY(i), g = S("g", {}, svg);
      S("path", { d: `M${ax},${aY(v.alt)} C${ax + 180},${aY(v.alt)} 470,${y} 580,${y}`, fill: "none", stroke: css("--faint"), "stroke-width": 1 }, g);
      S("circle", { cx: ax, cy: aY(v.alt), r: 5, fill: C[v.river] || css("--muted") }, g);
      T(g, 590, y + 5, v.name, { "font-size": 17, "font-weight": 700 });
      T(g, 775, y + 5, `${fmt(v.alt)} m`, { "text-anchor": "end", "font-size": 14, fill: css("--muted") });
      const bar = S("rect", { x: bx, y: y - 10, width: 0, height: 20, rx: 3, fill: C[v.river] || css("--muted") }, g);
      bar.style.transition = "width .9s cubic-bezier(.2,.8,.2,1)";
      const num = T(g, bx + 8, y + 5, "", { "font-size": 15, "font-weight": 700 });
      return { v, g, bar, num, y, w: v.per / maxv * bw };
    });
    const idx = this.rows.findIndex(r => r.v.alt < 2000), ly = (this.rows[idx - 1].y + this.rows[idx].y) / 2;
    this.lg = S("g", { opacity: 0 }, svg);
    S("line", { x1: ax, x2: 580, y1: aY(2000), y2: ly, stroke: css("--red"), "stroke-dasharray": "6 5", "stroke-width": 2 }, this.lg);
    S("line", { x1: 580, x2: bx + bw + 4, y1: ly, y2: ly, stroke: css("--red"), "stroke-dasharray": "6 5", "stroke-width": 2 }, this.lg);
    T(this.lg, bx + bw + 12, ly + 6, "2,000 m", { "font-size": 17, "font-weight": 800, fill: css("--red") });
    this.cg = S("g", { opacity: 0 }, svg);
    const ch = this.rows.find(r => r.v.name === "Chaupal");
    S("rect", { x: 578, y: ch.y - 16, width: bw + 230, height: 32, rx: 6, fill: "none", stroke: css("--red"), "stroke-width": 2.5 }, this.cg);
    T(this.cg, bx + 60, ch.y + 5, "Chaupal is as high, but keeps few animals", { "font-size": 15, "font-weight": 800, fill: css("--red") });
    // legend for colours
    const lgd = S("g", {}, svg); let lx = 590;
    T(lgd, 590, 12, "River valley:", { "font-size": 14, "font-weight": 700, fill: css("--muted") }); lx = 690;
    [["Ravi", "Ravi"], ["Sutlej", "Sutlej"], ["Chenab", "Chenab"], ["Beas", "Beas"], ["Yamuna", "Yamuna"], ["", "Other"]].forEach(([k, l]) => { S("rect", { x: lx, y: 1, width: 14, height: 14, rx: 2, fill: C[k] }, lgd); T(lgd, lx + 20, 13, l, { "font-size": 14, fill: css("--muted") }); lx += 92; });
  },
  step(el, i) {
    if (!this.rows) return;
    this.ah.setAttribute("opacity", i >= 1 ? 1 : 0);
    this.rows.forEach(r => { r.bar.setAttribute("width", i >= 1 ? r.w : 0); r.num.setAttribute("x", 790 + (i >= 1 ? r.w : 0) + 8); r.num.textContent = i >= 1 ? r.v.per.toFixed(1) : ""; r.g.style.opacity = i >= 2 ? (r.v.alt >= 2000 ? 1 : .45) : ""; });
    this.lg.setAttribute("opacity", i >= 2 ? 1 : 0); this.cg.setAttribute("opacity", i >= 3 ? 1 : 0);
  }
};

/* ---------- rain lanes ---------- */


/* ---------- herding-year clock ---------- */
const CAL = { rose: ["L", "L", "L", "M", "M", "S", "S", "S", "S", "M", "M", "L"], brahmaur: ["L", "L", "L", "M", "S", "S", "S", "S", "S", "M", "M", "L"], kanum: ["L", "L", "L", "L", "M", "M", "S", "S", "S", "M", "L", "L"] };
function arc(r1, r2, a0, a1) {
  const p = (r, a) => [r * Math.sin(a), -r * Math.cos(a)], big = a1 - a0 > Math.PI ? 1 : 0;
  const [x1, y1] = p(r2, a0), [x2, y2] = p(r2, a1), [x3, y3] = p(r1, a1), [x4, y4] = p(r1, a0);
  return `M${x1},${y1} A${r2},${r2} 0 ${big} 1 ${x2},${y2} L${x3},${y3} A${r1},${r1} 0 ${big} 0 ${x4},${y4} Z`;
}
H["s-clock"] = {
  steps: 5,
  enter() {
    const svg = $("#clock-svg"); clear(svg);
    const A = m => m / 12 * Math.PI * 2, col = { L: css("--ochre"), M: css("--red"), S: css("--green") };
    ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].forEach((m, i) => { const a = A(i + .5); T(svg, 345 * Math.sin(a), -345 * Math.cos(a) + 6, m, { "text-anchor": "middle", "font-size": 17, "font-weight": 700, fill: css("--muted") }); S("line", { x1: 0, y1: 0, x2: 322 * Math.sin(A(i)), y2: -322 * Math.cos(A(i)), stroke: css("--line") }, svg); });
    this.g = {};
    const snow = S("g", { opacity: 0 }, svg);
    S("path", { d: arc(300, 318, A(10.5), A(17)), fill: css("--sky") }, snow);
    S("path", { d: arc(282, 296, A(9.9), A(16)), fill: css("--blue"), opacity: .55 }, snow);
    this.g[1] = [snow];
    const g81 = S("g", { opacity: 0 }, svg);
    S("path", { d: arc(258, 274, A(9.5), A(15.5)), fill: "none", stroke: css("--ochre"), "stroke-width": 2.5, "stroke-dasharray": "6 5" }, g81);
    this.g[2] = [g81];
    const ring = (key, r1, r2, st) => { const g = S("g", { opacity: 0 }, svg); CAL[key].forEach((c, i) => S("path", { d: arc(r1, r2, A(i) + .01, A(i + 1) - .01), fill: col[c] }, g)); this.g[st] = (this.g[st] || []).concat(g); };
    ring("rose", 212, 248, 3); ring("brahmaur", 168, 204, 4); ring("kanum", 124, 160, 4);
    [["L", "In the low hills"], ["M", "On the move"], ["S", "Summer pastures and village"]].forEach(([k, l], i) => { S("rect", { x: -90, y: -40 + i * 28, width: 16, height: 16, rx: 3, fill: col[k] }, svg); T(svg, -66, -27 + i * 28, l, { "font-size": 14.5, "font-weight": 600 }); });
  },
  step(el, i) { if (!this.g) return; [1, 2, 3, 4].forEach(k => (this.g[k] || []).forEach(g => { g.style.transition = "opacity .6s"; g.setAttribute("opacity", i >= k ? 1 : 0); })); }
};

/* ---------- ownership ---------- */
H["s-owners"] = {
  enter() {
    const svg = $("#share-svg"); clear(svg);
    [["Brahmaur", 97.9, "Rajput"], ["Kothi", 94.5, "Rajput"], ["Kanum", 95.5, "Kanet (Rajput)"], ["Kupha", 93.0, "Rajput"], ["Tandi", 92.2, "Bodh"], ["Maingal", 54.6, "Brahmin"], ["Rajana", 40.1, "Koli"], ["Pangna", 4.8, "Koli"], ["Chaunri", 8.9, "Koli"]].forEach(([v, p, g], i) => {
      const y = 6 + i * 31;
      T(svg, 100, y + 17, v, { "text-anchor": "end", "font-size": 15.5, "font-weight": 600 });
      const r = S("rect", { x: 110, y, width: 0, height: 22, rx: 3, fill: g === "Koli" ? css("--faint") : css("--blue") }, svg);
      T(svg, 110 + p * 4 + 8, y + 16, `${p}% (${g})`, { "font-size": 13.5, fill: css("--muted") });
      later(() => tween(700, t => r.setAttribute("width", p * 4 * t)), 300 + i * 60);
    });
  }
};

/* ---------- fees ---------- */
H["s-rights"] = {
  steps: 2,
  enter() {
    const svg = $("#fee-svg"); clear(svg);
    const F = D.fees, x0 = 70, w = 620, base = 420, maxv = 80000, bw = w / F.length * .62, Y = v => base - v / maxv * 370;
    [0, 20000, 40000, 60000, 80000].forEach(v => { S("line", { x1: x0, x2: x0 + w, y1: Y(v), y2: Y(v), stroke: css("--line") }, svg); T(svg, x0 - 10, Y(v) + 5, fmt(v), { "text-anchor": "end", "font-size": 14, fill: css("--muted") }); });
    
    this.bars = F.map((f, i) => {
      const cx = x0 + (i + .5) * w / F.length, g = S("g", {}, svg);
      const s = S("rect", { x: cx - bw / 2, y: base, width: bw, height: 0, fill: css("--blue"), rx: 2 }, g);
      const gt = S("rect", { x: cx - bw / 2, y: base, width: bw, height: 0, fill: css("--ochre"), rx: 2 }, g);
      const lab = T(g, cx, Y(f.total) - 8, fmt(f.total), { "text-anchor": "middle", "font-size": 13.5, "font-weight": 700, opacity: 0 });
      T(svg, cx, base + 20, f.year.replace("-", "–").replace("19", ""), { "text-anchor": "middle", "font-size": 13, fill: css("--muted") });
      later(() => tween(500, t => { const hs = (base - Y(f.sheep)) * t, hg = (base - Y(f.goats)) * t; s.setAttribute("y", base - hs); s.setAttribute("height", hs); gt.setAttribute("y", base - hs - hg); gt.setAttribute("height", hg); lab.setAttribute("opacity", t); }), 150 + i * 150);
      return { cx, f };
    });
    S("rect", { x: x0, y: 450, width: 14, height: 14, fill: css("--blue") }, svg); T(svg, x0 + 20, 462, "Sheep", { "font-size": 14 });
    S("rect", { x: x0 + 90, y: 450, width: 14, height: 14, fill: css("--ochre") }, svg); T(svg, x0 + 110, 462, "Goats", { "font-size": 14 });
    const dis = this.bars.find(b => b.f.remark);
    this.dg = S("g", { opacity: 0 }, svg);
    S("line", { x1: dis.cx, x2: dis.cx, y1: 138, y2: Y(dis.f.total) - 24, stroke: css("--red"), "stroke-width": 2, "stroke-dasharray": "4 4" }, this.dg);
    T(this.dg, 690, 112, "“the year after the sheep", { "text-anchor": "end", "font-size": 14, "font-weight": 700, fill: css("--red") });
    T(this.dg, 690, 130, "were struck by disease”", { "text-anchor": "end", "font-size": 14, "font-weight": 700, fill: css("--red") });
    const a = this.bars.find(b => b.f.year === "1956-57"), b2 = this.bars.find(b => b.f.year === "1959-60");
    this.bg = S("g", { opacity: 0 }, svg);
    const by = Y(a.f.total) - 30;
    S("path", { d: `M${a.cx},${by + 8} L${a.cx},${by} L${b2.cx},${by} L${b2.cx},${Y(b2.f.total) - 22}`, fill: "none", stroke: css("--red"), "stroke-width": 2.5 }, this.bg);
    T(this.bg, (a.cx + b2.cx) / 2, by - 8, "−22.1%", { "text-anchor": "middle", "font-size": 20, "font-weight": 800, fill: css("--red") });
  },
  step(el, i) { if (!this.dg) return; this.dg.setAttribute("opacity", i >= 1 ? 1 : 0); this.bg.setAttribute("opacity", i >= 2 ? 1 : 0); }
};

/* ---------- trade rates ---------- */


/* ---------- events ---------- */
const EVENTS = [
  [1874, "1874", "Lease of Pangi's Pastures", "An attempt to lease the grazing grounds “provoked much opposition” and was abandoned", "Kupha:113"],
  [1881, "1881", "Two Sovereigns", "Gaddis fined in Kangra also paid “a similar penalty into the Chamba treasury”", "1881:275"],
  [1948, "1948", "Merger into Himachal Pradesh", "The grazing tax was “taken over by the Government of India State Forest Department”", "Newell:19"],
  [1953, "1953", "Settlement of Brahmaur Tahsil", "The Indian Union brought in “the idea of private property in land”", "Newell:19"],
  [1958, "Late 1950s", "Sheep Disease", "Newell marks 1959–60 as “the year after the sheep were struck by disease”", "Newell:38"],
  [1962, "Undated", "India–China Dispute", "Shipki La had been “open to all traders without passport”; the trade with Tibet ended", "Kanum:51"],
];
H["s-events"] = {
  steps: 6,
  enter() {
    const svg = $("#events-svg"); clear(svg);
    const x = y => 60 + (y - 1868) / (1968 - 1868) * 1320, ay = 320;
    S("line", { x1: 40, x2: 1400, y1: ay, y2: ay, stroke: css("--muted"), "stroke-width": 3 }, svg);
    for (let y = 1870; y <= 1960; y += 10) { S("line", { x1: x(y), x2: x(y), y1: ay - 6, y2: ay + 6, stroke: css("--muted") }, svg); T(svg, x(y), ay + 30, y, { "text-anchor": "middle", "font-size": 15, fill: css("--muted") }); }
    const SLOT = [20, 260, 570, 810, 1120, 1120];
    this.ev = EVENTS.map(([yr, ylab, title, q, k], i) => {
      const up = i % 2 === 0, g = S("g", { opacity: 0 }, svg), cx = x(yr), fx = SLOT[i], fw = 300, ey = up ? ay - 60 : ay + 60;
      S("circle", { cx, cy: ay, r: 9, fill: css("--red") }, g);
      S("path", { d: `M${cx},${ay} L${cx},${ey} L${fx + fw / 2},${ey}`, stroke: css("--red"), "stroke-width": 2, fill: "none" }, g);
      const fo = S("foreignObject", { x: fx, y: up ? ey - 190 : ey, width: fw, height: 190 }, g);
      fo.innerHTML = `<div xmlns="http://www.w3.org/1999/xhtml" class="box" style="padding:12px 16px;position:absolute;${up ? "bottom:0" : "top:0"};left:0;right:0">
        <div style="font:600 24px/1 'Source Serif 4',serif;color:var(--red)">${ylab}</div>
        <div style="font:600 18px/1.25 'Source Serif 4',serif;margin:6px 0 6px">${title}</div>
        <div style="font-size:15px;line-height:1.38">${q}</div>
        <div style="margin-top:6px;font-size:13px"><span class="cite page" data-k="${k}">${srcLabel(k)}</span></div></div>`;
      return g;
    });
  },
  step(el, i) { if (!this.ev) return; this.ev.forEach((g, k) => { g.style.transition = "opacity .5s"; g.setAttribute("opacity", k < i ? 1 : 0); }); }
};

/* ---------- raja ---------- */


/* ---------- permit ---------- */
let permitTimer = null;


/* ---------- wages ---------- */


/* ---------- surplus ---------- */
const SURPLUS_ORDER = [["princely_pastures", "Raja's Pastures", "to 1948"], ["forest_department", "Forest Department", "from 1948"], ["trade_and_credit", "Trade and Credit", "throughout, most in 1961"]];
H["s-surplus"] = {
  enter() {
    const g = $("#surplus-grid");
    g.innerHTML = SURPLUS_ORDER.map(([k, t, when]) => {
      const d = D.surplus[k]; if (!d) return "";
      const max = Math.max(...d.receivers.map(r => r.n));
      return `<div class="sm"><h4>${t}</h4><div class="sub">${when}; payment claims by recipient</div>` +
        d.receivers.slice(0, 4).map(r => `<div class="bar"><div class="l"><span>${r.label}</span><b>${r.n}</b></div><div class="b" style="width:${r.n / max * 100}%"></div></div>`).join("") + `</div>`;
    }).join("");
  }
};

/* ---------- silent ---------- */


/* ---------- limits ---------- */
H["s-limits"] = {
  enter() {
    const svg = $("#bias-svg"); clear(svg);
    const Y = D.stats.by_year, years = Object.keys(Y).sort(), max = Math.max(...Object.values(Y));
    years.forEach((y, i) => {
      const yy = 10 + i * 52;
      T(svg, 60, yy + 25, y, { "text-anchor": "end", "font-size": 18, "font-weight": 700 });
      const r = S("rect", { x: 72, y: yy + 6, width: 0, height: 28, rx: 3, fill: y === "1961" ? css("--red") : css("--blue") }, svg);
      const t = T(svg, 80, yy + 26, fmt(Y[y]), { "font-size": 16, "font-weight": 800 });
      const w = Math.max(3, Y[y] / max * 360);
      later(() => tween(900, k => { r.setAttribute("width", w * k); t.setAttribute("x", 80 + w * k); }), 200 + i * 120);
    });
  }
};

/* ---------------- boot ---------------- */
const saved = localStorage.getItem("deck-theme"); if (saved && THEMES.includes(saved)) document.documentElement.dataset.theme = saved;
fit(); addEventListener("resize", fit);
const m = location.hash.match(/^#(\d+)(?:\.(\d+))?/);
const start = m ? Math.min(slides.length - 1, +m[1] - 1) : 0;
cur = start; slides[cur].classList.add("instant", "active"); setTimeout(() => slides[start].classList.remove("instant"), 50);
const go0 = () => { const h0 = H[slides[cur].id]; if (h0 && h0.enter) h0.enter(slides[cur]); step = m && m[2] ? Math.min(+m[2], stepsOf(slides[cur])) : 0; applyStep(slides[cur], step); chrome(); };
(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(go0);
window.deck = { go, next, prev };
})();
