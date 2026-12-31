"""Unlock all five operations chapters using only player controls."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect

url = sys.argv[1] if len(sys.argv) > 1 else str(Path(__file__).resolve().parents[1] / 'dist/index.html')
if not url.startswith(('https://', 'http://', 'file:')):
    url = Path(url).resolve().as_uri()
shots = Path(sys.argv[2]) if len(sys.argv)>2 else None
if shots:
    shots.mkdir(exist_ok=True,parents=True)


def run(browser, width, height):
    phone = width < 640
    context = browser.new_context(viewport={'width':width,'height':height},is_mobile=phone,has_touch=phone)
    page = context.new_page()
    page.set_default_timeout(10000)
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    modal=page.locator('#modal')

    def press(selector):
        b=page.locator(selector)
        b.tap() if phone else b.click()

    def snap(label):
        if shots:
            page.screenshot(path=shots / f'{width}-{label}.png')
        assert not errors,errors
        for selector in ['#floorbar','#modal']:
            assert page.locator(selector).evaluate('e=>e.scrollWidth<=e.clientWidth+1'), selector

    def tab(i):
        press(f'#modal nav [data-sitetab="{i}"]')

    def setting(key,value,uid=1):
        press(f'#modal [data-asset="{uid}"][data-sitekey="{key}"][data-value="{value}"]')

    def test(name):
        press(f'#modal [data-exercise="{name}"]')
        expect(modal.locator('.siteResult')).to_contain_text('Passed',timeout=1500)
        snap(name)

    def select(key,value):
        modal.locator(f'[data-siteselect="{key}"]').select_option(value)

    try:
        page.goto(url,timeout=30000)
        page.evaluate('document.fonts.ready')
        expect(page.locator('#site')).to_be_hidden()
        for uid in [2,4]:
            press(f'#floor [data-uid="{uid}"]')
        press('[data-speed="4"]')
        press('#modal [data-action="next"]')
        press('[data-speed="0"]')
        snap('floor')
        press('#site')
        tab(4)
        expect(modal).to_contain_text('unlocks at level 5')
        snap('locked')
        press('#modal .cross')
        press('[data-tool="cpu"]')
        press('#floor [data-cell="4,1"]')
        press('#floor [data-uid="2"]')
        press('[data-tool="power"]')
        press('#floor [data-cell="0,2"]')
        press('#site')
        select('target','3')
        snap('watch')
        test('maintenance')
        tab(1)
        setting('storage','nas')
        setting('raid','mirror')
        test('disk')
        tab(2)
        setting('carriers','dual')
        setting('policy','bgp')
        test('carrier')
        tab(3)
        setting('generator','hot')
        test('grid')
        setting('distribution','dual')
        test('bus')
        tab(4)
        setting('replica','sync')
        setting('backups','5')
        setting('restore','auto')
        for uid in [2,4,5]:
            setting('zone','B',uid)
        test('zone')
        test('loss')
        tab(0)
        select('event','carrier')
        select('cue','2')
        setting('response','pause')
        snap('schedule')
        press('#modal footer [data-action="contracts"]')
        press('#modal [data-offer="ai"]')
        press('#modal [data-market="rehearse"]')
        expect(modal.locator('.forecast')).to_contain_text('Incident bonus +93 cr')
        snap('rehearse')
        page.reload()
        press('#site')
        expect(modal).to_contain_text('7 / 7 exercises passed')
        expect(modal.locator('[data-siteselect="event"]')).to_have_value('carrier')
        expect(modal.locator('[data-siteselect="cue"]')).to_have_value('2')
        if width != 320:
            press('#modal footer [data-action="contracts"]')
            if modal.locator('[data-offer="ai"]').get_attribute('aria-pressed') == 'true':
                press('#modal [data-offer="ai"]')
            press('#modal [data-market="start"]')
            press('[data-speed="4"]')
            expect(modal.locator('.siteAlert')).to_contain_text('Carrier A down',timeout=18000)
            snap('incident')
            press('[data-react="switch"]')
            expect(modal).to_contain_text('Manual transfer complete')
            press('#modal footer .siteGo')
            expect(modal.locator('.receipt')).to_contain_text('Incident bonus +93 cr',timeout=40000)
            snap('settled')
        assert not errors,errors
        print(width,'unlocks, exercises, schedule, rehearsal and reload passed',flush=True)
    except Exception:
        if shots:
            page.screenshot(path=shots / f'{width}-failure.png')
        print(errors,ascii(page.locator('body').inner_text()[-1300:]),flush=True)
        raise
    finally:
        context.close()


with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    for width,height in [(1366,768),(390,844),(320,568)]:
        run(browser,width,height)
    browser.close()
