"""Complete the first research production line using visible Chrome controls.

    python Tests/research_ui.py [index.html | standalone.html | URL] [screenshots]

Requires Playwright for Python and Google Chrome. Each viewport gets a new
browser context. No saves, inventory or simulation time are injected.
"""
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright


DEFAULT_GAME = Path(__file__).resolve().parents[1] / 'dist' / 'index.html'


def production(page, url, phone, shots):
    viewport = 'phone' if phone else 'desktop'
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.set_default_timeout(7000)
    modal = page.locator('#modal')
    job = page.locator('#job')
    credits = page.locator('#credits')
    chips = page.locator('#tech .chips')

    def photo(name):
        if shots:
            page.screenshot(path=shots / f'{viewport}-{name}.png')

    def press(selector):
        control = page.locator(selector)
        if phone:
            control.tap()
        else:
            control.click()

    def rack(uid):
        press(f'#floor [data-uid="{uid}"]')

    def configure(uid, setting):
        rack(uid)
        press(f'#inspect [{setting}]')
        press('#inspect [data-action="closeDetail"]')

    def place(project, bay):
        press(f'#modal [data-buy="{project}"]')
        expect(modal).to_be_hidden()
        cell = f'#floor [data-cell="{bay}"]'
        press(cell)
        # Newly installed hardware is already selected for patching.
        uid = int(page.locator(cell).get_attribute('data-uid'))
        rack(2)
        expect(page.locator(f'#wireStats [data-wire="2-{uid}"]')).to_be_attached()

    page.goto(url)
    page.evaluate('document.fonts.ready')
    expect(job).to_have_text('First light')
    rack(2)
    rack(4)
    press('[data-speed="4"]')
    expect(modal.locator('.prizeList')).to_be_visible(timeout=15000)
    press('#modal .prizeList [data-tech="capture"]')
    expect(modal.locator('.labTitle .chips')).to_have_text('2')
    photo('01-grant')
    place('capture', '1,0')
    expect(job).to_have_text('Free build')

    # Three production machines need six switch ports and exactly 14 kW
    # with the GPU in Eco mode. The first order leaves 400 credits for this.
    configure(4, 'data-mode="eco"')
    configure(2, 'data-action="upgrade"')
    expect(credits).to_have_text('230')
    expect(chips).to_have_text('1', timeout=15000)
    press('#tech')
    place('trainer', '3,0')
    expect(chips).to_have_text('1', timeout=15000)
    press('[data-speed="1"]')
    press('#tech')
    place('registry', '4,1')
    expect(credits).to_have_text('0')
    expect(page.locator('#watts')).to_have_text('14 / 14 kW')

    # Wait for a sellable batch on the floor before opening the research tree.
    # The phone layout has a compact production counter and a quick sale button.
    sale = '#shipMobile' if phone else '#discovery [data-action="ship"]'
    expect(page.locator(sale)).to_be_visible(timeout=15000)
    expect(page.locator(sale)).to_contain_text('60')
    ship = '#modal [data-action="ship"]' if phone else sale
    if phone:
        press('#tech')
    expect(page.locator(ship)).to_contain_text('60')
    page.locator(ship).scroll_into_view_if_needed()
    photo('02-release')
    page.reload()
    expect(job).to_have_text('Free build')
    press('[data-speed="0"]')
    expect(credits).to_have_text('0')
    if phone:
        press('#tech')
    expect(page.locator(ship)).to_contain_text('60')
    press(ship)
    expect(page.locator(ship)).to_have_count(0)
    expect(credits).to_have_text('60')
    if phone:
        press('#modal [data-action="close"]')
    press('#advanceBuild [data-action="next"]')
    expect(job).to_have_text('Launch traffic')
    expect(credits).to_have_text('900')
    photo('03-next-order')
    assert not errors, errors
    print(f'{viewport} research, reload, release sale and next order passed', flush=True)


if __name__ == '__main__':
    game = sys.argv[1] if len(sys.argv) > 1 else str(DEFAULT_GAME)
    if not game.startswith(('https://', 'http://', 'file:')):
        game = Path(game).resolve().as_uri()
    screenshots = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None
    if screenshots:
        screenshots.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        try:
            for phone, width, height in [(False, 1440, 900), (True, 390, 844)]:
                context = browser.new_context(
                    viewport={'width': width, 'height': height}, is_mobile=phone, has_touch=phone,
                )
                page = context.new_page()
                try:
                    production(page, game, phone, screenshots)
                except Exception:
                    if screenshots:
                        page.screenshot(path=screenshots / 'failure.png')
                    print(page.locator('body').inner_text()[-900:], file=sys.stderr)
                    raise
                finally:
                    context.close()
        finally:
            browser.close()
