/* Start: scale the stage, open the slide and step in the address (#n or #n.k), and draw it when the fonts are ready. */
fit();
addEventListener("resize", fit);
const [, startSlide = "1", startStep = "0"] = location.hash.match(/^#(\d+)(?:\.(\d+))?/) || [];
cur = Math.max(0, Math.min(slides.length - 1, +startSlide - 1));
slides[cur].classList.add("active");
(document.fonts?.ready ?? Promise.resolve()).then(() => {
  VISUALS[slides[cur].id]?.enter?.(slides[cur]);
  showStep(+startStep);
});
// The PDF export (presentation/export_pdf.py) reads the number of steps of each slide.
window.deck = { go, next, prev, stepsOf: i => stepsOf(slides[i]) };
