/* Grazing fees: sheep and goats that paid the fee in Brahmaur tahsil each year, from the grazing statement of Newell. */
VISUALS["s-rights"] = {
  enter() {
    const svg = $("#fee-svg"); clear(svg);
    const fees = D.fees, x0 = 70, width = 620, base = 420, maxv = 80000, barW = width / fees.length * .62, Y = v => base - v / maxv * 370;
    const muted = css("--muted"), red = css("--red"), sheepCol = css("--blue"), goatCol = css("--ochre");

    for (const v of [0, 20000, 40000, 60000, 80000]) {
      svgEl("line", { x1: x0, x2: x0 + width, y1: Y(v), y2: Y(v), stroke: css("--line") }, svg);
      svgText(svg, x0 - 10, Y(v) + 5, fmt(v), { "text-anchor": "end", "font-size": 15, fill: muted });
    }

    // stacked bars: sheep below, goats above, the total on top
    const bars = fees.map((f, i) => {
      const cx = x0 + (i + .5) * width / fees.length;
      svgEl("rect", { x: cx - barW / 2, y: Y(f.sheep), width: barW, height: base - Y(f.sheep), rx: 2, fill: sheepCol }, svg);
      svgEl("rect", { x: cx - barW / 2, y: Y(f.sheep + f.goats), width: barW, height: base - Y(f.goats), rx: 2, fill: goatCol }, svg);
      svgText(svg, cx, Y(f.total) - 8, fmt(f.total), { "text-anchor": "middle", "font-size": 14.5, "font-weight": 500 });
      svgText(svg, cx, base + 20, f.year.replace("19", ""), { "text-anchor": "middle", "font-size": 14, fill: muted });
      return { cx, f };
    });
    svgEl("rect", { x: x0, y: 450, width: 14, height: 14, fill: sheepCol }, svg); svgText(svg, x0 + 20, 462, "Sheep", { "font-size": 15 });
    svgEl("rect", { x: x0 + 90, y: 450, width: 14, height: 14, fill: goatCol }, svg); svgText(svg, x0 + 110, 462, "Goats", { "font-size": 15 });

    // the year of the sheep disease, as Newell marks it
    const disease = bars.find(b => b.f.remark);
    svgEl("line", { x1: disease.cx, x2: disease.cx, y1: 138, y2: Y(disease.f.total) - 24, stroke: red, "stroke-width": 2, "stroke-dasharray": "4 4" }, svg);
    svgText(svg, 690, 112, "“the year after the sheep", { "text-anchor": "end", "font-size": 15, "font-weight": 500, fill: red });
    svgText(svg, 690, 130, "were struck by disease”", { "text-anchor": "end", "font-size": 15, "font-weight": 500, fill: red });

    // the fall between 1956-57 and 1959-60
    const a = bars.find(b => b.f.year === "1956-57"), b = bars.find(b => b.f.year === "1959-60"), y = Y(a.f.total) - 30;
    svgEl("path", { d: `M${a.cx},${y + 8} L${a.cx},${y} L${b.cx},${y} L${b.cx},${Y(b.f.total) - 22}`, fill: "none", stroke: red, "stroke-width": 2.5 }, svg);
    svgText(svg, (a.cx + b.cx) / 2, y - 8, "−22.1%", { "text-anchor": "middle", "font-size": 21, "font-weight": 700, fill: red });
  },
};
