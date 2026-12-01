/* Slide engine: the current slide and step, navigation, scaling and the chrome.
   A visual with a "steps" count gets the arrow keys first: VISUALS[id].step(k) shows step k. */
const stage = $("#stage");
const slides = $$(".slide");
let cur = 0, step = 0;

// As in the Gondolin theme, the title and the dividers have no number. An appendix slide has the label "Addendum k".
const isAppendix = el => el.dataset.section.startsWith("A ");
const isNumbered = el => el.id !== "s-title" && !el.classList.contains("divider");
const [numberOf, MAIN_COUNT] = (() => {
  const map = new Map();
  let n = 0, k = 0;
  for (const s of slides) if (isNumbered(s)) map.set(s, isAppendix(s) ? `Addendum ${++k}` : ++n);
  return [map, n];
})();

const stepsOf = el => VISUALS[el.id]?.steps || 0;

function fit() {
  const s = Math.min(innerWidth / 1600, innerHeight / 900);
  const transform = `translate(${-800 * s}px, ${-450 * s}px) scale(${s})`;
  stage.style.transform = transform;
  $("#chrome").style.transform = transform;
}

function showStep(k) {
  step = Math.max(0, Math.min(stepsOf(slides[cur]), k));
  VISUALS[slides[cur].id]?.step?.(step);
  updateChrome();
}

function go(n, atStep = 0) {
  n = Math.max(0, Math.min(slides.length - 1, n));
  if (n !== cur) {
    const old = slides[cur], el = slides[n];
    // the new slide comes in from the side that the presenter moves towards
    stage.dataset.dir = n > cur ? "forward" : "back";
    old.classList.remove("active");
    VISUALS[old.id]?.leave?.(old);
    cur = n;
    el.classList.add("active");
    VISUALS[el.id]?.enter?.(el);
  }
  showStep(atStep);
}
const next = () => (step < stepsOf(slides[cur]) ? showStep(step + 1) : go(cur + 1));
const prev = () => (step > 0 ? showStep(step - 1) : go(cur - 1, stepsOf(slides[cur - 1] || slides[0])));

function updateChrome() {
  const el = slides[cur];
  const section = el.dataset.section.replace(/^\w+\s+/, "");
  const sub = el.dataset.title || "";
  const photo = el.classList.contains("photo");
  document.body.classList.toggle("photo-slide", photo);
  $("#headline .sec").textContent = section;
  $("#headline .sep").style.display = section && sub && !photo ? "" : "none";
  $("#headline .sub").textContent = section && !photo ? sub : "";
  const n = numberOf.get(el);
  $("#counter").textContent = n === undefined ? "" : typeof n === "number" ? `${n} / ${MAIN_COUNT}` : n;
  history.replaceState(null, "", `${location.search}#${cur + 1}${step ? "." + step : ""}`);
  if ($("#notes").classList.contains("open")) renderNotes();
  syncPresenter();
}
