/* Altitude and flock size: each village on an altitude axis, joined to a bar of sheep and goats per household. */
const ALTITUDE_ORDER = ["Tandi", "Kanum", "Kothi", "Chaupal", "Maingal", "Devi-Kothi", "Brahmaur", "Kalath", "Chitrari", "Chergaon", "Rajana", "Chaunri", "Kot", "Bir", "Moginand", "Shakrori"];

VISUALS["s-altitude"] = {
  enter() {
    const svg = $("#alt-svg"); clear(svg);
    const villages = ALTITUDE_ORDER.map(n => D.villages.find(v => v.name === n)).filter(v => v && v.alt && v.per != null);
    const top = 36, bottom = 570, axisX = 140, altY = a => bottom - a / 3200 * (bottom - top);
    const barX = 790, barW = 540, maxPer = 50, rowY = i => top + 10 + i * ((bottom - top - 6) / villages.length);
    const muted = css("--muted"), red = css("--red"), colour = riverColours();

    // a mountain profile with the bands of Barnes
    svgEl("polygon", { points: `0,${bottom} 40,${altY(900)} 90,${altY(2300)} 140,${altY(3150)} 200,${altY(2400)} 260,${altY(1400)} 300,${altY(600)} 320,${bottom}`, fill: css("--paper2") }, svg);
    svgEl("rect", { x: 146, y: altY(2130), width: 230, height: altY(1070) - altY(2130), fill: css("--ochre"), opacity: .22 }, svg);
    svgEl("rect", { x: 146, y: altY(3200), width: 230, height: altY(2130) - altY(3200), fill: red, opacity: .07 }, svg);
    svgText(svg, 160, altY(1350), "Barnes, 1881: Gaddi", { "font-size": 16, "font-weight": 500, fill: css("--ochre") });
    svgText(svg, 160, altY(1350) + 19, "villages and fields", { "font-size": 16, fill: css("--ochre") });
    svgText(svg, 160, altY(3050), "little or no cultivation", { "font-size": 16, "font-weight": 500, fill: red });

    // altitude axis
    svgEl("line", { x1: axisX, x2: axisX, y1: top, y2: bottom, stroke: muted, "stroke-width": 2 }, svg);
    for (let a = 0; a <= 3000; a += 500) {
      svgEl("line", { x1: axisX - 6, x2: axisX + 6, y1: altY(a), y2: altY(a), stroke: muted }, svg);
      svgText(svg, axisX - 12, altY(a) + 5, `${fmt(a)} m`, { "text-anchor": "end", "font-size": 15, fill: muted });
    }
    svgText(svg, 20, 18, "Altitude", { "font-size": 16, "font-weight": 500, fill: muted });

    // axis of the bars
    for (const n of [0, 10, 20, 30, 40, 50]) {
      const x = barX + n / maxPer * barW;
      svgEl("line", { x1: x, x2: x, y1: top, y2: bottom, stroke: css("--line") }, svg);
      svgText(svg, x, bottom + 22, n, { "text-anchor": "middle", "font-size": 15, fill: muted });
    }
    svgText(svg, barX + barW / 2, bottom + 44, "Sheep and goats per household", { "text-anchor": "middle", "font-size": 17, "font-weight": 500, fill: muted });

    // one row for each village, fainter below 2,000 m
    const rows = villages.map((v, i) => {
      const y = rowY(i), c = colour[v.river] || muted, w = v.per / maxPer * barW;
      const g = svgEl("g", { opacity: v.alt >= 2000 ? 1 : .45 }, svg);
      svgEl("path", { d: `M${axisX},${altY(v.alt)} C${axisX + 180},${altY(v.alt)} 470,${y} 580,${y}`, fill: "none", stroke: css("--faint") }, g);
      svgEl("circle", { cx: axisX, cy: altY(v.alt), r: 5, fill: c }, g);
      svgText(g, 590, y + 5, v.name, { "font-size": 18, "font-weight": 500 });
      svgText(g, 775, y + 5, `${fmt(v.alt)} m`, { "text-anchor": "end", "font-size": 15, fill: muted });
      svgEl("rect", { x: barX, y: y - 10, width: w, height: 20, rx: 3, fill: c }, g);
      svgText(g, barX + w + 8, y + 5, v.per.toFixed(1), { "font-size": 16, "font-weight": 500 });
      return { v, y };
    });

    // the line at 2,000 m, between the last row above it and the first row below it
    const k = rows.findIndex(r => r.v.alt < 2000), lineY = (rows[k - 1].y + rows[k].y) / 2, dash = { stroke: red, "stroke-dasharray": "6 5", "stroke-width": 2 };
    svgEl("line", { x1: axisX, x2: 580, y1: altY(2000), y2: lineY, ...dash }, svg);
    svgEl("line", { x1: 580, x2: barX + barW + 4, y1: lineY, y2: lineY, ...dash }, svg);
    svgText(svg, barX + barW + 12, lineY + 6, "2,000 m", { "font-size": 18, "font-weight": 700, fill: red });

    const chaupal = rows.find(r => r.v.name === "Chaupal");
    svgEl("rect", { x: 578, y: chaupal.y - 16, width: barW + 230, height: 32, rx: 6, fill: "none", stroke: red, "stroke-width": 2 }, svg);
    svgText(svg, barX + 60, chaupal.y + 5, "Chaupal is high, but it keeps few animals", { "font-size": 16, "font-weight": 500, fill: red });

    // key for the colours of the river valleys
    svgText(svg, 590, 12, "River valley", { "font-size": 15, "font-weight": 500, fill: muted });
    [["Ravi", "Ravi"], ["Sutlej", "Sutlej"], ["Chenab", "Chenab"], ["Beas", "Beas"], ["Yamuna", "Yamuna"], ["", "Other"]].forEach(([key, label], i) => {
      const x = 700 + i * 92;
      svgEl("rect", { x, y: 1, width: 14, height: 14, rx: 2, fill: colour[key] }, svg);
      svgText(svg, x + 20, 13, label, { "font-size": 15, fill: muted });
    });
  },
};
