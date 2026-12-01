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

// One colour for each river valley. The map, the river key and the altitude chart use the same colours.
const riverColours = () => ({
  Ravi: css("--blue"), Sutlej: css("--orange"), Chenab: css("--plum"), Beas: css("--aqua"), Yamuna: css("--ochre"), "": css("--faint"),
});

// "Brahmaur:55" becomes "Brahmaur survey, PDF p. 55".
const SOURCE_NAMES = { Brahmaur: "Brahmaur survey", Newell: "Newell", Rose: "Rose's Glossary, Vol. 2", 1881: "1881 census", Kupha: "Kupha survey" };
function sourceLabel(key) {
  const [src, page] = key.split(":");
  const name = SOURCE_NAMES[src] || (/^\d/.test(src) ? src : `${src} survey`);
  return `${name}, PDF p. ${page}`;
}
