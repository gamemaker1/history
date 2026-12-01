/* Photos, source pages, speaker notes, the overview, the presenter window and the keyboard. */

/* photos and their credits */
$$(".slide.photo").forEach(s => { $(".photo-bg", s).style.backgroundImage = `url(${D.photos[s.dataset.photo]})`; });
$$("img[data-photo]").forEach(img => { img.src = D.photos[img.dataset.photo]; });
$$("[data-credit]").forEach(c => {
  const m = D.credits[c.dataset.credit];
  // a short description of the photograph, then its credit
  if (m) c.textContent = `${m.desc ? m.desc + ". " : ""}Photograph by ${m.artist}, ${m.license}, from Wikimedia Commons.`;
});
$("#credit-list").innerHTML = Object.values(D.credits)
  .map(m => `<div>${m.title.replace(/\.(jpe?g|JPG)$/, "")}, by ${m.artist}. ${m.license}. <span class="url">${m.page}</span></div>`).join("");

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove("show"), 1600);
}
const toggle = id => $(id).classList.toggle("open");

/* source pages: a click on an underlined source opens its page image */
// The page image on the left, with the quoted words of the slide marked on it. On the right, the source and
// the paragraph of each quotation, with the quotation highlighted.
function openPage(key) {
  const src = D.pages[key];
  if (!src) { toast("The project has no scan of this source, so the deck has no image of the page."); return; }
  const box = $("#lightbox"), h = D.highlights[key] || { paras: [], boxes: [] };
  $("img", box).src = src;
  $(".cap", box).textContent = sourceLabel(key);
  $(".marks", box).innerHTML = h.boxes.map(([x0, y0, x1, y1]) =>
    `<i style="left:${x0 * 100}%;top:${y0 * 100}%;width:${(x1 - x0) * 100}%;height:${(y1 - y0) * 100}%"></i>`).join("");
  $(".paras", box).innerHTML = h.paras.length
    ? h.paras.map(t => `<p>${t}</p>`).join("") + (h.manual ? "<p class='ocr-note'>We typed this text from the scan. The marked words are the words that the slide uses.</p>"
       : "<p class='ocr-note'>We read this text from the scan by OCR and corrected the frequent errors. The marked words are the quotation as it is on the slide.</p>")
    : "<p class='muted'>The slide has no quotation from this page.</p>";
  box.classList.add("open");
  const first = $(".marks i", box), wrap = $(".pgwrap", box);
  wrap.scrollTop = 0;
  if (first) $("img", box).decode?.().then(() => { wrap.scrollTop = Math.max(0, first.offsetTop - wrap.clientHeight / 3); }).catch(() => {});
}
document.addEventListener("click", e => {
  const cite = e.target.closest(".cite.page");
  if (cite) openPage(cite.dataset.k);
  else if (e.target.closest("#lightbox")) $("#lightbox").classList.remove("open");
});

/* speaker notes and overview */
function notesHTML(el) {
  const notes = $("aside.notes", el);
  return `<h4>Slide ${cur + 1}, ${el.dataset.title || ""}</h4>${notes ? notes.innerHTML : "<p class='muted'>This slide has no notes.</p>"}`;
}
function renderNotes() { $("#notes .panel").innerHTML = notesHTML(slides[cur]); }
function showOverview() {
  const grid = $("#overview .grid");
  grid.innerHTML = slides.map((s, i) => `<div class="thumb ${i === cur ? "cur" : ""}" data-i="${i}">
    <div class="n">slide ${i + 1}</div><div class="t">${s.dataset.title || ""}</div><div class="s">${(s.dataset.section || "").toLowerCase()}</div></div>`).join("");
  $$(".thumb", grid).forEach(t => { t.onclick = () => { $("#overview").classList.remove("open"); go(+t.dataset.i); }; });
}

/* presenter window with the notes, the next slide and a timer */
let presenter = null, presenterStart = 0;
const PRESENTER_HTML = `<!doctype html><title>Presenter View</title><style>
  body { font-family: Alegreya, Georgia, serif; margin: 0; background: #fff8e7; color: #282828; display: grid; grid-template-rows: auto 1fr auto; height: 100vh }
  header { display: flex; justify-content: space-between; align-items: center; padding: 14px 22px; background: #201d1d; color: #fff8e7 }
  #clock { font: 500 34px/1 "Alegreya Sans", sans-serif } #pos { font-size: 18px }
  main { padding: 18px 26px; overflow: auto; font-size: 22px; line-height: 1.5 }
  main h4 { font-size: 14px; color: #7c6f64; margin: 0 0 8px } main ul { padding-left: 22px }
  footer { padding: 12px 22px; border-top: 1px solid #d8c7a1; font-size: 17px; color: #7c6f64; display: flex; justify-content: space-between }
  button { font: inherit; padding: 6px 16px; border-radius: 8px; border: 1px solid #d8c7a1; background: #f3e7c4; cursor: pointer }</style>
  <header><div id="pos"></div><div id="clock">00:00</div><div><button id="reset">Reset Timer</button></div></header>
  <main id="notes"></main><footer><div id="next"></div><div><button id="back">Back</button> <button id="fwd">Next</button></div></footer>`;
function openPresenter() {
  presenter = window.open("", "deck-presenter", "width=980,height=700");
  if (!presenter) { toast("Allow pop-up windows to open the presenter view."); return; }
  presenterStart = Date.now();
  presenter.document.write(PRESENTER_HTML);
  presenter.document.close();
  const d = presenter.document;
  d.getElementById("fwd").onclick = next;
  d.getElementById("back").onclick = prev;
  d.getElementById("reset").onclick = () => { presenterStart = Date.now(); };
  presenter.addEventListener("keydown", onKey);
  syncPresenter();
}
function syncPresenter() {
  if (!presenter || presenter.closed) return;
  const d = presenter.document, el = slides[cur], after = slides[cur + 1];
  d.getElementById("pos").textContent = `Slide ${cur + 1} of ${slides.length}${el.dataset.section ? `, ${el.dataset.section}` : ""}`;
  d.getElementById("notes").innerHTML = notesHTML(el);
  d.getElementById("next").textContent = after ? `Next slide: ${after.dataset.title}` : "This is the last slide.";
}
setInterval(() => {
  if (!presenter || presenter.closed) return;
  const s = Math.floor((Date.now() - presenterStart) / 1000);
  presenter.document.getElementById("clock").textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}, 500);

/* keyboard */
const KEYS = {
  ArrowRight: next, ArrowDown: next, " ": next, PageDown: next, Enter: next,
  ArrowLeft: prev, ArrowUp: prev, PageUp: prev, Backspace: prev,
  Home: () => go(0), End: () => go(slides.length - 1),
  n: () => { if (toggle("#notes")) renderNotes(); },
  o: () => { showOverview(); toggle("#overview"); },
  p: openPresenter,
  f: () => (document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.()),
  "?": () => toggle("#help"),
  Escape: () => $$(".overlay.open").forEach(o => o.classList.remove("open")),
};
function onKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const action = KEYS[e.key] || KEYS[e.key.toLowerCase()];
  if (!action) return;
  e.preventDefault();
  action();
}
document.addEventListener("keydown", onKey);

// The menu of the header: the sections, each with its slides. A click on an item opens that slide.
function buildSectionMenu() {
  const menu = $("#secmenu"), groups = new Map();
  slides.forEach((el, i) => {
    const name = el.dataset.section.replace(/^\w+\s+/, "");
    if (!name) return;
    if (!groups.has(name)) groups.set(name, []);
    if (!el.classList.contains("divider")) groups.get(name).push([i, el.dataset.title || ""]);
    else groups.get(name).first = i;
  });
  menu.innerHTML = [...groups].map(([name, items]) =>
    `<div class="grp"><a data-i="${items.first ?? items[0]?.[0] ?? 0}" class="sec-item">${name}</a>` +
    items.filter(([, t]) => t).map(([i, t]) => `<a data-i="${i}">${t}</a>`).join("") + "</div>").join("");
}
function toggleSectionMenu(open) {
  const menu = $("#secmenu"), on = open ?? !menu.classList.contains("open");
  if (on) $$("a", menu).forEach(a => a.classList.toggle("here", +a.dataset.i === cur));
  menu.classList.toggle("open", on);
}
document.addEventListener("click", e => {
  const item = e.target.closest("#secmenu a");
  if (item) { go(+item.dataset.i); toggleSectionMenu(false); return; }
  if (e.target.closest("#headline")) { toggleSectionMenu(); return; }
  if (!e.target.closest("#secmenu")) toggleSectionMenu(false);
});
document.addEventListener("keydown", e => { if (e.key === "Escape") toggleSectionMenu(false); });
buildSectionMenu();
