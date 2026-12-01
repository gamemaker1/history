/* Limits of the evidence: the number of claims by the year of their source. */
VISUALS["s-limits"] = {
  enter() {
    const svg = $("#bias-svg"); clear(svg);
    const counts = D.stats.by_year, years = Object.keys(counts).sort(), max = Math.max(...Object.values(counts));
    years.forEach((year, i) => {
      const y = 10 + i * 52, w = Math.max(3, counts[year] / max * 360);
      svgText(svg, 60, y + 25, year, { "text-anchor": "end", "font-size": 19, "font-weight": 500 });
      svgEl("rect", { x: 72, y: y + 6, width: w, height: 28, rx: 3, fill: year === "1961" ? css("--red") : css("--blue") }, svg);
      svgText(svg, 80 + w, y + 26, fmt(counts[year]), { "font-size": 17, "font-weight": 500 });
    });
  },
};
