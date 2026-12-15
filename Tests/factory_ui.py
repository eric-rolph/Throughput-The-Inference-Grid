"""Exercise the factory through visible Chrome controls, with no save or clock injection.

    python Tests/factory_ui.py [path/to/Throughput.html] [screenshot_directory]

Requires the Python Playwright package and Google Chrome. Each run gets a
fresh browser context, so the player's factory and preferences are untouched.
"""
from pathlib import Path
import re
import sys

from playwright.sync_api import expect, sync_playwright


DEFAULT_GAME = Path(__file__).resolve().parents[1] / 'dist' / 'factory.html'


def open_factory(page, url):
    page.goto(url)
    # The combined offline edition opens on Data Center.
    if page.locator('#plant').count():
        page.locator('header [data-action="menu"]').click()
        page.locator('#factoryLink').click()
        page.locator('#world').wait_for()
    page.evaluate('document.fonts.ready')


def cell(page, x, y):
    """Match Deck.resize() at Fit sector zoom, relative to the visible canvas."""
    floor = page.locator('#world').bounding_box()
    goals = page.locator('#goals').bounding_box()
    head = page.locator('#head').bounding_box()
    tools = page.locator('#tools').bounding_box()
    w, h = floor['width'], floor['height']
    portrait = w < 740 or w / h < 1.15
    left = 8 if portrait else goals['x'] + goals['width'] + 12
    right = w - (8 if portrait else 68)
    top = goals['y'] + goals['height'] + 10 if portrait else head['y'] + head['height'] + 12
    bottom = tools['y'] - (48 if portrait else 38)
    # The deck contains 12 by 8 tiles plus the surrounding hull.
    scale = max(.22, min((right - left) / (12 * 100 + 95), (bottom - top) / (8 * 86.6 + 106)))
    return {
        'x': (left + right) / 2 + (x + .5 - 6) * scale * 100 - floor['x'],
        'y': (top + bottom) / 2 + (y + .5 - 4) * scale * 86.6 - floor['y'],
    }


def play(browser, game, shots):
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.set_default_timeout(6000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('requestfailed', lambda request: errors.append(f'{request.url[:100]} {request.failure}'))
    floor = page.locator('#world')
    dialog = page.locator('#pop')
    detail = page.locator('#detail')
    express = dialog.locator('[data-research="express"]')

    def photo(name):
        if shots:
            shots.mkdir(exist_ok=True, parents=True)
            page.locator('#brand').hover()
            page.screenshot(path=shots / f'{name}.png')

    def goal(name):
        expect(page.locator('#mission h1')).to_have_text(name, timeout=18000)
        print(name, flush=True)

    def tool(name):
        slot = page.locator(f'#build [data-tool="{name}"]')
        if slot.get_attribute('aria-pressed') != 'true':
            slot.click()
        expect(slot).to_have_attribute('aria-pressed', 'true')

    def tile(x, y):
        floor.click(position=cell(page, x, y))

    def inspect(x, y, name):
        tool('inspect')
        tile(x, y)
        expect(detail.locator('h2')).to_have_text(name)

    def close_detail():
        detail.get_by_role('button', name='Close').click()
        expect(detail).to_be_hidden()

    def open_panel(action, title):
        page.locator(f'#system [data-act="{action}"], #nav [data-act="{action}"]').click()
        expect(dialog.locator('h2')).to_have_text(title)

    def close_panel():
        dialog.get_by_role('button', name='Close', exact=True).click()
        expect(dialog).to_be_hidden()

    open_factory(page, game if isinstance(game, str) else game.as_uri())
    goal('First shipment')
    photo('01-start')
    expect(page.locator('#rpm')).to_have_text(re.compile(r'^0\s*/min'))

    # Drag the last belt into the dock. Wait for actual deliveries at normal speed.
    tool('belt')
    floor.hover(position=cell(page, 6, 2))
    page.mouse.down()
    floor.hover(position=cell(page, 10, 2))
    page.mouse.up()
    expect(page.locator('#rpm')).to_have_text(re.compile(r'^[1-9]\d*\s*/min'))
    page.locator('[data-speed="4"]').click()
    goal('Model training')
    tool('gpu')
    tile(7, 2)
    goal('Parallel lines')
    expect(page.locator('#chips')).to_have_text('2')

    # Verify research changes the capacity of an existing conveyor.
    inspect(8, 2, 'Belt')
    expect(detail).to_contain_text('150 /min')
    close_detail()
    open_panel('tech', 'Research')
    express.click()
    expect(express).to_be_disabled()
    expect(express).to_contain_text('Installed')
    close_panel()
    expect(page.locator('#chips')).to_have_text('0')
    inspect(8, 2, 'Belt')
    expect(detail).to_contain_text('300 /min')
    close_detail()

    # Add an outlet to the blocked CPU. Products must flow down both lines.
    tool('hub')
    tile(6, 5)
    photo('02-two-lines')
    goal('Break the limit')
    page.locator('[data-speed="0"]').click()
    page.locator('#rate').click()
    for product in ('Tokens', 'Models'):
        row = dialog.locator('.read').filter(has_text=product)
        expect(row).to_contain_text(re.compile(r'[1-9]\d* total.*[1-9]\d*/min'))
    dialog.locator('[data-act="flow"]').click()
    expect(dialog).to_be_hidden()
    page.locator('#views [data-act="flow"].sel').click()

    # Upgrade while paused so a goal transition cannot hide a missing edit.
    for x, y, name in [(9, 5, 'Reactor'), (1, 5, 'Data tap'), (4, 5, 'CPU')]:
        inspect(x, y, name)
        detail.locator('[data-act="upgrade"]').click()
        expect(detail.locator('h2')).to_have_text(name + ' II')
        close_detail()
    power = page.locator('#power').inner_text()
    page.locator('[data-speed="4"]').click()
    goal('New frontier')
    photo('03-upgrades')

    open_panel('menu', 'Options')
    expect(dialog).to_contain_text('saves automatically')
    dialog.locator('#muted').check()
    dialog.locator('[data-act="new"]').click()
    dialog.get_by_role('button', name='Cancel').click()
    dialog.get_by_role('button', name='Resume building').click()

    # Load the same save under a different viewport and verify the actual build.
    page.set_viewport_size({'width': 1280, 'height': 720})
    page.reload()
    page.evaluate('document.fonts.ready')
    goal('New frontier')
    expect(page.locator('#power')).to_have_text(power)
    inspect(4, 5, 'CPU II')
    close_detail()
    open_panel('tech', 'Research')
    expect(express).to_be_disabled()
    expect(express).to_contain_text('Installed')
    close_panel()
    open_panel('menu', 'Options')
    expect(dialog.locator('#muted')).to_be_checked()
    dialog.get_by_role('button', name='How to play').click()
    expect(dialog.locator('h2')).to_have_text('Factory guide')
    page.keyboard.press('Escape')
    expect(dialog).to_be_hidden()
    open_panel('map', 'Sector map')
    dialog.locator('[data-sector="1,0"]').click()
    expect(page.locator('#count')).to_have_text('2/9')
    photo('04-expansion')
    open_panel('map', 'Sector map')
    dialog.locator('[data-sector="0,0"]').click()
    inspect(6, 5, 'Dock')
    expect(detail).to_contain_text('Shipping')
    # A restored status alone could be stale. Watch the dock unload again.
    shipped = detail.locator('#values .line').filter(has_text='Shipped').locator('b')
    before = shipped.inner_text()
    expect(shipped).not_to_have_text(before)
    assert int(shipped.inner_text().replace(',', '')) > int(before.replace(',', '')) > 0
    close_detail()
    assert not errors, errors
    print('Factory UI passed', flush=True)


if __name__ == '__main__':
    index = DEFAULT_GAME
    if len(sys.argv) > 1:
        index = sys.argv[1] if sys.argv[1].startswith(('https://', 'http://')) else Path(sys.argv[1]).resolve()
    screenshots = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', headless=True)
        try:
            play(chrome, index, screenshots)
        finally:
            chrome.close()
