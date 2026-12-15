"""Complete the campaign in Chrome using player controls, including cross-sector copies.

    python Tests/expansion_ui.py [path/to/Throughput.html] [screenshot_directory]
"""
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright
from factory_ui import DEFAULT_GAME, cell


def campaign(page, index, shots=None):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(6000)
    page.goto(index)
    page.evaluate('document.fonts.ready')
    floor = page.locator('#world')
    pop = page.locator('#pop')
    key = page.keyboard.press

    def photo(name):
        if shots:
            shots.mkdir(exist_ok=True, parents=True)
            page.screenshot(path=shots / f'{name}.png')

    def goal(title):
        expect(page.locator('#mission h1')).to_have_text(title, timeout=24000)
        print(title, page.locator('#rpm').inner_text(), 'exports', flush=True)

    def afford(stat, amount):
        # Wait for actual sales and order rewards as displayed on the HUD.
        page.wait_for_function(
            '([id, n]) => Number(document.getElementById(id).textContent.replaceAll(",", "")) >= n',
            arg=[stat, amount], timeout=30000)

    def tile(x, y):
        floor.click(position=cell(page, x, y))

    def drag(x, y, end_x, end_y):
        floor.hover(position=cell(page, x, y))
        page.mouse.down()
        floor.hover(position=cell(page, end_x, end_y))
        page.mouse.up()

    def place(tool, x, y):
        key(str(tool))
        tile(x, y)

    def upgrade(*tiles):
        for x, y in tiles:
            place(0, x, y)
            page.locator('#detail [data-act="upgrade"]').click()
            expect(page.locator('#detail h2')).to_contain_text('II')
            key('Escape')

    def research(*ids):
        key('t')
        for name in ids:
            choice = pop.locator(f'[data-research="{name}"]')
            choice.click()
            expect(choice).to_contain_text('Installed')
        key('Escape')

    def order(kind):
        key('o')
        pop.locator(f'[data-order="{kind}"]').click()
        expect(page.locator('#contract')).to_be_visible()

    def travel(sector):
        key('g')
        pop.locator(f'[data-sector="{sector}"]').click()
        expect(pop).to_be_hidden()

    def stamp():
        page.locator('#paste').click()
        tile(1, 0)
        place(0, 4, 2)
        expect(page.locator('#detail h2')).to_have_text('Foundry II')
        key('Escape')

    goal('First shipment')
    drag(6, 2, 10, 2)
    page.locator('[data-speed="4"]').click()
    goal('Model training')
    place(4, 5, 2)
    order(2)
    goal('Parallel lines')
    place(9, 6, 5)
    goal('Break the limit')
    upgrade((9, 5), (1, 2), (4, 2))
    goal('New frontier')
    afford('chips', 8)
    research('chips', 'grid', 'express')
    afford('cash', 1375)
    travel('1,0')
    # A router sends tokens straight to the GPU and down to the foundry.
    place(2, 1, 1)
    place(3, 2, 1)
    place(5, 3, 1)
    key('r')
    place(4, 4, 1)
    for _ in range(3):
        key('r')
    place(1, 3, 2)
    place(6, 4, 2)
    place(9, 5, 2)
    order(3)
    goal('Core assembly')
    afford('cash', 620)
    upgrade((1, 1), (2, 1), (4, 2))
    place(7, 3, 0)
    goal('Balanced load')
    afford('chips', 4)
    research('agent')
    expect(page.locator('#contract')).to_be_visible()
    upgrade((4, 1))
    place(2, 1, 4)
    place(3, 2, 4)
    place(9, 3, 4)
    goal('Scale out')
    afford('chips', 7)
    research('wafer', 'mining')
    key('c')
    drag(1, 0, 5, 2)
    expect(page.locator('#notice')).to_contain_text('Copied 8 pieces')
    photo('blueprint')
    key('Escape')
    # Pay for another sector, reactor, upgrade and an entire upgraded line.
    afford('cash', 2800)
    travel('-1,0')
    place(8, 7, 1)
    upgrade((7, 1))
    stamp()
    goal('Factory network')
    photo('replica')
    afford('chips', 4)
    research('tier')
    upgrade((4, 2))
    travel('0,0')
    upgrade((9, 5), (1, 2))
    goal('The inference grid')
    afford('cash', 2700)
    travel('0,1')
    stamp()
    expect(page.locator('#count')).to_have_text('4/9')
    expect(pop.locator('h2')).to_have_text('Grid online', timeout=30000)
    expect(pop).to_contain_text('All ten goals complete')
    print(pop.inner_text(), flush=True)
    photo('victory')
    pop.locator('[data-act="overview"]').click()
    goal('Deep orbit 1')
    photo('four-decks')
    assert not errors, errors


if __name__ == '__main__':
    index = sys.argv[1] if len(sys.argv) > 1 else str(DEFAULT_GAME)
    if not index.startswith(('https://', 'http://')):
        index = Path(index).resolve().as_uri()
    shots = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        page = browser.new_page(viewport={'width': 1440, 'height': 900})
        try:
            campaign(page, index, shots)
        except Exception:
            if shots:
                shots.mkdir(exist_ok=True, parents=True)
                page.screenshot(path=shots / 'failure.png')
            raise
        finally:
            browser.close()
