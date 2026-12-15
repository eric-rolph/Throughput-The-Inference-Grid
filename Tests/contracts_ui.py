"""Rehearse, build for and settle the opening shift in desktop and mobile Chrome.

    python Tests/contracts_ui.py [index.html | standalone.html | URL] [screenshots]

Requires Google Chrome and Playwright for Python. The two playthroughs use
fresh browser contexts and the game's own controls, including its rewind.
"""
from pathlib import Path
import re
import sys

from playwright.sync_api import expect, sync_playwright


DEFAULT_GAME = Path(__file__).resolve().parents[1] / 'dist' / 'index.html'


def shift(page, url, phone, shots):
    viewport = 'phone' if phone else 'desktop'
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.set_default_timeout(8000)
    modal = page.locator('#modal')
    market = page.locator('#modal.market')
    credits = page.locator('#credits')
    job = page.locator('#job')
    strip = page.locator('#shift')

    def photo(name):
        if shots:
            page.screenshot(path=shots / f'{viewport}-{name}.png')

    def press(selector):
        button = page.locator(selector)
        if phone:
            button.tap()
        else:
            button.click()

    def action(name):
        # Both the receipt and the automation page also have a footer
        # shortcut back to the board. Use the shared navigation tab.
        scope = 'nav ' if name == 'board' else ''
        press(f'#modal.market {scope}[data-market="{name}"]')

    def upgrade(selector):
        press(selector)
        press('#inspect [data-action="upgrade"]')
        press('#inspect [data-action="closeDetail"]')
        expect(page.locator('#inspect')).to_be_hidden()

    page.goto(url, timeout=30000)
    page.evaluate('document.fonts.ready')
    expect(job).to_have_text('First light')
    press('#floor [data-uid="2"]')
    press('#floor [data-uid="4"]')
    press('[data-speed="4"]')
    expect(modal.locator('[data-action="contracts"]')).to_be_visible(timeout=15000)
    press('#modal [data-action="contracts"]')
    expect(market).to_be_visible()
    expect(market).to_contain_text('Neon Arena')
    press('#modal.market [data-offer="batch"]')
    expect(market.locator('[data-offer][aria-pressed="true"]')).to_have_count(3)
    expect(market.locator('[data-program]')).to_have_count(8)
    photo('01-offers')
    action('rehearse')
    expect(market.locator('.forecast .result.batch .flag')).to_have_text('Missed')
    market.locator('.forecast').scroll_into_view_if_needed()
    photo('02-rehearsal')
    action('rules')
    press('#modal.market [data-rule="energy"]')
    expect(market.locator('[data-rule="energy"]')).to_have_attribute('aria-pressed', 'true')
    photo('03-rules')
    action('board')
    action('build')
    expect(modal).to_be_hidden()
    expect(strip).to_be_visible()

    # A rehearsal costs nothing. Add room for the deferred render jobs
    # alongside both real-time clients before signing the three contracts.
    expect(credits).to_have_text('400')
    press('#bench [data-tool="inspect"]')
    if phone:
        # At this scale the little fiber labels collapse into the gateway's
        # port list. Follow the same route a touch player would use.
        press('#floor [data-uid="1"]')
        upgrade('#inspect [data-focus="1-2"]')
    else:
        upgrade('#wireStats [data-wire="1-2"]')
    expect(credits).to_have_text('310')
    upgrade('#floor [data-uid="4"]')
    expect(credits).to_have_text('140')
    photo('04-prepared')
    press('#shift [data-action="contracts"]')
    action('start')
    expect(modal).to_be_hidden()
    press('[data-speed="4"]')
    expect(strip).to_contain_text('Neon Arena')
    # Record at least a second cue so rewinding is a real rollback.
    expect(strip.locator('.segments .past').first).to_be_attached(timeout=12000)
    photo('05-live')
    press('#shift [data-action="contracts"]')
    expect(market).to_be_visible()
    expect(market.locator('[data-rewind="1"]')).to_be_enabled()
    market.locator('[data-rewind="0"]').scroll_into_view_if_needed()
    photo('06-checkpoint')
    press('#modal.market [data-rewind="0"]')
    expect(modal).to_be_hidden()
    expect(page.locator('[data-speed="0"]')).to_have_class(re.compile(r'\bon\b'))
    expect(strip.locator('.segments .past')).to_have_count(0)
    expect(credits).to_have_text('140')
    press('[data-speed="4"]')
    receipt = market.locator('.receipt')
    expect(receipt).to_be_visible(timeout=30000)
    expect(receipt.locator('.result .pass')).to_have_count(3)
    expect(receipt.locator('.winnings strong')).to_have_text('+1,212 cr')
    photo('07-settlement')
    action('board')
    action('build')
    expect(modal).to_be_hidden()
    # 310 + 430 + 270 for the three clients plus the 20% bundle bonus.
    expect(credits).to_have_text(re.compile(r'1[,\s]?352'))
    press('#shift [data-market="leave"]')
    expect(job).to_have_text('Free build')
    if not phone:
        page.keyboard.press('c')
        expect(market).to_be_visible()
        expect(market.locator('[data-market="start"]')).to_be_visible()
    assert not errors, errors
    print(f'{viewport} rehearsal, upgrades, rewind and settlement passed with 1,352 credits', flush=True)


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
                    shift(page, game, phone, screenshots)
                except Exception:
                    if screenshots:
                        page.screenshot(path=screenshots / ('phone-failure.png' if phone else 'desktop-failure.png'))
                    print(page.locator('body').inner_text()[-1200:], file=sys.stderr)
                    raise
                finally:
                    context.close()
        finally:
            browser.close()
