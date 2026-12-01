/* Title slide: the elevation along the Gaddi route, with a flock that moves through the herding year. */
let titleFrame = 0;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// The position of the flock along the route (0 is Kangra, 1 is Lahaul) at time t of the year (0 to 1).
// January to March in Kangra, April up to Brahmaur, July over the pass, September back, October and November down.
function flockPosition(t, home) {
  const m = t * 12;
  if (m < 3) return 0;
  if (m < 4) return ease(m - 3) * home;
  if (m < 6) return home;
  if (m < 6.6) return home + ease((m - 6) / .6) * (1 - home);
  if (m < 8.2) return 1;
  if (m < 8.8) return 1 - ease((m - 8.2) / .6) * (1 - home);
  if (m < 9.4) return home;
  if (m < 11) return home - ease((m - 9.4) / 1.6) * home;
  return 0;
}
function flockPlace(m) {
  if (m < 3 || m >= 11) return "in the low hills of Kangra";
  if (m < 4) return "on the way up to Brahmaur";
  if (m < 6) return "at Brahmaur";
  if (m < 6.6) return "on the way over the pass into Lahaul";
  if (m < 8.2) return "on the summer pastures";
  if (m < 8.8) return "on the way back over the pass";
  if (m < 9.4) return "at Brahmaur";
  return "on the way down to Kangra";
}

VISUALS["s-title"] = {
  enter() {
    const svg = $("#title-profile"); clear(svg);
    const profile = D.map.profile, marks = D.map.marks, maxD = profile[profile.length - 1][0];
    const X = d => 40 + d / maxD * 1520, Y = e => 880 - e / 6000 * 205;
    const line = profile.map(([d, e]) => `${X(d).toFixed(1)},${Y(e).toFixed(1)}`).join(" L");
    const night = css("--night"), soft = css("--night-soft"), dim = css("--night-dim"), bg = css("--bg");
    const halo = { stroke: night, "stroke-width": 4, "paint-order": "stroke" };

    const grad = svgEl("linearGradient", { id: "profile-fill", x1: 0, y1: 0, x2: 0, y2: 1 }, svgEl("defs", {}, svg));
    svgEl("stop", { offset: 0, "stop-color": "#3c3836", "stop-opacity": .95 }, grad);
    svgEl("stop", { offset: 1, "stop-color": night }, grad);
    svgEl("path", { d: `M${X(0)},900 L${line} L${X(maxD)},900 Z`, fill: "url(#profile-fill)" }, svg);
    for (const e of [2000, 4000]) {
      svgEl("line", { x1: 40, x2: 1560, y1: Y(e), y2: Y(e), stroke: css("--offfg"), "stroke-dasharray": "3 6" }, svg);
      svgText(svg, 44, Y(e) - 5, `${fmt(e)} m`, { "font-size": 15, fill: dim });
    }
    svgEl("path", { d: `M${line}`, fill: "none", stroke: soft, "stroke-width": 2.2, "stroke-linejoin": "round" }, svg);

    for (const [name, d, e] of marks) {
      const peak = /Range/.test(name), x = X(d), y = Y(e);
      const anchor = name === "Kangra" ? "start" : name === "Keylong" ? "end" : "middle", dx = name === "Kangra" ? 8 : 0;
      const sub = peak ? `about ${fmt(Math.round(e / 100) * 100)} m` : name === "Kangra" ? "winter grazing" : name === "Keylong" ? "summer pastures" : "home village";
      svgEl("circle", { cx: x, cy: y, r: peak ? 3.5 : 5, fill: peak ? soft : bg }, svg);
      svgText(svg, x + dx, y - 30, name === "Keylong" ? "Lahaul (Keylong)" : name, { "text-anchor": anchor, "font-size": 17, "font-weight": 500, "font-style": peak ? "italic" : "normal", fill: bg, ...halo });
      svgText(svg, x + dx, y - 13, sub, { "text-anchor": anchor, "font-size": 15, fill: dim, ...halo });
    }

    const r = rng(4), flock = svgEl("g", {}, svg);
    const sheep = Array.from({ length: 13 }, () => ({
      el: svgEl("circle", { r: 3.6 + r() * 1.6, fill: bg, stroke: night, "stroke-width": 1.2 }, flock), lag: r() * .018, dy: -6 - r() * 10, dx: (r() - .5) * 18,
    }));
    const caption = svgText(svg, 1560, 858, "", { "text-anchor": "end", "font-size": 18, "font-weight": 500, fill: soft, ...halo });
    const home = marks.find(m => m[0] === "Brahmaur")[1] / maxD;
    const elevationAt = d => {
      const i = profile.findIndex(p => p[0] >= d);
      if (i <= 0) return profile[0][1];
      const [d0, e0] = profile[i - 1], [d1, e1] = profile[i];
      return e0 + (e1 - e0) * (d - d0) / (d1 - d0 || 1);
    };
    const t0 = performance.now(), YEAR_MS = 22000;
    const frame = now => {
      const t = STATIC ? .42 : ((now - t0) / YEAR_MS) % 1;
      for (const s of sheep) {
        const d = flockPosition((t - s.lag + 1) % 1, home) * maxD;
        s.el.setAttribute("cx", X(d) + s.dx);
        s.el.setAttribute("cy", Y(elevationAt(d)) + s.dy);
      }
      caption.textContent = `In ${MONTHS[Math.floor(t * 12)]}, the flock is ${flockPlace(t * 12)}.`;
      if (!STATIC) titleFrame = requestAnimationFrame(frame);
    };
    cancelAnimationFrame(titleFrame);
    titleFrame = requestAnimationFrame(frame);
  },
  leave() { cancelAnimationFrame(titleFrame); },
};
