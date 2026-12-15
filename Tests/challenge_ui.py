"""Troubleshoot in a fresh Chrome context via visible controls only.

    python Tests/challenge_ui.py [path/to/Throughput.html | https://...] [screenshots]

Requires Playwright for Python and Google Chrome.
"""
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright

from factory_ui import DEFAULT_GAME, cell


def play(browser, url, shots):
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    page.set_default_timeout(8000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    floor = page.locator('#world')
    heading = page.locator('#mission h1')
    detail = page.locator('#detail')
    dialog = page.locator('#pop')

    def photo(name):
        if shots:
            shots.mkdir(exist_ok=True, parents=True)
            page.mouse.move(8, 8)
            page.screenshot(path=shots / (name + '.png'))

    def tile(x, y):
        floor.click(position=cell(page, x, y))

    def switch():
        page.locator('#scenario').click()
        dialog.locator('[data-act="switch"]').click()
        expect(dialog).to_be_hidden()

    page.goto(url)
    page.evaluate('document.fonts.ready')
    expect(heading).to_have_text('First shipment')
    # Make a durable edit without starting shipments in the other save.
    page.locator('[data-tool="cool"]').click()
    tile(4, 6)
    expect(page.locator('#cash')).to_have_text('600')
    switch()
    expect(heading).to_have_text('Traffic jam')
    expect(page.locator('#count')).to_have_text('2/9')
    photo('01-challenge')

    page.locator('#mission').click()
    dialog.locator('summary').click()
    expect(dialog).to_contain_text('B2 foundry')
    dialog.locator('[data-act="stats"]').click()
    dialog.locator('[data-act="flow"]').click()
    tile(9, 5)
    expect(detail).to_contain_text('Waiting')
    expect(detail).to_contain_text('Needs token input')
    detail.locator('[data-act="inspect"]').click()
    tile(5, 2)
    rule = detail.locator('#rule')
    expect(rule).to_have_value('3')
    rule.select_option(label='Balance open exits')
    expect(rule).to_have_value('0')
    photo('02-router')

    # The challenge and its selected sector must survive a page reload.
    page.locator('#nav [data-act="map"]').click()
    dialog.locator('[data-sector="1,0"]').click()
    page.reload()
    page.evaluate('document.fonts.ready')
    expect(heading).to_have_text('Traffic jam')
    tile(6, 4)
    expect(detail.locator('h2')).to_have_text('Belt')
    for _ in range(2):
        detail.locator('[data-act="rotate"]').click()
    photo('03-belt')
    page.locator('[data-speed="4"]').click()
    expect(dialog.locator('h2')).to_have_text('Production restored', timeout=20000)
    expect(dialog).to_contain_text('Active sectors')
    photo('04-restored')
    dialog.locator('[data-act="switch"]').click()
    expect(heading).to_have_text('First shipment')
    expect(page.locator('#cash')).to_have_text('600')
    switch()
    expect(heading).to_have_text('Deep orbit 1')
    expect(page.locator('#count')).to_have_text('2/9')
    assert not errors, errors
    print('Troubleshoot passed, including reload, victory and separate saves.')


if __name__ == '__main__':
    game = sys.argv[1] if len(sys.argv) > 1 else str(DEFAULT_GAME)
    url = game if game.startswith(('https://', 'http://', 'file:')) else Path(game).resolve().as_uri()
    screenshots = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', headless=True)
        try:
            play(chrome, url, screenshots)
        finally:
            chrome.close()
