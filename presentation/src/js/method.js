/* From pages to a knowledge graph, as an animation in six steps. Each row is one real volume of the
   corpus, and each tile is one page. The presenter moves through the steps with the arrow keys.
   The steps are:
   0. the page scores
   1. the selection of the pages that we read
   2. a claim from a page
   3. the two checks
   4. the interactive graph. Its nodes fly from the pages that we read to their places in the graph. */
const METHOD_W = 1020, METHOD_H = 630;
const GROUP_NAMES = ["Study villages", "Other 1961 village surveys", "1961 reports", "Colonial volumes"];
const STUDY_NAMES = ["Brahmaur", "Chitrari", "Devi-Kothi", "Maingal", "Kanum", "Kothi", "Nachar", "Shakrori", "Kupha", "Tandi", "Bir"];
// The example claim is on Brahmaur, PDF p. 55.
const EXAMPLE = { volume: "Brahmaur", page: 55 };
const method = { step: 0, t0: 0, frame: 0 };

// Rows of tiles: the position of every page of every volume, and the place of each group heading.
function methodLayout() {
  const L = 150, R = 60, width = METHOD_W - L - R, pitch = 5, perLine = Math.floor(width / pitch);
  const rows = [], heads = [];
  let y = 4, group = -1;
  for (const v of D.volumes) {
    if (v.group !== group) { group = v.group; heads.push([GROUP_NAMES[group], y + 12]); y += 20; }
    const lines = Math.ceil(v.pages.length / perLine), h = Math.max(15, lines * pitch + 2);
    rows.push({ ...v, y, h, tiles: [...v.pages].map((c, i) => ({ x: L + (i % perLine) * pitch, y: y + 1 + Math.floor(i / perLine) * pitch, c })) });
    y += h + 2;
  }
  return { rows, heads, L, pitch };
}

// The colour and the opacity of a page tile at a step. The letters A to J mark a page that we read.
function tileStyle(c, s) {
  const read = c >= "A", score = read ? c.charCodeAt(0) - 65 : +c;
  if (s < 0) return [css("--paper2"), 1];
  if (s === 0) return [css("--focus"), .08 + score * .09];
  if (s === 1) return read ? [css("--focus"), 1] : [css("--faint"), .3];
  return read ? [css("--focus"), .3] : [css("--faint"), .12];
}

function drawPages(ctx, s, p) {
  const lay = method.layout, strong = css("--strong"), muted = css("--muted");
  const count = D.volumes.reduce((n, v) => n + v.pages.length, 0);
  let k = 0;
  ctx.textBaseline = "middle";
  for (const [name, y] of lay.heads) { ctx.font = "500 15px 'Alegreya Sans SC'"; ctx.fillStyle = muted; ctx.fillText(name.toLowerCase(), 0, y); }
  for (const row of lay.rows) {
    const study = row.group === 0, example = s === 2 && row.key === EXAMPLE.volume, dim = s >= 2 && !example;
    ctx.globalAlpha = dim ? .45 : 1;
    ctx.font = `${study ? 600 : 400} 14px 'Alegreya Sans'`; ctx.fillStyle = study ? strong : muted; ctx.textAlign = "left";
    ctx.fillText(row.name, 12, row.y + row.h / 2);
    for (const t of row.tiles) {
      // in steps 0 and 1, the new style sweeps over the pages in order
      const arrived = s > 1 || k++ / count < p * 1.15;
      const [col, a] = tileStyle(t.c, arrived ? s : s - 1);
      ctx.globalAlpha = a * (dim ? .5 : 1);
      ctx.fillStyle = col; ctx.fillRect(t.x, t.y, lay.pitch - 1, lay.pitch - 1);
    }
    if (s === 1) {
      const read = [...row.pages].filter(c => c >= "A").length;
      ctx.globalAlpha = p; ctx.textAlign = "right"; ctx.font = "600 13px 'Alegreya Sans'"; ctx.fillStyle = read ? css("--focus") : muted;
      ctx.fillText(read, METHOD_W - 4, row.y + row.h / 2);
    }
  }
  if (s === 2) {
    const row = lay.rows.find(r => r.key === EXAMPLE.volume), t = row.tiles[EXAMPLE.page - 1];
    ctx.globalAlpha = 1; ctx.strokeStyle = css("--focus"); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(t.x + 1.5, t.y + 1.5, 6 + 4 * (1 - p), 0, 7); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.textAlign = "left";
}

function methodDraw(now) {
  const canvas = $("#mt-canvas"), ctx = canvas.getContext("2d");
  if (canvas.width !== METHOD_W * 2) { canvas.width = METHOD_W * 2; canvas.height = METHOD_H * 2; }
  ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.clearRect(0, 0, METHOD_W, METHOD_H);
  const s = method.step, p = STATIC ? 1 : ease(Math.min(1, (now - method.t0) / 1800));
  drawPages(ctx, s, p);
  if (!STATIC && p < 1) method.frame = requestAnimationFrame(methodDraw);
}

// Step 2: the claim as a small graph, with two nodes and one line. The line has the relation and the source page.
function drawClaim(svg) {
  clear(svg);
  const strong = css("--strong"), muted = css("--muted"), y = 110, h = 76;
  const node = (x, w, label, role) => {
    svgEl("rect", { x, y, width: w, height: h, rx: 8, fill: css("--paper2") }, svg);
    svgText(svg, x + w / 2, y + 34, label, { "text-anchor": "middle", "font-size": 24, "font-weight": 600, fill: strong });
    svgText(svg, x + w / 2, y + 60, role, { "text-anchor": "middle", "font-size": 17, fill: muted, "font-family": "Alegreya Sans SC" });
  };
  node(40, 300, "Malundi (Brahmaur)", "subject");
  node(640, 220, "Pohal", "object");
  const m = svgEl("marker", { id: "mt-arrow", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, orient: "auto" }, svgEl("defs", {}, svg));
  svgEl("path", { d: "M0,0 L10,5 L0,10 Z", fill: strong }, m);
  svgEl("line", { x1: 350, x2: 628, y1: y + h / 2, y2: y + h / 2, stroke: strong, "stroke-width": 2.5, "marker-end": "url(#mt-arrow)" }, svg);
  svgText(svg, 489, y + h / 2 - 14, "pays", { "text-anchor": "middle", "font-size": 24, "font-style": "italic", "font-family": "Alegreya", fill: strong });
  svgText(svg, 489, y + h / 2 + 30, "Brahmaur survey, PDF p. 55", { "text-anchor": "middle", "font-size": 16, fill: muted });
}

// The start point of each node of the graph: one of the pages that we read, on the canvas of the graph.
function nodeStarts() {
  const read = method.layout.rows.flatMap(r => r.tiles.filter(t => t.c >= "A"));
  return D.graph.nodes.map((_, i) => { const t = read[(i * 7919) % read.length]; return [t.x, t.y]; });
}

VISUALS["s-method"] = {
  steps: 4,
  enter() {
    method.layout = methodLayout();
    drawClaim($("#mt-claim"));
  },
  step(k) {
    const el = $("#s-method");
    method.step = k; method.t0 = performance.now();
    $$(".mt-layer", el).forEach(l => l.classList.toggle("on", +l.dataset.on === k));
    $$(".mt-steps li", el).forEach((li, i) => { li.classList.toggle("on", i === Math.min(k, 4)); li.classList.toggle("done", i < k); });
    el.classList.toggle("graph-on", k === 4);
    cancelAnimationFrame(method.frame);
    if (k === 4) graphStart(nodeStarts()); else { graphStop(); method.frame = requestAnimationFrame(methodDraw); }
  },
  leave() { cancelAnimationFrame(method.frame); graphStop(); },
};
