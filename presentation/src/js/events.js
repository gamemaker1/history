/* Political events: cards above and below a time line from 1868 to 1968. */
// [year on the axis, year label, title, text, source page]
const EVENTS = [
  [1874, "1874", "Lease of the Pangi Pastures", "An attempt to lease the grazing grounds “provoked much opposition”, and the Raja abandoned it.", "Kupha:113"],
  [1881, "1881", "Two Sovereigns", "Gaddis fined in Kangra also paid “a similar penalty into the Chamba treasury”.", "1881:275"],
  [1948, "1948", "Merger into Himachal Pradesh", "The grazing tax was “taken over by the Government of India State Forest Department”.", "Newell:19"],
  [1953, "1953", "Settlement of Brahmaur Tahsil", "The Indian Union brought in “the idea of private property in land”.", "Newell:19"],
  [1958, "Late 1950s", "Sheep Disease", "Newell marks 1959-60 as “the year after the sheep were struck by disease”.", "Newell:38"],
  [1962, "No date", "Dispute between India and China", "Shipki La had been “open to all traders without passport”. Then the trade with Tibet stopped.", "Kanum:51"],
];
const EVENT_CARD_X = [20, 260, 570, 810, 1120, 1120];

VISUALS["s-events"] = {
  enter() {
    const svg = $("#events-svg"); clear(svg);
    const x = y => 60 + (y - 1868) / (1968 - 1868) * 1320, axisY = 320, cardW = 300, muted = css("--muted"), mark = css("--strong");

    svgEl("line", { x1: 40, x2: 1400, y1: axisY, y2: axisY, stroke: muted, "stroke-width": 3 }, svg);
    for (let y = 1870; y <= 1960; y += 10) {
      svgEl("line", { x1: x(y), x2: x(y), y1: axisY - 6, y2: axisY + 6, stroke: muted }, svg);
      svgText(svg, x(y), axisY + 30, y, { "text-anchor": "middle", "font-size": 16, fill: muted });
    }

    EVENTS.forEach(([year, label, title, text, page], i) => {
      const above = i % 2 === 0, cx = x(year), cardX = EVENT_CARD_X[i], elbowY = above ? axisY - 60 : axisY + 60;
      svgEl("circle", { cx, cy: axisY, r: 8, fill: mark }, svg);
      svgEl("path", { d: `M${cx},${axisY} L${cx},${elbowY} L${cardX + cardW / 2},${elbowY}`, stroke: mark, "stroke-width": 1.5, fill: "none" }, svg);
      const card = svgEl("foreignObject", { x: cardX, y: above ? elbowY - 190 : elbowY, width: cardW, height: 190 }, svg);
      card.innerHTML = `<div xmlns="http://www.w3.org/1999/xhtml" class="event" style="${above ? "bottom" : "top"}:0">
        <div class="yr">${label.toLowerCase()}</div><div class="ti">${title}</div><div class="q">${text}</div>
        <span class="cite page" data-k="${page}">${sourceLabel(page)}</span></div>`;
    });
  },
};
