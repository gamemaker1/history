// Knowledge graph in 3D. A node is an actor, a place or a resource, and a line is one sourced claim.
// A node has the colour of the conjuncture with most of its claims, as in the diagram of the levels.
// A halo is a conjuncture. A selected node shows its relations as labels on its lines.

const CONJUNCTURES = CONJ_INFO.map(([key, name]) => [key, name]);
const INTRO_MS = 2600;
const NODE_TYPES = [ // index matches TYPES in build_deck.py
  ["Group", "Groups"], ["Role", "Roles"], ["Place", "Places"], ["Authority", "Authorities"],
  ["Event", "Events"], ["Resource", "Resources"], ["Person", "People"], ["River", "Rivers"],
];
const GRAPH_W = 1090, GRAPH_H = 640;
const MAX_RELATION_LABELS = 10;
const relationText = r => r.toLowerCase().replace(/_/g, " ");

// A node is [x, y, z, conjuncture, type, degree, label, claims per conjuncture]. An edge is [from, to, conjuncture, claim].
const graph = { yaw: .2, pitch: .8, zoom: 1, selected: -1, layer: -1, hover: -1, frame: 0, drag: null };

function graphSetup() {
  const N = D.graph.nodes, E = D.graph.edges;
  graph.adjacent = N.map(() => []);
  E.forEach((e, i) => { graph.adjacent[e[0]].push(i); graph.adjacent[e[1]].push(i); });
  // A conjuncture with fewer than five nodes gets no halo and no button.
  graph.clusters = CONJUNCTURES.map((_, k) => {
    const members = N.map((n, i) => [n, i]).filter(([n]) => n[3] === k);
    if (members.length < 5) return null;
    const centre = [0, 1, 2].map(d => members.reduce((s, [n]) => s + n[d], 0) / members.length);
    const radius = Math.max(.05, ...members.map(([n]) => Math.hypot(n[0] - centre[0], n[1] - centre[1], n[2] - centre[2])));
    const largest = members.sort((a, b) => b[0][5] - a[0][5])[0][1];
    return { centre, radius, largest };
  });
}

// Rotation by yaw and pitch, then a perspective projection onto the canvas.
function graphProjector() {
  const scale = 255 * graph.zoom, focal = 1500, distance = 1900, cx = GRAPH_W / 2, cy = GRAPH_H / 2 + 10;
  const cosYaw = Math.cos(graph.yaw), sinYaw = Math.sin(graph.yaw), cosPitch = Math.cos(graph.pitch), sinPitch = Math.sin(graph.pitch);
  return (x, y, z) => {
    x *= scale; y *= scale; z *= scale;
    const x1 = x * cosYaw - z * sinYaw, z1 = x * sinYaw + z * cosYaw;
    const y2 = y * cosPitch - z1 * sinPitch, z2 = y * sinPitch + z1 * cosPitch, s = focal / (distance + z2);
    return [cx + x1 * s, cy - y2 * s, z2, s, scale];
  };
}

function haloText(ctx, text, x, y, colour, font) {
  ctx.font = font; ctx.lineWidth = 5; ctx.lineJoin = "round"; ctx.strokeStyle = css("--bg");
  ctx.strokeText(text, x, y); ctx.fillStyle = colour; ctx.fillText(text, x, y);
}

function graphDraw() {
  const canvas = $("#g3"), ctx = canvas.getContext("2d");
  if (canvas.width !== GRAPH_W * 2) { canvas.width = GRAPH_W * 2; canvas.height = GRAPH_H * 2; }
  ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.clearRect(0, 0, GRAPH_W, GRAPH_H);
  const N = D.graph.nodes, E = D.graph.edges, P = graphProjector();
  // In the introduction, each node flies from its start point (a page that we read) to its place in the graph.
  const t = graph.intro ? Math.min(1, (performance.now() - graph.intro.t0) / INTRO_MS) : 1, intro = STATIC ? 1 : Math.max(0, (t - .6) / .4);
  const pos = N.map((n, i) => {
    const p = P(n[0], n[1], n[2]);
    if (t >= 1 || !graph.intro) return p;
    // each node starts a little later than the one before it, up to 30% of the introduction
    const delay = (i % 97) / 97 * .3, qi = ease(Math.min(1, Math.max(0, (t - delay) / (1 - .3)))), [sx, sy] = graph.intro.from[i];
    return [sx + (p[0] - sx) * qi, sy + (p[1] - sy) * qi, p[2], p[3], p[4]];
  });
  if (t >= 1) graph.intro = null;
  const sel = graph.selected, layer = graph.layer, hasSel = sel >= 0, hasLayer = layer >= 0;
  const selEdges = new Set(hasSel ? graph.adjacent[sel] : []);
  const neighbours = new Set([...selEdges].flatMap(i => [E[i][0], E[i][1]]));
  const strong = css("--strong"), muted = css("--muted");

  // conjuncture halos, far to near
  const halos = graph.clusters.map((c, k) => c && { k, p: P(...c.centre), r: c.radius }).filter(Boolean).sort((a, b) => b.p[2] - a.p[2]);
  for (const { k, p, r } of halos) {
    ctx.fillStyle = conjColour(k);
    ctx.globalAlpha = (hasSel ? .04 : !hasLayer ? .1 : layer === k ? .18 : .03) * intro;
    ctx.beginPath(); ctx.arc(p[0], p[1], r * p[4] * p[3] * 1.12, 0, 7); ctx.fill();
  }

  // claims: faint by default, dark for the selection
  E.forEach((e, i) => {
    let alpha = .07, width = .6, colour = muted;
    if (hasSel) [alpha, width, colour] = selEdges.has(i) ? [.85, 1.6, conjColour(e[2])] : [.015, .6, muted];
    else if (hasLayer) [alpha, width, colour] = e[2] === layer ? [.45, 1, conjColour(e[2])] : [.015, .6, muted];
    alpha *= intro;
    const a = pos[e[0]], b = pos[e[1]];
    ctx.globalAlpha = alpha; ctx.strokeStyle = colour; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  });

  // nodes, far to near, fainter with depth
  const zs = pos.map(p => p[2]), zmin = Math.min(...zs), zmax = Math.max(...zs);
  for (const i of N.map((_, i) => i).sort((a, b) => pos[b][2] - pos[a][2])) {
    const n = N[i], [x, y, z, s] = pos[i], r = (1.8 + Math.sqrt(n[5]) * .75) * s * 1.35;
    let alpha = .4 + .6 * (1 - (z - zmin) / (zmax - zmin + 1e-6));
    if (hasSel) alpha = i === sel || neighbours.has(i) ? 1 : .06;
    else if (hasLayer) alpha = n[7][layer] > 0 ? 1 : .06;
    ctx.globalAlpha = alpha; ctx.fillStyle = conjColour(n[3]);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    if (i === sel || i === graph.hover) { ctx.globalAlpha = 1; ctx.strokeStyle = strong; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 2.5, 0, 7); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;

  // relation labels on the lines of the selected node, one for each of the largest neighbours
  ctx.textAlign = "center";
  const labelled = [], taken = [];
  // true if a label at (x, y) is clear of the labels already drawn
  const clearAt = (x, y, w) => taken.every(q => Math.abs(q.x - x) > (q.w + w) / 2 || Math.abs(q.y - y) > 18);
  if (hasSel) {
    const other = i => (E[i][0] === sel ? E[i][1] : E[i][0]);
    for (const i of [...selEdges].sort((a, b) => N[other(b)][5] - N[other(a)][5])) {
      if (labelled.length >= MAX_RELATION_LABELS) break;
      const o = other(i);
      if (labelled.includes(o)) continue;
      // the label is 60% of the way to the neighbour, so that the labels do not pile up at the selected node
      const a = pos[sel], b = pos[o], t = .6, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t + 4;
      const rel = relationText(D.claims[E[i][3]][0]), nameX = b[0] + 9 + N[o][6].length * 3.6;
      ctx.font = "italic 15px Alegreya, serif";
      const w = ctx.measureText(rel).width, nameW = N[o][6].length * 7.5;
      if (!clearAt(x, y, w) || !clearAt(nameX, b[1] + 5, nameW)) continue;
      taken.push({ x, y, w }, { x: nameX, y: b[1] + 5, w: nameW });
      labelled.push(o);
      haloText(ctx, rel, x, y, muted, "italic 15px Alegreya, serif");
    }
  }

  // conjuncture titles above their halos, pushed down where two titles collide
  if (!hasSel) {
    const placed = [];
    for (const h of [...halos].sort((a, b) => (a.p[1] - a.r * a.p[4] * a.p[3]) - (b.p[1] - b.r * b.p[4] * b.p[3]))) {
      let y = h.p[1] - h.r * h.p[4] * h.p[3] * 1.12 - 10;
      for (const q of placed) if (Math.abs(q.x - h.p[0]) < 170 && Math.abs(q.y - y) < 26) y = q.y + 28;
      placed.push({ x: h.p[0], y });
      ctx.globalAlpha = !hasLayer || layer === h.k ? 1 : .35;
      haloText(ctx, CONJUNCTURES[h.k][1].toLowerCase(), h.p[0], y, strong, "500 19px 'Alegreya Sans SC', sans-serif");
    }
    ctx.globalAlpha = 1;
  }

  // node labels
  ctx.textAlign = "left";
  let names;
  if (hasSel) names = [sel, ...labelled];
  else if (hasLayer) names = N.map((n, i) => [n[7][layer], i]).sort((a, b) => b[0] - a[0]).slice(0, 6).map(x => x[1]);
  else names = graph.clusters.filter(Boolean).map(c => c.largest);
  if (graph.hover >= 0 && !names.includes(graph.hover)) names.push(graph.hover);
  for (const i of names) {
    const [x, y] = pos[i], main = i === sel;
    haloText(ctx, N[i][6], x + 9, y + 5, strong, `${main ? 700 : 500} ${main ? 18 : 16}px 'Alegreya Sans', sans-serif`);
  }
  graph.pos = pos;
}

// The panel beside the canvas: the claims of the selected node, or the largest actors of a conjuncture.
function graphInfo() {
  const box = $("#g3-info"), N = D.graph.nodes, E = D.graph.edges, sel = graph.selected;
  if (sel < 0 && graph.layer < 0) { box.innerHTML = `<div class="muted">${fmt(D.stats.edges)} claims, ${fmt(D.stats.nodes)} nodes</div>`; return; }
  if (sel < 0) {
    const [key, name] = CONJUNCTURES[graph.layer];
    const top = N.map((n, i) => [n[7][graph.layer], i]).sort((a, b) => b[0] - a[0]).slice(0, 5);
    box.innerHTML = `<h4>${name}</h4><div class="muted">${fmt(D.stats.by_conj[key] || 0)} claims</div>`
      + top.map(([c, i]) => `<div class="cl">${N[i][6]}<span class="muted">, ${c} claims</span></div>`).join("");
    return;
  }
  const n = N[sel], ids = graph.adjacent[sel];
  const claims = ids.slice(0, 5).map(i => {
    const e = E[i], other = N[e[0] === sel ? e[1] : e[0]][6], [rel, src, page, quote] = D.claims[e[3]];
    const sentence = e[0] === sel ? `${n[6]} <i>${relationText(rel)}</i> ${other}` : `${other} <i>${relationText(rel)}</i> ${n[6]}`;
    return `<div class="cl">${sentence}<div class="qt">“${quote}”</div><span class="cite page" data-k="${src}:${page}">${sourceLabel(`${src}:${page}`)}</span></div>`;
  }).join("");
  const more = ids.length > 5 ? `<div class="cl muted">${ids.length - 5} more claims</div>` : "";
  box.innerHTML = `<h4>${n[6]}</h4><div class="muted">${NODE_TYPES[n[4]][0]}, ${ids.length} claims</div>${claims}${more}`;
}

// The nearest node within about 10 pixels of the pointer, or -1.
function graphPick(e) {
  const r = $("#g3").getBoundingClientRect(), s = r.width / GRAPH_W;
  const mx = (e.clientX - r.left) / s, my = (e.clientY - r.top) / s;
  let best = -1, bestD = 110;
  (graph.pos || []).forEach(([x, y], i) => { const d = (x - mx) ** 2 + (y - my) ** 2; if (d < bestD) { bestD = d; best = i; } });
  return [best, mx, my];
}

function graphButtons() {
  const box = $("#g3-btns"); box.innerHTML = "";
  const add = (k, label) => {
    const b = document.createElement("button");
    b.className = "btn";
    b.innerHTML = k < 0 ? label : `<i style="background:${conjColour(k)}"></i>${label}`;
    b.onclick = () => { graph.layer = k; graph.selected = -1; $$(".btn", box).forEach(x => x.classList.toggle("on", x === b)); graphInfo(); graphDraw(); };
    box.appendChild(b);
    return b;
  };
  add(-1, "All").classList.add("on");
  CONJUNCTURES.forEach(([, label], k) => { if (graph.clusters[k]) add(k, label); });
}

function graphPointer() {
  const canvas = $("#g3"), tip = $("#g3-tip");
  canvas.onmousedown = e => { graph.drag = { x: e.clientX, y: e.clientY, yaw: graph.yaw, pitch: graph.pitch, moved: false }; };
  window.onmouseup = e => {
    if (graph.drag && !graph.drag.moved) { graph.selected = graphPick(e)[0]; if (graph.selected >= 0) graph.layer = -1; graphInfo(); graphDraw(); }
    graph.drag = null;
  };
  canvas.onwheel = e => { e.preventDefault(); graph.zoom = Math.max(.6, Math.min(2.6, graph.zoom * (e.deltaY < 0 ? 1.08 : .93))); };
  canvas.onmousemove = e => {
    const d = graph.drag;
    if (d) {
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
      graph.yaw = d.yaw + dx * .006;
      graph.pitch = Math.max(-1.2, Math.min(1.3, d.pitch + dy * .005));
      return;
    }
    const [i, mx, my] = graphPick(e);
    graph.hover = i;
    tip.style.opacity = i >= 0 ? 1 : 0;
    if (i < 0) return;
    const n = D.graph.nodes[i];
    tip.textContent = `${n[6]}, ${NODE_TYPES[n[4]][0].toLowerCase()}, ${n[5]} claims`;
    tip.style.left = `${mx + 14}px`; tip.style.top = `${my - 12}px`;
  };
  canvas.onmouseleave = () => { graph.hover = -1; tip.style.opacity = 0; };
}

// The graph is the last step of the method slide. The method visual starts and stops it.
// "from" gives a start point on the canvas for each node, for the introduction. Without it, the graph has no introduction.
function graphStart(from) {
  if (!graph.adjacent) graphSetup();
  graph.selected = -1; graph.layer = -1;
  graph.intro = from && !STATIC ? { t0: performance.now(), from } : null;
  graphButtons(); graphPointer(); graphInfo();
  cancelAnimationFrame(graph.frame);
  const loop = () => { graphDraw(); graph.frame = requestAnimationFrame(loop); };
  if (STATIC) graphDraw(); else loop();
}
function graphStop() { cancelAnimationFrame(graph.frame); window.onmouseup = null; }
