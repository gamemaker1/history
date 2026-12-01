/* The charts of the deck. Each chart is about one main point, in the focus colour. The marks have
   direct labels, and the context is grey. A loss is in red. */

// A horizontal bar chart: rows of [label, value, text after the bar, highlighted].
function barChart(svg, rows, { x0 = 160, width = 520, rowH = 42, max, text = v => fmt(v) }) {
  // on the slide of a conjuncture, the main bars have the colour of the conjuncture
  const slide = svg.closest(".slide"), cc = slide?.hasAttribute("data-conj") ? getComputedStyle(slide).getPropertyValue("--cc").trim() : "";
  const top = Math.max(...rows.map(r => r[1])), scale = width / (max || top), hi = cc || focusColour();
  rows.forEach(([label, value, note, on], i) => {
    const y = 8 + i * rowH, w = Math.max(2, value * scale);
    svgText(svg, x0 - 12, y + rowH / 2 + 2, label, { "text-anchor": "end", "font-size": 19, "font-weight": on ? 700 : 500, fill: on ? css("--strong") : css("--offfg") });
    svgEl("rect", { x: x0, y: y + 8, width: w, height: rowH - 16, rx: 3, fill: on ? hi : css("--faint") }, svg);
    svgText(svg, x0 + w + 10, y + rowH / 2 + 2, `${text(value)}${note ? `  ${note}` : ""}`, { "font-size": 17, fill: on ? css("--strong") : css("--muted"), "font-weight": on ? 600 : 400 });
  });
}
function clearAndGet(sel) { const svg = $(sel); clear(svg); return svg; }

/* ---------- altitude and flock size: a mountain with the bands of Barnes, and one row for each village */
// The bands of Barnes, 1881, in metres: [from, to, label]
const BARNES_BANDS = [[0, 1070, "Low hills, winter grazing"], [1070, 2130, "Villages and fields"], [2130, 3200, "Little or no cultivation, summer pastures"]];

VISUALS["s-altitude"] = {
  enter() {
    const svg = clearAndGet("#alt-svg");
    const villages = D.villages.filter(v => v.alt && v.per != null).sort((a, b) => b.alt - a.alt);
    const top = 10, bottom = 560, Y = a => bottom - a / 3200 * (bottom - top), axisX = 380;
    const L = 820, W = 520, max = 50, rowH = (bottom - top) / villages.length, X = v => L + v / max * W;
    const hi = focusColour(), muted = css("--muted"), line = css("--line");

    // the mountain, with the bands of Barnes as shaded strips behind it
    BARNES_BANDS.forEach(([a, b], i) => svgEl("rect", { x: 0, y: Y(b), width: axisX, height: Y(a) - Y(b), fill: i === 1 ? css("--focus-soft") : css("--paper"), opacity: .7 }, svg));
    svgEl("polygon", { points: `120,${bottom} 190,${Y(900)} 250,${Y(1900)} 310,${Y(3050)} ${axisX},${Y(2300)} ${axisX},${bottom}`, fill: css("--paper2") }, svg);
    const halo = { stroke: css("--bg"), "stroke-width": 4, "paint-order": "stroke", "stroke-linejoin": "round" };
    BARNES_BANDS.forEach(([a, b, label]) => {
      const words = label.split(", ");
      words.forEach((w, k) => svgText(svg, 12, Y(b) + 26 + k * 22, k ? w : w + (words.length > 1 ? "," : ""), { "font-size": 17, "font-weight": 600, fill: css("--offfg"), ...halo }));
    });
    svgText(svg, 12, bottom - 10, "Bands of Barnes, 1881", { "font-size": 15, fill: muted, ...halo });
    svgEl("line", { x1: axisX, x2: axisX, y1: top, y2: bottom, stroke: muted, "stroke-width": 1.5 }, svg);
    for (let a = 0; a <= 3000; a += 500) {
      svgEl("line", { x1: axisX - 6, x2: axisX + 6, y1: Y(a), y2: Y(a), stroke: muted }, svg);
      svgText(svg, axisX - 10, Y(a) - 6, `${fmt(a)} m`, { "text-anchor": "end", "font-size": 14, fill: muted });
    }

    // the bars, with a line from the altitude of each village to its row
    for (const v of [0, 10, 20, 30, 40, 50]) {
      svgEl("line", { x1: X(v), x2: X(v), y1: top, y2: bottom, stroke: line }, svg);
      svgText(svg, X(v), bottom + 24, v, { "text-anchor": "middle", "font-size": 16, fill: muted });
    }
    svgText(svg, X(25), bottom + 46, "Sheep and goats per household", { "text-anchor": "middle", "font-size": 17, fill: muted });
    villages.forEach((v, i) => {
      const y = top + i * rowH, cy = y + rowH / 2, high = v.alt >= 2000, w = Math.max(2, X(v.per) - L);
      const colour = high && v.name !== "Chaupal" ? hi : css("--faint");
      svgEl("path", { d: `M${axisX},${Y(v.alt)} C${axisX + 120},${Y(v.alt)} ${L - 330},${cy} ${L - 200},${cy}`, fill: "none", stroke: colour, "stroke-width": high ? 1.5 : 1 }, svg);
      svgEl("circle", { cx: axisX, cy: Y(v.alt), r: 4.5, fill: colour }, svg);
      svgText(svg, L - 90, cy + 6, v.name, { "text-anchor": "end", "font-size": 17, "font-weight": high ? 600 : 400, fill: high ? css("--strong") : muted });
      svgText(svg, L - 10, cy + 6, `${fmt(v.alt)} m`, { "text-anchor": "end", "font-size": 15, fill: muted });
      svgEl("rect", { x: L, y: y + 3, width: w, height: rowH - 6, rx: 3, fill: colour }, svg);
      svgText(svg, L + w + 8, cy + 6, v.per.toFixed(0), { "font-size": 16, fill: high ? css("--strong") : muted });
      if (v.name === "Chaupal") svgText(svg, L + w + 40, cy + 6, "Chaupal is high, but its families keep few animals", { "font-size": 16, "font-weight": 600, fill: hi });
    });
    // the line at 2,000 m, on the mountain and between the rows
    const k = villages.findIndex(v => v.alt < 2000), yr = top + k * rowH, dash = { stroke: hi, "stroke-width": 2, "stroke-dasharray": "7 5" };
    svgEl("line", { x1: axisX, x2: axisX + 40, y1: Y(2000), y2: Y(2000), ...dash }, svg);
    svgEl("line", { x1: L - 200, x2: X(max), y1: yr, y2: yr, ...dash }, svg);
    svgText(svg, X(max), yr + 20, "2,000 m", { "text-anchor": "end", "font-size": 17, "font-weight": 700, fill: hi });
  },
};

/* ---------- herding calendar: one row for each account, one column for each month */
const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// One letter for each month. L is in the low hills, M is on the move, S is on the summer pastures or at home.
// A dash is a month that the account does not state.
const CALENDAR = [
  ["1881", "Barnes, in the 1881 census", "LLL------LLL", "“half the year (the winter months) in the valleys of Kangra”"],
  ["1911", "Rose, Glossary", "LLLMMSSSSMML", ""],
  ["1961", "Brahmaur survey", "LLLMSSSSSMML", ""],
  ["1961", "Kanum survey", "LLLLMMSSSMLL", ""],
];
const CLOSED_PASSES = [["Pangi passes closed", 10.5, 17], ["Rohtang Pass closed", 9.9, 16]];

VISUALS["s-clock"] = {
  enter() {
    const svg = clearAndGet("#cal-svg");
    // The chart uses the full width of the slide: the names on the left, then twelve equal months.
    const W = 1472, L = 250, colW = (W - L) / 12, rowH = 84, top = 50;
    const colour = { L: css("--focus"), M: css("--faint"), S: css("--summer") }, muted = css("--muted");
    MONTH_ABBR.forEach((m, i) => svgText(svg, L + (i + .5) * colW, 32, m, { "text-anchor": "middle", "font-size": 21, "font-weight": 500, fill: muted }));
    CLOSED_PASSES.forEach(([label, a, b], j) => {
      const y = top + j * 36;
      svgText(svg, L - 16, y + 23, label, { "text-anchor": "end", "font-size": 18, fill: css("--offfg") });
      for (const [s, e] of [[a, 12], [0, b - 12]]) svgEl("rect", { x: L + s * colW, y: y + 8, width: (e - s) * colW, height: 22, rx: 4, fill: css("--snow") }, svg);
    });
    const y0 = top + 2 * 36 + 18;
    CALENDAR.forEach(([year, who, months, note], r) => {
      const y = y0 + r * rowH;
      svgText(svg, L - 16, y + 36, who, { "text-anchor": "end", "font-size": 21, "font-weight": 600 });
      svgText(svg, L - 16, y + 60, year, { "text-anchor": "end", "font-size": 17, fill: muted });
      [...months].forEach((c, i) => {
        if (c !== "-") svgEl("rect", { x: L + i * colW + 3, y: y + 8, width: colW - 6, height: rowH - 16, rx: 5, fill: colour[c] }, svg);
      });
      if (note) svgText(svg, L + 3 * colW + 18, y + 48, note, { "font-size": 20, "font-style": "italic", fill: muted });
    });
    // the key is centred under the months
    const ky = y0 + CALENDAR.length * rowH + 30;
    const keys = [[colour.L, "In the low hills"], [colour.M, "On the move"], [colour.S, "On the summer pastures or at home"], [css("--snow"), "Snow on the passes"]];
    const g = svgEl("g", {}, svg);
    let x = 0;
    keys.forEach(([fill, label]) => {
      svgEl("rect", { x, y: ky, width: 24, height: 24, rx: 4, fill }, g);
      const t = svgText(g, x + 34, ky + 19, label, { "font-size": 20 });
      x += 34 + t.getComputedTextLength() + 48;
    });
    g.setAttribute("transform", `translate(${L + (W - L - (x - 48)) / 2}, 0)`);
    svg.setAttribute("viewBox", `0 0 ${W} ${ky + 40}`);
  },
};


/* ---------- grazing fees: animals that paid the fee each year in Brahmaur tahsil */
VISUALS["s-events3"] = {
  enter() {
    const svg = clearAndGet("#fee-svg");
    const fees = D.fees, x0 = 80, width = 700, base = 400, max = 80000, Y = v => base - v / max * 340;
    const barW = width / fees.length * .66, hi = css("--c-forest"), muted = css("--muted");
    for (const v of [0, 20000, 40000, 60000, 80000]) {
      svgEl("line", { x1: x0, x2: x0 + width, y1: Y(v), y2: Y(v), stroke: css("--line") }, svg);
      svgText(svg, x0 - 10, Y(v) + 5, fmt(v), { "text-anchor": "end", "font-size": 15, fill: muted });
    }
    const bars = fees.map((f, i) => {
      const cx = x0 + (i + .5) * width / fees.length, ends = i === 0 || i === fees.length - 1;
      svgEl("rect", { x: cx - barW / 2, y: Y(f.total), width: barW, height: base - Y(f.total), rx: 3, fill: ends ? hi : css("--faint") }, svg);
      svgText(svg, cx, base + 22, f.year.replace("19", ""), { "text-anchor": "middle", "font-size": 15, fill: muted });
      if (ends) svgText(svg, cx, Y(f.total) - 10, fmt(f.total), { "text-anchor": "middle", "font-size": 18, "font-weight": 700, fill: css("--strong") });
      return { cx, f };
    });
    const disease = bars.find(b => b.f.remark);
    svgEl("line", { x1: disease.cx, x2: disease.cx, y1: 64, y2: Y(disease.f.total) - 8, stroke: muted, "stroke-width": 2, "stroke-dasharray": "5 4" }, svg);
    svgText(svg, disease.cx - 8, 60, "the year after the sheep disease", { "text-anchor": "end", "font-size": 16, "font-weight": 500, fill: css("--offfg") });
    const first = bars[0].f.total, last = bars[bars.length - 1].f.total;
    svgText(svg, x0 + width / 2, 452, `The number fell by ${Math.round((1 - last / first) * 100)}% in nine years.`, { "text-anchor": "middle", "font-size": 19, "font-weight": 700, fill: css("--loss") });
  },
};

/* ---------- The cash wages on the roads, and the words of trade by village. */
// Each number is the count of words of trade for each 10,000 words of a survey. The numbers are as in section 4.3 of the essay.
const TRADE_WORDS = [["Kanum", 33.6, "Sutlej"], ["Brahmaur", 8.3, "Ravi"], ["Maingal", 6.6, "Ravi"]];
VISUALS["s-cash"] = {
  enter() { barChart(clearAndGet("#trade-svg"), TRADE_WORDS.map(([v, n, river]) => [v, n, "", river === "Sutlej"]), { x0: 110, width: 480, rowH: 40, text: v => v.toFixed(1) }); },
};
