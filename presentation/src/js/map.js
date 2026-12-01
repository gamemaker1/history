/* Study area: the relief map with the rivers, the villages and the seasonal routes. */

// Web Mercator, in the pixels of the relief image.
function project(lon, lat) {
  const M = D.map, n = 2 ** M.z;
  const x = (lon + 180) / 360 * n;
  const y = (1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * n;
  return [(x - M.fx0) * 256 * M.up, (y - M.fy0) * 256 * M.up];
}

// The eleven villages of the essay. Chitrari, Shakrori, Kupha and Bir have no coordinates, so the map omits them.
const STUDY_VILLAGES = ["Brahmaur", "Chitrari", "Devi-Kothi", "Maingal", "Kanum", "Kothi", "Nachar", "Shakrori", "Kupha", "Tandi", "Bir"];
const DISTRICTS = [["Chamba", 32.78, 76.08], ["Pangi", 33.17, 76.85], ["Lahaul", 32.62, 77.35], ["Spiti", 32.2, 78.05], ["Kangra", 32.0, 76.2],
  ["Kullu", 31.86, 77.38], ["Mandi", 31.6, 76.92], ["Kinnaur", 31.3, 78.5], ["Mahasu", 31.12, 77.55], ["Sirmur", 30.62, 77.42]];
// [name, latitude, longitude, label to the left of the mark]
const TOWNS = [["Chamba", 32.556, 76.126], ["Kangra", 32.1, 76.27], ["Rampur", 31.449, 77.63, true]];
const PASSES = [["Rohtang Pass", 32.371, 77.246], ["Shipki La", 31.82, 78.76]];
// [from, to, bend of the curve in pixels, season]
const BRAHMAUR = [32.44, 76.53];
const ROUTES = [
  [BRAHMAUR, [32.12, 76.32], [-120, 40], "winter"],
  [BRAHMAUR, [33.02, 76.48], [-90, 0], "summer"],
  [BRAHMAUR, [32.6, 77.05], [0, -120], "summer"],
  [[31.66, 78.45], [31.45, 77.66], [0, 110], "winter"],
];
const DASH = { summer: "34 20", winter: "1 20" };

VISUALS["s-region"] = {
  enter() {
    const svg = $("#map-svg"); clear(svg);
    // The extent from north to south is fixed. A wider map shows more country to the east and the west.
    const [xa] = project(75.82, 32), [xb] = project(78.98, 32), [, yc] = project(77, 32.05), h = (xb - xa) * 540 / 680;
    const w = h * svg.width.baseVal.value / svg.height.baseVal.value, x0 = (xa + xb) / 2 - w / 2;
    svg.setAttribute("viewBox", `${x0} ${yc - h / 2} ${w} ${h}`);
    svgEl("image", { href: D.relief, x: 0, y: 0, width: D.map.w, height: D.map.h, style: "filter: sepia(.35) saturate(.55) brightness(1.06) contrast(.92)" }, svg);

    const bg = css("--bg"), strong = css("--strong"), off = css("--offfg"), muted = css("--muted"), colour = riverColours();
    const halo = width => ({ stroke: bg, "stroke-width": width, "stroke-opacity": .85, "paint-order": "stroke", "stroke-linejoin": "round" });

    for (const [name, lat, lon] of DISTRICTS) {
      const [x, y] = project(lon, lat);
      svgText(svg, x, y, name.toLowerCase(), { "text-anchor": "middle", "font-family": "Alegreya Sans SC", "font-size": 50, "font-weight": 500, "letter-spacing": 4, fill: muted, ...halo(8) });
    }
    {
      const [ax, ay] = project(76.15, 32.13), [bx, by] = project(76.8, 32.25), mx = (ax + bx) / 2, my = (ay + by) / 2;
      const angle = Math.atan2(by - ay, bx - ax) * 180 / Math.PI;
      svgText(svg, mx, my, "Dhauladhar Range", { "text-anchor": "middle", "font-family": "Alegreya", "font-size": 46, "font-style": "italic", fill: off, transform: `rotate(${angle} ${mx} ${my})`, ...halo(8) });
    }

    // Each river has the colour of its valley. The river key on the slide replaces labels on the map.
    for (const [name, lines] of Object.entries(D.map.rivers))
      for (const l of lines)
        svgEl("path", { d: "M" + l.map(p => p.join(",")).join("L"), fill: "none", stroke: colour[name] || muted, "stroke-width": 12, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);

    for (const [name, lat, lon, left] of TOWNS) {
      const [x, y] = project(lon, lat);
      svgEl("rect", { x: x - 11, y: y - 11, width: 22, height: 22, fill: off }, svg);
      svgText(svg, left ? x - 26 : x + 26, y + (left ? 50 : 15), name, { "font-size": 44, fill: off, "text-anchor": left ? "end" : "start", ...halo(8) });
    }
    for (const [name, lat, lon] of PASSES) {
      const [x, y] = project(lon, lat);
      svgEl("path", { d: `M${x},${y - 18} L${x + 17},${y + 12} L${x - 17},${y + 12} Z`, fill: off }, svg);
      svgText(svg, x + 26, y + 12, name, { "font-size": 42, "font-style": "italic", fill: off, ...halo(8) });
    }

    for (const [a, b, bend, season] of ROUTES) {
      const [ax, ay] = project(a[1], a[0]), [bx, by] = project(b[1], b[0]), mx = (ax + bx) / 2 + bend[0], my = (ay + by) / 2 + bend[1];
      svgEl("path", { d: `M${ax},${ay} Q${mx},${my} ${bx},${by}`, fill: "none", stroke: strong, "stroke-width": 9, "stroke-dasharray": DASH[season], "stroke-linecap": "round" }, svg);
      // an arrowhead of 46 pixels at the end of the route, with sides at ±0.45 radians from its direction
      const g = Math.atan2(by - my, bx - mx), corner = s => `${bx - 46 * Math.cos(g + s * .45)},${by - 46 * Math.sin(g + s * .45)}`;
      svgEl("path", { d: `M${bx},${by} L${corner(-1)} L${corner(1)} Z`, fill: strong }, svg);
    }

    for (const v of D.villages.filter(v => v.lat != null && STUDY_VILLAGES.includes(v.name))) {
      const [x, y] = project(v.lon, v.lat), left = v.name === "Nachar", dy = v.name === "Kothi" ? 70 : left ? -30 : 18;
      svgEl("circle", { cx: x, cy: y, r: 25, fill: colour[v.river] || muted, stroke: bg, "stroke-width": 8 }, svg);
      svgText(svg, x + (left ? -38 : 38), y + dy, v.name, { "font-size": 54, "font-weight": 500, fill: strong, "text-anchor": left ? "end" : "start", ...halo(12) });
    }
  },
};
