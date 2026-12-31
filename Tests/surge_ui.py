"""Exercise Surge, save isolation and operator tools through visible controls."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect

url = sys.argv[1] if len(sys.argv) > 1 else str(Path(__file__).resolve().parents[1] / 'dist/index.html')
if not url.startswith(('https://', 'http://', 'file:')):
    url = Path(url).resolve().as_uri()
shots = Path(sys.argv[2]) if len(sys.argv) > 2 else None
if shots:
    shots.mkdir(parents=True, exist_ok=True)


def run(browser, width, height):
    phone = width < 600
    context = browser.new_context(viewport={'width': width, 'height': height}, has_touch=phone, is_mobile=phone)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(8000)

    def snap(name):
        if shots:
            page.screenshot(path=shots / f'{width}-{name}.png')
        assert not errors, errors
        assert page.locator("header").evaluate("h => h.scrollWidth <= h.clientWidth"), 'Header clipped'

    def press(selector):
        b = page.locator(selector)
        b.tap() if phone else b.click()

    def action(name):
        press(f'#modal [data-action="{name}"]')

    try:
        page.goto(url, timeout=30000)
        page.evaluate('document.fonts.ready')
        expect(page.locator('#job')).to_have_text('First light')
        snap('start')
        press('#floor [data-uid="2"]')
        snap('patch')
        press('#floor [data-uid="4"]')
        press('[data-speed="4"]')
        action('next')
        press('[data-speed="0"]')
        expect(page.locator('#job')).to_have_text('Launch traffic')
        snap('second')
        press('#dryRun')
        expect(page.locator('#modal')).to_contain_text('At risk')
        snap('forecast')
        press('#modal [data-focus="1-2"]')
        press('#inspect [data-action="upgrade"]')
        press('#inspect [data-action="closeDetail"]')
        before = page.locator('#credits').inner_text()
        press('#surgeButton')
        snap('surge')
        action('newSurge')
        expect(page.locator('#credits')).to_have_text('400')
        press('#wave [data-action="forecast"]')
        expect(page.locator('#modal')).to_contain_text('On track')
        press('#modal .cta[data-action="close"]')
        snap('build')
        rack = '#floor [data-uid="4"]'
        dest = '#floor [data-cell="4,2"]'
        if phone:
            press(rack)
            press('#inspect [data-action="move"]')
            press(dest)
        else:
            page.locator(rack).drag_to(page.locator(dest))
        expect(page.locator(dest)).to_have_attribute('data-uid', '4')
        expect(page.locator('#wireStats [data-wire="2-4"]')).to_be_attached()
        press('[data-tool="undo"]')
        expect(page.locator(rack)).to_have_attribute('data-cell', '5,2')
        press('#wave [data-action="launch"]')
        press('#wave [data-action="fire"]')
        press('[data-speed="0"]')
        snap('boost')
        page.reload()
        expect(page.locator('#wave [data-action="fire"]')).to_be_disabled()
        press('[data-speed="4"]')
        expect(page.locator('#modal [data-perk]')).to_have_count(3, timeout=15000)
        snap('draft')
        press('[data-perk="fiber"]')
        expect(page.locator('#wave')).to_contain_text('Rush hour')
        press('#surgeButton')
        action('campaign')
        expect(page.locator('#job')).to_have_text('Launch traffic')
        expect(page.locator('#credits')).to_have_text(before)
        press('#surgeButton')
        action('resumeSurge')
        expect(page.locator('#wave')).to_contain_text('Rush hour')
        press('[data-speed="4"]')
        press('#wave [data-action="launch"]')
        expect(page.locator('#modal [data-action="retrySurge"]')).to_be_visible(timeout=15000)
        snap('retry')
        action('retrySurge')
        expect(page.locator('#wave')).to_contain_text('Rush hour')
        press('#surgeButton')
        action('dailySurge')
        expect(page.locator('#wave')).to_contain_text('Daily')
        assert not errors, errors
        print(f'{width} passed', flush=True)
    except Exception:
        print(errors, ascii(page.locator('body').inner_text()[-1000:]), flush=True)
        if shots:
            page.screenshot(path=shots / f'{width}-failure.png')
        raise
    finally:
        context.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    for size in [(1440, 900), (390, 844)]:
        run(browser, *size)
    browser.close()
