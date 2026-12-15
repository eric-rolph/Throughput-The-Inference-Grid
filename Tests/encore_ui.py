"""Exercise Encore in Chrome with desktop clicks and phone taps.

    python Tests/encore_ui.py [index.html | encore.html | URL]

Requires Playwright for Python and Google Chrome. Starting from the main
game also verifies the mode links and that the hall survives the round trip.
"""
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright


DEFAULT_GAME = Path(__file__).resolve().parents[1] / 'dist' / 'index.html'

# Each entry is (second link, chiller, requested clips, cumulative clips).
# Odd cumulative scores are intentional when power or capacity limits a batch.
ARENA = [
    (False, True, 2, 2), (True, False, 4, 6), (True, False, 2, 8), (False, True, 2, 9),
    (True, False, 2, 11), (True, False, 2, 13), (True, False, 4, 16), (True, False, 2, 18),
]
FESTIVAL = [
    (True, False, 4, 4), (True, False, 2, 6), (False, True, 2, 8), (True, False, 2, 10),
    (True, False, 4, 13), (False, True, 2, 14), (True, False, 0, 14), (True, False, 4, 17),
]


def play(page, url, phone):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(5000)
    page.goto(url)
    find = page.locator

    def press(selector):
        button = find(selector)
        if phone:
            button.tap()
        else:
            button.click()

    def set_controls(bond, cool, clips):
        for selector, enabled in [('#bond', bond), ('#cool', cool)]:
            desired = str(enabled).lower()
            if find(selector).get_attribute('aria-pressed') != desired:
                press(selector)
            expect(find(selector)).to_have_attribute('aria-pressed', desired)
        press(f'[data-clips="{clips}"]')

    def run(cues, goal, start=0):
        for i, (bond, cool, clips, total) in enumerate(cues, start):
            expect(find('#turn')).to_have_text(f'Cue {i + 1} / 8')
            set_controls(bond, cool, clips)
            press('#go')
            expect(find('#clips')).to_have_text(f'{total} / {goal}')
            expect(find('#lost')).to_have_text('0')

    def result(title, scores):
        expect(find('#modal')).to_be_visible()
        expect(find('#modal h2')).to_have_text(title)
        expect(find('#modal .result')).to_contain_text('0 missed')
        expect(find('#modal .result')).to_contain_text(scores)
        expect(find('#modal [data-back]')).to_have_count(8)

    from_hall = find('#job').count() > 0
    if from_hall:
        # A real purchase distinguishes a restored campaign from a fresh start.
        expect(find('#job')).to_have_text('First light')
        press('#bench [data-tool="power"]')
        press('#floor [data-cell="0,2"]')
        expect(find('#credits')).to_have_text('240')
        press('header [data-action="menu"]')
        press('#encoreLink')

    expect(find('#tour')).to_have_value('0')
    run(ARENA[:4], 17)

    # Drop a caption in the dip, undo the loss, then revisit an earlier cue.
    set_controls(False, False, 0)
    expect(find('#served')).to_have_text('6/7')
    press('#go')
    expect(find('#lost')).to_have_text('1')
    press('#undo')
    expect(find('#lost')).to_have_text('0')
    expect(find('#battery')).to_have_text('6 → 6 / 6')
    press('[data-cue="3"]')
    expect(find('#clips')).to_have_text('8 / 17')
    expect(find('#temps')).to_have_text('67 → 54°')
    expect(find('#cool')).to_have_attribute('aria-pressed', 'true')
    run(ARENA[3:], 17, start=3)
    result('Standing ovation', '18 / 17 clips')

    # Rewind from the result card, replay the last two cues, then switch tours.
    press('#modal [data-back="6"]')
    expect(find('#modal')).to_be_hidden()
    expect(find('#clips')).to_have_text('13 / 17')
    run(ARENA[6:], 17, start=6)
    result('Standing ovation', '18 / 17 clips')
    press('#again')
    expect(find('#tour')).to_have_value('1')
    expect(find('#clips')).to_have_text('0 / 16')

    # The automatic policy preserves the feed but misses the goal by one.
    press('#rules')
    press('#autoAll')
    expect(find('#modal')).to_be_hidden()
    expect(find('#rules')).to_have_text('Rules on')
    press('#watch')
    expect(find('#turn')).to_have_text('Cue 2 / 8')
    press('#watch')
    expect(find('#watch')).to_contain_text('Run set')
    # Stay paused beyond one full 1.8-second playback interval.
    page.wait_for_timeout(2100)
    expect(find('#turn')).to_have_text('Cue 2 / 8')
    press('#watch')
    expect(find('#turn')).to_have_text('Cue 3 / 8')
    # A manual override pauses playback. Keep the suggested batch size.
    press('[data-clips][aria-pressed="true"]')
    expect(find('#watch')).to_contain_text('Run set')
    for _ in range(6):
        press('#go')
    result('One more take', '15 / 16 clips')
    press('#again')
    expect(find('#tour')).to_have_value('1')
    expect(find('#rules')).to_have_text('Set rules')
    run(FESTIVAL, 16)
    result('Standing ovation', '17 / 16 clips')
    if from_hall:
        press('#modal [data-close]')
        press('#hallLink')
        expect(find('#job')).to_have_text('First light')
        expect(find('#credits')).to_have_text('240')
        expect(find('#floor [data-cell="0,2"]')).to_contain_text('UPS-01')
    assert not errors, errors


if __name__ == '__main__':
    game = sys.argv[1] if len(sys.argv) > 1 else str(DEFAULT_GAME)
    if not game.startswith(('https://', 'http://', 'file:')):
        game = Path(game).resolve().as_uri()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        try:
            for width, height, phone in [(1440, 900, False), (390, 844, True)]:
                context = browser.new_context(
                    viewport={'width': width, 'height': height}, is_mobile=phone, has_touch=phone,
                )
                try:
                    play(context.new_page(), game, phone)
                    print(f'Encore passed at {width} × {height}', flush=True)
                finally:
                    context.close()
        finally:
            browser.close()
