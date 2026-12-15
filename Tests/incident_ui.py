"""Exercise all three incidents, request tracing, and the independent campaign save.

Run with Python Playwright and Chrome. Optional argument is an HTML path or URL.
"""
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright

from network_ui import DEFAULT_GAME


def run(page, game):
    page.set_default_timeout(7000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(game)
    page.evaluate('document.fonts.ready')

    def device(uid):
        return page.locator(f'[data-uid="{uid}"]')

    def action(name):
        page.locator(f'[data-action="{name}"]:visible').first.click()

    def configure(uid, selector):
        page.locator('[data-tool="inspect"]').click()
        device(uid).click()
        page.locator('#inspect').locator(selector).click()
        action('closeDetail')

    def resolve():
        page.locator('[data-speed="4"]').click()
        expect(page.locator('dialog[open] h2')).to_have_text('Incident resolved', timeout=16000)
        print(page.locator('#job').text_content(), 'restored', flush=True)

    # Leave a visible change in the campaign before entering the incident save.
    page.locator('[data-tool="power"]').click()
    page.locator('[data-cell="1,2"]').click()
    action('hunt')
    page.locator('[data-round="0"]').click()
    action('probe')
    expect(page.locator('#pathView')).to_contain_text('GW-01')
    action('channel')
    expect(page.locator('#pathView')).to_contain_text('No live route')
    action('probe')
    page.locator('[data-tool="patch"]').click()
    device(1).drag_to(device(5))
    expect(page.locator('[data-wire="1-5"]')).to_be_attached()
    page.reload()
    expect(page.locator('[data-wire="1-5"]')).to_be_attached()
    configure(4, '[data-action="off"]')
    resolve()
    page.locator('[data-round="1"]').click()
    configure(1, '[data-dispatch="least"]')
    configure(7, '[data-mode="normal"]')
    resolve()
    page.locator('[data-round="2"]').click()
    configure(9, '[data-action="off"]')
    configure(8, '[data-action="off"]')
    expect(page.locator('#criteria')).to_contain_text('Power exceeds supply')
    configure(7, '[data-mode="normal"]')
    resolve()
    action('campaign')
    expect(page.locator('#job')).to_have_text('First light')
    expect(page.locator('[data-cell="1,2"]')).to_have_attribute('data-uid', '5')
    assert not errors, errors
    print('Fault hunt passed', flush=True)


if __name__ == '__main__':
    game = sys.argv[1] if len(sys.argv) > 1 else str(DEFAULT_GAME)
    if not game.startswith(('https://', 'http://')):
        game = Path(game).resolve().as_uri()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        try:
            run(browser.new_page(viewport={'width': 1440, 'height': 900}), game)
        finally:
            browser.close()
