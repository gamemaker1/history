/* The three levels of time of Braudel, from 1870 to 1962. Each divider shows the diagram with its own
   level in the focus colour and zooms into that level. In the synthesis, the levels slide brings the
   levels together: each level appears in turn, and then the lines from each event to the conjuncture
   that changed after it. */
const LEVEL_W = 1470, LEVEL_H = 520, LEVEL_X0 = 220, LEVEL_X1 = 1300;
const yearX = y => LEVEL_X0 + (y - 1870) / (1962 - 1870) * (LEVEL_X1 - LEVEL_X0);
// [top, height] of each band, from the fastest level to the slowest
const BAND = { events: [16, 96], conj: [128, 232], bed: [372, 100] };
// One row for each conjuncture of the essay, from CONJ_INFO in util.js.
const CONJ_ROWS = [3, 4, 6, 5];
const ROW_H = 56;
// [year, label, row of the label, index in CONJ_INFO of the conjuncture that the event changed]
const EVENT_POINTS = [
  [1874, "1874 Pangi lease", 0, 3], [1881, "1881 two treasuries", 1, 3],
  [1948, "1948 merger", 0, 4], [1953, "1953 settlement", 1, 4], [1958, "Sheep disease", 2, 4], [1961, "Dispute with China", 0, 6],
];
// The dated accounts of the herding cycle, on the band of the longue durée: [year, source]
const WITNESSES = [[1881, "1881 census"], [1891, "1891 forest report"], [1911, "Rose, 1911"], [1931, "1931 census"], [1961, "1961 surveys"]];
const rowTop = k => BAND.conj[0] + 6 + CONJ_ROWS.indexOf(k) * ROW_H;

// Draw the diagram. "show" is the number of levels to draw (1 to 3), and "focus" is the level in the focus colour.
function drawLevels(svg, { focus = null, questions = false, links = false } = {}) {
  clear(svg);
  const strong = css("--strong"), muted = css("--muted"), hi = css("--focus");
  const on = part => !focus || focus === "all" || focus === part;
  // Each level is a group. A group appears when it gets the class "on", with a CSS transition.
  const group = (part, k) => svgEl("g", { class: "lv-part", "data-k": k, "data-part": part, style: `--o:${on(part) ? 1 : .45}` }, svg);

  // the time axis
  const axis = svgEl("g", {}, svg);
  svgEl("line", { x1: LEVEL_X0, x2: LEVEL_X1, y1: 492, y2: 492, stroke: muted, "stroke-width": 1.5 }, axis);
  for (let y = 1880; y <= 1960; y += 20) {
    svgEl("line", { x1: yearX(y), x2: yearX(y), y1: 486, y2: 498, stroke: muted }, axis);
    svgText(axis, yearX(y), 516, y, { "text-anchor": "middle", "font-size": 17, fill: muted });
  }
  const bandLabel = (g, [top, h], title, speed) => {
    svgText(g, 0, top + h / 2 - 4, title, { "font-size": 23, "font-weight": 700, fill: strong, class: "band-label" });
    svgText(g, 0, top + h / 2 + 22, speed, { "font-size": 16, fill: muted, "font-family": "Alegreya Sans SC", class: "band-speed" });
  };

  // longue durée: one band without change
  const bed = group("bed", 0), [bt, bh] = BAND.bed;
  bandLabel(bed, BAND.bed, "Longue durée", "centuries");
  svgEl("rect", { x: LEVEL_X0, y: bt, width: LEVEL_X1 - LEVEL_X0, height: bh, rx: 6, fill: focus === "bed" || focus === "all" ? css("--focus-soft") : css("--paper2") }, bed);
  svgText(bed, (LEVEL_X0 + LEVEL_X1) / 2, bt + 30, "Altitude of the pastures, snow on the passes, months of migration", { "text-anchor": "middle", "font-size": 21, "font-weight": 600, fill: strong });
  // each dated account of the same cycle is a mark on the band
  WITNESSES.forEach(([year, source], i) => {
    const x = yearX(year);
    svgEl("circle", { cx: x, cy: bt + 52, r: 6, fill: css("--c-cycle"), class: "lv-dot", style: `--d:${.2 + i * .08}s` }, bed);
    // the labels of the first two accounts are on two lines, because 1881 and 1891 are close together
    svgText(bed, x, bt + 74 + (i === 1 ? 14 : 0), source, { "text-anchor": i === 0 ? "end" : i === WITNESSES.length - 1 ? "end" : "middle", "font-size": 15, fill: css("--offfg") });
  });

  // conjunctures: segments over decades
  const conj = group("conj", 1), [ct] = BAND.conj;
  bandLabel(conj, BAND.conj, "Conjunctures", "decades");
  // Each conjuncture has its own colour. A bar that is too short for its name has the name on its left.
  CONJ_ROWS.forEach((k, i) => {
    const [, name, period, , a, b] = CONJ_INFO[k], y = rowTop(k), x = yearX(a) + 2, w = yearX(b) - yearX(a) - 4;
    const coloured = !focus || on("conj"), fill = coloured ? conjColour(k) : css("--faint");
    svgEl("rect", { x, y, width: w, height: ROW_H - 12, rx: 5, fill, class: "lv-bar", style: `--d:${.2 + i * .08}s` }, conj);
    const label = `${name}, ${period}`, inside = w > label.length * 10.5 + 24;
    svgText(conj, inside ? x + 14 : x - 12, y + 28, label, { "font-size": 19, "font-weight": 600, fill: inside ? css("--bg") : strong, "text-anchor": inside ? "start" : "end" });
  });

  // events: points in time
  const ev = group("events", 2), [et, eh] = BAND.events;
  bandLabel(ev, BAND.events, "Events", "a year or less");
  svgEl("line", { x1: LEVEL_X0, x2: LEVEL_X1, y1: et + eh - 16, y2: et + eh - 16, stroke: css("--line"), "stroke-width": 2 }, ev);
  EVENT_POINTS.forEach(([year, label, row], i) => {
    const x = yearX(year), y = et + eh - 16;
    svgEl("circle", { cx: x, cy: y, r: 9, fill: focus === "events" || focus === "all" ? hi : css("--offfg"), class: "lv-dot", style: `--d:${.25 + i * .1}s` }, ev);
    svgEl("line", { x1: x, x2: x, y1: y - 10, y2: et + 8 + row * 22, stroke: css("--faint") }, ev);
    svgText(ev, x + 8, et + 6 + row * 22, label, { "font-size": 16, "font-weight": 600, fill: strong });
  });

  // links from each event to the conjuncture that it changed
  if (links) {
    const linkGroup = svgEl("g", { class: "lv-part", "data-k": 3, style: "--o:1" }, svg);
    EVENT_POINTS.forEach(([year, , , k], i) => {
      const [, , , , a, b] = CONJ_INFO[k], x = yearX(year), y0 = et + eh - 7, y1 = rowTop(k);
      const tx = Math.min(Math.max(x, yearX(a) + 30), yearX(b) - 30);
      svgEl("path", { d: `M${x},${y0} C${x},${(y0 + y1) / 2} ${tx},${(y0 + y1) / 2} ${tx},${y1}`, fill: "none", stroke: css("--strong"), "stroke-width": 2.5,
        "marker-end": "url(#lv-arrow)", class: "lv-link", style: `--d:${.6 + i * .15}s` }, linkGroup);
    });
    const m = svgEl("marker", { id: "lv-arrow", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto" }, svgEl("defs", {}, svg));
    svgEl("path", { d: "M0,0 L10,5 L0,10 Z", fill: css("--strong") }, m);
  }

  // the questions of Marx, on the right
  if (questions) {
    const q = svgEl("foreignObject", { x: LEVEL_X1 + 30, y: BAND.conj[0], width: LEVEL_W - LEVEL_X1 - 30, height: 300, class: "lv-part", "data-k": 3, style: "--o:1" }, svg);
    q.innerHTML = `<div xmlns="http://www.w3.org/1999/xhtml" class="marx-q"><div class="k">At each level, we ask</div>
      <p>Who owned the means of production?</p><p>Who did the labour?</p><p>Who took a share of the product?</p></div>`;
  }
}

// Show the first "count" levels. The other levels stay hidden.
function showLevels(svg, count) {
  requestAnimationFrame(() => $$(".lv-part", svg).forEach(g => g.classList.toggle("on", +g.dataset.k < count)));
}

// The part of the diagram that a divider zooms into, as a viewBox [x, y, width, height].
const ZOOM = { bed: [0, 360, 1470, 120], conj: [0, 118, 1470, 250], events: [0, 4, 1470, 112], all: [0, 0, 1470, 520] };
function zoomLevels(svg, part) {
  const from = [0, 0, LEVEL_W, LEVEL_H], to = ZOOM[part] || from, t0 = performance.now();
  const frame = now => {
    const p = STATIC ? 1 : ease(Math.min(1, Math.max(0, (now - t0 - 700) / 1800)));
    svg.setAttribute("viewBox", from.map((a, i) => a + (to[i] - a) * Math.max(0, p)).join(" "));
    if (p < 1) requestAnimationFrame(frame);
    // at the end of the zoom, only the level of the part is visible
    else if (part !== "all") svg.classList.add("only");
  };
  svg.classList.remove("only");
  requestAnimationFrame(frame);
}

// In the synthesis, the diagram brings the three levels together: each level appears in turn, and then the
// lines from each event to the conjuncture that changed after it.
VISUALS["s-levels"] = {
  steps: 3,
  enter() { drawLevels($("#levels-svg"), { focus: "all", links: true }); },
  step(k) { showLevels($("#levels-svg"), k + 1); },
};
// Each divider shows the diagram with its own level in focus, and zooms into that level.
for (const d of $$(".slide.divider[data-zoom]")) {
  VISUALS[d.id] = {
    enter() {
      const svg = $(".levels-svg", d), part = d.dataset.zoom;
      drawLevels(svg, { focus: part });
      showLevels(svg, 3);
      svg.setAttribute("viewBox", `0 0 ${LEVEL_W} ${LEVEL_H}`);
      zoomLevels(svg, part);
    },
  };
}
