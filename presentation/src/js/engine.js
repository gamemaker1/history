/* Slide engine: the current slide, navigation, scaling and the chrome. */
const stage = $("#stage");
const slides = $$(".slide");
// As in the Gondolin theme, the counter shows "n / N" in the main talk, where N excludes the title,
// and "Addendum k" in the appendix.
const isAppendix = el => el.dataset.section === "Appendix";
const MAIN_COUNT = slides.filter(s => !isAppendix(s)).length - 1;
let cur = 0;

function fit() {
  const s = Math.min(innerWidth / 1600, innerHeight / 900);
  const transform = `translate(${-800 * s}px, ${-450 * s}px) scale(${s})`;
  stage.style.transform = transform;
  $("#chrome").style.transform = transform;
}

function go(n, force = false) {
  n = Math.max(0, Math.min(slides.length - 1, n));
  if (n === cur && !force) return;
  const old = slides[cur];
  old.classList.remove("active");
  VISUALS[old.id]?.leave?.(old);
  cur = n;
  const el = slides[cur];
  el.classList.add("active");
  VISUALS[el.id]?.enter?.(el);
  updateChrome();
}
const next = () => go(cur + 1);
const prev = () => go(cur - 1);

function updateChrome() {
  const el = slides[cur];
  const section = (el.dataset.section || "").replace(/^\d+\s+/, "");
  const sub = el.dataset.title || "";
  document.body.classList.toggle("dark-slide", el.id === "s-title" || el.classList.contains("photo"));
  $("#headline .sec").textContent = section;
  $("#headline .sep").style.display = section && sub ? "" : "none";
  $("#headline .sub").textContent = section ? sub : "";
  $("#counter").textContent = cur === 0 ? "" : isAppendix(el) ? `Addendum ${cur - MAIN_COUNT}` : `${cur} / ${MAIN_COUNT}`;
  history.replaceState(null, "", `${location.search}#${cur + 1}`);
  if ($("#notes").classList.contains("open")) renderNotes();
  syncPresenter();
}
