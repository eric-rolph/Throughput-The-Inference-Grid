"""Optional orbital edition UI acceptance test. Requires Python Playwright and Chrome.
Uses visible buttons and keyboard controls, with no simulation or time overrides.
"""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
INDEX = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / 'dist/orbital/index.html'
SHOTS = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None

# Same campaign decisions as orbit.test.cjs. A number selects a build tool.
# An asterisk clicks an existing unit (or the new one) and upgrades it.
ROUTE = [
    ('threads', '*25 *44'),
    ('express', '734 *03 *32 *24'),
    ('grant', '255 *55 354 *54'),
    ('helium', '745 504 *65 153 *53'),
    ('turbo', '447 257 *57 346 *46 756 *04'),
    (None, '237 *37 736 505 *47'),
]


def play(browser):
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.set_default_timeout(4500)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(INDEX.as_uri())
    page.evaluate('document.fonts.ready')
    page.locator('#sound').click()

    def click(selector):
        page.locator(selector).first.click()

    def photo(name):
        if SHOTS:
            SHOTS.mkdir(exist_ok=True, parents=True)
            page.mouse.move(0, 0)
            page.wait_for_timeout(300)
            page.screenshot(path=SHOTS / (name+'.png'))

    def tile(x, y):
        p = page.locator('#mission').bounding_box()
        top = page.locator('#top').bounding_box()['height'] + 8
        bottom = page.locator('#bottom').bounding_box()['y'] - 5
        left = p['x'] + p['width'] + 6
        scale = min((1440 - left - 68) / 928, (bottom - top) / 526)
        page.keyboard.down('Shift')
        page.mouse.click((1440+left-68)/2+(x-y)*50*scale, (top+bottom)/2-4+(x+y-8)*25*scale)
        page.keyboard.up('Shift')

    photo('start')
    tile(5, 5)
    page.mouse.click(844, 428)
    expect(page.locator('#reading')).to_contain_text('F6')
    click('[data-action="move"]')
    tile(5, 4)
    page.keyboard.press('Control+z')
    page.keyboard.press('Control+z')
    expect(page.locator('#stat0')).to_have_text('1,100')
    for index, (perk, actions) in enumerate(ROUTE):
        for action in actions.split():
            key, x, y = action
            click('.edit [data-action="clear"]')
            if key != '*':
                page.keyboard.press(key)
            tile(int(x), int(y))
            if key == '*':
                click('[data-action="upgrade"]')
                click('.edit [data-action="clear"]')
        photo('plan'+str(index+1))
        click('#launch')
        click('#speed')
        click('#speed')
        click('#boost')
        if index == 0:
            click('#pause')
            page.reload()
            expect(page.locator('#pause')).to_have_text('Resume')
            click('#pause')
            click('#speed')
            click('#speed')
        for _ in range(3):
            page.wait_for_selector('dialog[open],#boost:enabled', timeout=12000)
            if page.locator('dialog').is_visible():
                break
            click('#boost')
            if index == 5:
                photo('nimbus')
        page.wait_for_selector('dialog[open]', timeout=12000)
        print(page.locator('dialog').inner_text()[:125].replace('\n', ' '), flush=True)
        photo('result'+str(index+1))
        if perk:
            click('[data-perk="'+perk+'"]')
        else:
            expect(page.locator('dialog')).to_contain_text('Fleet home safe')
            click('[data-perk="grant"]')
            expect(page.locator('#title')).to_have_text('Orbit 7')
    assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', headless=True)
        play(chrome)
        chrome.close()
