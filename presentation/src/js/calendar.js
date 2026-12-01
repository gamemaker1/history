/* Herding calendar: a clock of the year with one ring for each account of the migration. */
// For each month: L is in the low hills, M is on the move, S is on the summer pastures or in the village.
const CALENDAR = {
  rose: "LLLMMSSSSMML",
  brahmaur: "LLLMSSSSSMML",
  kanum: "LLLLMMSSSMLL",
};
const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// An annular sector between radii r1 and r2, from angle a0 to angle a1 (clockwise from the top).
function arc(r1, r2, a0, a1) {
  const p = (r, a) => [r * Math.sin(a), -r * Math.cos(a)], big = a1 - a0 > Math.PI ? 1 : 0;
  const [x1, y1] = p(r2, a0), [x2, y2] = p(r2, a1), [x3, y3] = p(r1, a1), [x4, y4] = p(r1, a0);
  return `M${x1},${y1} A${r2},${r2} 0 ${big} 1 ${x2},${y2} L${x3},${y3} A${r1},${r1} 0 ${big} 0 ${x4},${y4} Z`;
}

VISUALS["s-clock"] = {
  enter() {
    const svg = $("#clock-svg"); clear(svg);
    const angle = m => m / 12 * Math.PI * 2;
    const colour = { L: css("--ochre"), M: css("--red"), S: css("--green") };

    MONTH_ABBR.forEach((m, i) => {
      const a = angle(i + .5);
      svgText(svg, 345 * Math.sin(a), -345 * Math.cos(a) + 6, m, { "text-anchor": "middle", "font-size": 18, "font-weight": 500, fill: css("--muted") });
      svgEl("line", { x1: 0, y1: 0, x2: 322 * Math.sin(angle(i)), y2: -322 * Math.cos(angle(i)), stroke: css("--line") }, svg);
    });

    // closed passes: Pangi from the middle of November to May, Lahaul from late October to late April
    svgEl("path", { d: arc(300, 318, angle(10.5), angle(17)), fill: css("--sky") }, svg);
    svgEl("path", { d: arc(282, 296, angle(9.9), angle(16)), fill: css("--blue"), opacity: .55 }, svg);
    // 1881: the winter half of the year in Kangra
    svgEl("path", { d: arc(258, 274, angle(9.5), angle(15.5)), fill: "none", stroke: colour.L, "stroke-width": 2.5, "stroke-dasharray": "6 5" }, svg);

    const ring = (key, r1, r2) => [...CALENDAR[key]].forEach((c, i) => svgEl("path", { d: arc(r1, r2, angle(i) + .01, angle(i + 1) - .01), fill: colour[c] }, svg));
    ring("rose", 212, 248);
    ring("brahmaur", 168, 204);
    ring("kanum", 124, 160);

    [["L", "In the low hills"], ["M", "On the move"], ["S", "Summer pastures and village"]].forEach(([k, label], i) => {
      svgEl("rect", { x: -90, y: -40 + i * 28, width: 16, height: 16, rx: 3, fill: colour[k] }, svg);
      svgText(svg, -66, -27 + i * 28, label, { "font-size": 16, "font-weight": 500 });
    });
  },
};
