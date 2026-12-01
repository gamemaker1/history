/* Start: scale the stage, open the slide in the address (#n), and draw it when the fonts are ready. */
fit();
addEventListener("resize", fit);
cur = Math.max(0, Math.min(slides.length - 1, (parseInt(location.hash.slice(1), 10) || 1) - 1));
slides[cur].classList.add("active");
(document.fonts?.ready ?? Promise.resolve()).then(() => {
  VISUALS[slides[cur].id]?.enter?.(slides[cur]);
  updateChrome();
});
window.deck = { go, next, prev };
