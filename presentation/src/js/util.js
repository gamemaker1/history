/* Shared helpers. The build joins every file in js/ into one function
   scope, so these names are visible to the other files. */
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const fmt = n => n.toLocaleString("en-IN");

// ?static in the address stops all motion, for screenshots and print.
const STATIC = new URLSearchParams(location.search).has("static");
if (STATIC) document.documentElement.classList.add("static");

// Each visual registers itself here under the id of its slide: VISUALS["s-map"] = { enter, leave }.
const VISUALS = {};

/* SVG */
const SVG_NS = "http://www.w3.org/2000/svg";
function svgEl(tag, attrs = {}, parent) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(el);
  return el;
}
function svgText(parent, x, y, text, attrs = {}) {
  const el = svgEl("text", { x, y, ...attrs }, parent);
  el.textContent = text;
  return el;
}
function clear(el) { el.replaceChildren(); }

// A seeded random number generator, so that each drawing is the same on every visit.
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// The main point of a chart is in the focus colour, and the context is grey.
const focusColour = () => css("--focus");

// One colour for each river valley. The map, the river key and the altitude chart use the same colours.
const riverColours = () => ({
  Ravi: css("--ravi"), Beas: css("--beas"), Sutlej: css("--sutlej"), Chenab: css("--chenab"), Yamuna: css("--yamuna"), "": css("--faint"),
});

// "Brahmaur:55" becomes "Brahmaur survey, PDF p. 55".
const SOURCE_NAMES = {
  Newell: "Newell", Rose: "Rose's Glossary, Vol. 2", "Rose Vol1": "Rose's Glossary, Vol. 1", "Rose Vol3": "Rose's Glossary, Vol. 3",
  1881: "1881 census", 1931: "1931 census", Mahasu: "Mahasu handbook", Simla: "Simla handbook", Weaving: "weaving survey",
};
function sourceLabel(key) {
  const [src, page] = key.split(":");
  const name = SOURCE_NAMES[src] || (/^\d/.test(src) ? src : `${src} survey`);
  return `${name}, PDF p. ${page}`;
}

// The groups of claims in the graph, in the order of LAYERS in build_deck.py: [key, name, period, colour, first year, last year].
// Four of them are the conjunctures in section 6.1 of the essay. These are the grazing fee of the Raja,
// the permits of the Forest Department, the Tibet trade and the roads. The herding cycle is the longue durée. The ownership of the
// flocks and the two treasuries of 1881 are groups of claims in the graph, but not conjunctures of the essay.
const CONJ_INFO = [
  ["cycle", "Herding cycle", "the longue durée", "--c-cycle"],
  ["standing", "Ownership of the flocks", "1881 to 1961", "--c-ownership"],
  ["two_sovereigns", "Two treasuries, 1881", "1881", "--c-sovereigns"],
  ["princely_pastures", "The grazing fee of the Raja", "to 1948", "--c-rulers", 1870, 1948],
  ["forest_department", "The permits of the Forest Department", "1948 to 1961", "--c-forest", 1948, 1961],
  ["roads_and_wages", "The roads", "the 1950s to 1961", "--c-roads", 1950, 1961],
  ["trade_and_credit", "The Tibet trade, and credit", "to the dispute with China", "--c-trade", 1870, 1961],
];
const conjColour = k => css(CONJ_INFO[k][3]);
