"""Unlock all thirteen operations chapters using only player controls."""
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
        expect(modal).to_contain_text('7 / 16 exercises passed')
        expect(modal.locator('[data-siteselect="event"]')).to_have_value('carrier')
        expect(modal.locator('[data-siteselect="cue"]')).to_have_value('2')
        if width in (1366,320):
            tab(9)
            expect(modal).to_contain_text('Pass an exercise in Capacity')
            tab(1)
            setting('storage','local')
            press('#modal .cross')
            press('[data-speed="0"]')
            press('[data-tool="inspect"]')
            for uid in ['1-2',2,4]:
                press(f'#floor [data-uid="{2 if uid == "1-2" else uid}"]')
                if uid=='1-2':
                    press('#inspect [data-focus="1-2"]')
                press('#inspect [data-action="upgrade"]')
                press('#inspect [data-action="closeDetail"]')
            press('[data-tool="switch"]')
            press('#floor [data-cell="4,2"]')
            press('#floor [data-uid="1"]')
            press('[data-tool="patch"]')
            for uid in [7,2]:
                press(f'#floor [data-uid="{uid}"]')
            press('#site')
            tab(5)
            setting('circuit','10')
            setting('aisles','sealed')
            press('[data-sitecell="4,1"]')
            press('[data-sitecell="3,0"]')
            expect(modal.locator('[data-sitecell="3,0"] img')).to_have_count(1)
            snap('capacity')
            test('rush')
            tab(6)
            setting('gateway','hot')
            setting('management','separate')
            test('gateway')
            tab(7)
            setting('rollout','canary')
            setting('rollback','auto')
            test('release')
            tab(8)
            setting('crew','local')
            setting('parts','stock')
            setting('leak','valve')
            test('repair')
            test('leak')
            tab(9)
            setting('rejection','wet')
            press('#modal [data-exercise="drought"]')
            expect(modal.locator('.siteResult')).not_to_have_class('siteResult ok')
            setting('rejection','hybrid')
            setting('energy','green')
            test('drought')
            page.reload()
            press('#site')
            expect(modal).to_contain_text('13 / 16 exercises passed')
            tab(10)
            setting('frankfurt','medium')
            snap('sites')
            test('launch')
            tab(11)
            setting('mirror','async')
            setting('promote','fast')
            press('#modal [data-exercise="blackout"]')
            expect(modal.locator('.siteResult')).to_contain_text('writes lost')
            expect(modal.locator('.siteResult.ok')).to_have_count(0)
            setting('mirror','sync')
            test('blackout')
            tab(10)
            setting('singapore','large')
            tab(12)
            setting('gslb','nearest')
            assert modal.locator('.geoMap svg').bounding_box()['height']>=75
            snap('global')
            test('worldwide')
            page.reload()
            press('#site')
            expect(modal).to_contain_text('16 / 16 exercises passed')
            tab(12)
            expect(modal.locator('[data-sitekey="gslb"][data-value="nearest"]')).to_have_attribute('aria-pressed','true')
            tab(0)
            select('event','blackout')
            tab(11)
            setting('promote','manual')
            tab(0)
            snap('complete')
        if width != 320:
            press('#modal footer [data-action="contracts"]')
            if modal.locator('[data-offer="ai"]').get_attribute('aria-pressed') == 'true':
                press('#modal [data-offer="ai"]')
            press('#modal [data-market="start"]')
            press('[data-speed="4"]')
            expect(modal.locator('.siteAlert')).to_contain_text('Virginia blackout' if width==1366 else 'Carrier A down',timeout=18000)
            snap('incident')
            if width==1366:
                press('[data-react="promote"]')
                expect(modal).to_contain_text('Replica promotion requested')
            else:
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
