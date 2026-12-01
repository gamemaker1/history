"""Export the deck to presentation/slides.pdf, one page for each slide and for each step of a stepped slide.

The script opens presentation/index.html in headless Chromium with Playwright. It takes an image of
each slide at twice the size of the stage, and it joins the images into one PDF. Build the deck first.
Run the script from the project folder:

    .venv/bin/python presentation/export_pdf.py
"""
import io
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

DECK = Path(__file__).resolve().parent
URL = (DECK / "index.html").as_uri()


def main():
    pages = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1600, "height": 900}, device_scale_factor=2)
        page.goto(URL + "?static#1")
        page.wait_for_timeout(1500)
        steps = page.evaluate("() => [...document.querySelectorAll('.slide')].map((_, i) => window.deck.stepsOf(i))")
        for n, last in enumerate(steps, 1):
            for k in range(last + 1):
                # a new address for each page, so that each slide starts again in its final state for that step
                page.goto(f"{URL}?static&page={n}.{k}#{n}.{k}")
                page.wait_for_timeout(900)
                pages.append(Image.open(io.BytesIO(page.screenshot())).convert("RGB"))
        browser.close()
    out = DECK / "slides.pdf"
    pages[0].save(out, save_all=True, append_images=pages[1:], resolution=200)
    print(f"wrote {out} ({len(pages)} pages)")


if __name__ == "__main__":
    main()
