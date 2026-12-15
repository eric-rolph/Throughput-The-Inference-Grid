"""Play all eight network jobs using the visible controls in Chrome.

    python Tests/network_ui.py [index.html | standalone.html | URL] [screenshot_directory]

Requires Google Chrome and the Python Playwright package. Each run uses a
fresh browser context. The only speed changes come from the game's buttons.
"""
from pathlib import Path
import re
import sys

from playwright.sync_api import expect, sync_playwright


DEFAULT_GAME = Path(__file__).resolve().parents[1] / 'dist' / 'index.html'


def fiber(a, b):
    return f'{min(a, b)}-{max(a, b)}'


def campaign(page, url, shots=None):
    errors = []

    def report_error(exc):
        errors.append(str(exc))
        if len(errors) <= 3:
            print(exc.stack, file=sys.stderr, flush=True)

    page.on('pageerror', report_error)
    page.set_default_timeout(6000)
    page.goto(url)
    page.evaluate('document.fonts.ready')
    inspect = page.locator('#inspect')
    modal = page.locator('dialog[open]')
    job = page.locator('#job')

    def photo(name):
        if shots:
            shots.mkdir(exist_ok=True, parents=True)
            page.screenshot(path=shots / f'{name}.png')

    def tool(name):
        button = page.locator(f'#bench [data-tool="{name}"]')
        if button.get_attribute('aria-pressed') != 'true':
            button.click()

    def device(uid):
        return page.locator(f'#floor [data-uid="{uid}"]')

    def cable(uid):
        return page.locator(f'#wireStats button[data-wire="{uid}"]')

    def install(name, x, y):
        tool(name)
        slot = page.locator(f'#floor [data-cell="{x},{y}"]')
        slot.click()
        expect(slot).to_have_attribute('data-uid', re.compile(r'^\d+$'))
        return int(slot.get_attribute('data-uid'))

    def patch(a, *others):
        for b in others:
            tool('patch')
            # Installing a network device already selects it as the first end.
            if 'chosen' not in device(a).get_attribute('class').split():
                device(a).click()
            device(b).click()
            expect(cable(fiber(a, b))).to_be_attached()

    def configure(uid, option):
        tool('inspect')
        target = cable(uid) if isinstance(uid, str) else device(uid)
        target.click()
        expect(inspect).to_be_visible()
        inspect.locator(option).click()
        if inspect.is_visible():
            inspect.locator('[data-action="closeDetail"]').click()
            expect(inspect).to_be_hidden()

    def upgrade(*parts):
        for part in parts:
            before = page.locator('#credits').inner_text()
            configure(part, '[data-action="upgrade"]')
            expect(page.locator('#credits')).not_to_have_text(before)

    def speed(n):
        page.locator(f'[data-speed="{n}"]').click()

    def complete(name, drill=False):
        expect(job).to_have_text(name)
        speed(4)
        if drill:
            start = page.locator('#test')
            expect(start).to_be_enabled(timeout=18000)
            start.click()
            expect(page.locator('#criteria')).to_contain_text('offline')
            if name == 'Fiber cut':
                # Reload once mid-test and check the same link is still down.
                speed(0)
                outage = page.locator('#criteria').inner_text()
                page.reload()
                expect(job).to_have_text(name)
                expect(page.locator('#criteria')).to_have_text(outage, use_inner_text=True)
                speed(4)
        photo(name.lower().replace(' ', '-'))
        expect(modal).to_be_visible(timeout=22000)
        next_job = modal.locator('[data-action="next"]')
        expect(next_job).to_be_enabled()
        sla = page.locator('#sla').inner_text()
        assert float(sla.rstrip('%')) >= (95 if name == 'First light' else 97), sla
        print(name, 'cleared', sla, 'on time', flush=True)
        if name == 'Final cutover':
            photo('victory')
        next_job.click()
        expect(modal).to_be_hidden()
        expect(job).not_to_have_text(name)
        # Plan the next build without risking a mission ending in mid-edit.
        speed(0)

    gateway, primary, web, ai = 1, 2, 3, 4
    expect(job).to_have_text('First light')
    photo('start')
    patch(primary, ai)
    complete('First light')

    ups = install('power', 0, 2)
    upgrade(fiber(gateway, primary), primary, web, ai)
    complete('Launch traffic')

    # Each rack has an independent path to the gateway during the cut.
    backup = install('switch', 2, 2)
    patch(backup, gateway, web, ai)
    upgrade(fiber(gateway, backup), backup)
    complete('Fiber cut', drill=True)

    install('cool', 6, 1)
    complete('Hot aisle')

    cache = install('cache', 4, 0)
    patch(cache, primary, backup)
    upgrade(gateway, cache, fiber(primary, cache), fiber(backup, cache),
            fiber(primary, web), fiber(backup, web))
    complete('Cache rush')

    replica = install('gpu', 5, 1)
    patch(replica, primary, backup)
    upgrade(replica, ups)
    complete('Rolling update', drill=True)

    page.locator('[data-action="expand"]').click()
    expect(page.locator('#floor [data-cell="0,3"]')).to_be_visible()
    for rack in (ai, replica):
        configure(rack, '[data-mode="eco"]')
    complete('Power ceiling')

    for rack in (ai, replica):
        configure(rack, '[data-mode="normal"]')
    upgrade(primary, backup, fiber(gateway, primary), fiber(gateway, backup), web)
    complete('Final cutover', drill=True)
    expect(job).to_have_text('On call 1')
    photo('on-call')
    assert not errors, errors
    print('Network campaign passed', flush=True)


if __name__ == '__main__':
    game = sys.argv[1] if len(sys.argv) > 1 else str(DEFAULT_GAME)
    if not game.startswith(('https://', 'http://')):
        game = Path(game).resolve().as_uri()
    screenshots = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        page = browser.new_page(viewport={'width': 1600, 'height': 1000})
        try:
            campaign(page, game, screenshots)
        except Exception:
            if screenshots:
                screenshots.mkdir(exist_ok=True, parents=True)
                page.screenshot(path=screenshots / 'failure.png')
            print(page.locator('body').inner_text()[-1200:], file=sys.stderr)
            raise
        finally:
            browser.close()
