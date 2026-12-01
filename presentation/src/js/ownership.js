/* Ownership of flocks: the share of sheep and goats with the landholding castes, from the caste tables of each survey. */
// [village, percentage, largest caste]
const OWNERSHIP = [["Brahmaur", 97.9, "Rajput"], ["Kothi", 94.5, "Rajput"], ["Kanum", 95.5, "Kanet (Rajput)"], ["Kupha", 93.0, "Rajput"], ["Tandi", 92.2, "Bodh"],
  ["Maingal", 54.6, "Brahmin"], ["Rajana", 40.1, "Koli"], ["Pangna", 4.8, "Koli"], ["Chaunri", 8.9, "Koli"]];

VISUALS["s-owners"] = {
  enter() {
    const svg = $("#share-svg"); clear(svg);
    OWNERSHIP.forEach(([village, pct, caste], i) => {
      const y = 6 + i * 31, w = pct * 4;
      svgText(svg, 100, y + 17, village, { "text-anchor": "end", "font-size": 17, "font-weight": 500 });
      svgEl("rect", { x: 110, y, width: w, height: 22, rx: 3, fill: caste === "Koli" ? css("--faint") : css("--blue") }, svg);
      svgText(svg, 118 + w, y + 16, `${pct}% (${caste})`, { "font-size": 15, fill: css("--muted") });
    });
  },
};
