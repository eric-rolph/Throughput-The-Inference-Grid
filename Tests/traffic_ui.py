"""Exercise real LTM settings and a private inference trial in Chrome."""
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

    def device(uid):
        press(f'#floor [data-uid="{uid}"]')

    def tab(name):
        press(f'#modal nav [data-pool="{name}"]')

    def edge(key,value):
        press(f'#modal [data-perimeter="{key}"][data-value="{value}"]')

    try:
        page.goto(url, timeout=30000)
        page.evaluate('document.fonts.ready')
        snap('welcome')
        device(2)
        device(4)
        press('[data-speed="4"]')
        press('#modal [data-action="next"]')
        press('[data-speed="0"]')
        if phone:
            press('#ltm')
            tab('edge')
        else:
            page.keyboard.press('e')
        edge('feed','public')
        edge('web','inspect')
        edge('ai','deny')
        tab('ai')
        expect(modal.locator('.noRoute')).to_contain_text('Firewall denies')
        press('.noRoute [data-pool="edge"]')
        edge('ai','inspect')
        edge('cdn','metro')
        snap('edge')
        assert modal.locator('.policy button').evaluate_all(
            'els=>els.every(e=>e.scrollWidth<=e.clientWidth+1)'
        )
        press('#modal .jump[data-pool="tests"]')
        press('[data-trial="launch"]')
        expect(modal.locator('.passed')).to_contain_text('48/48 blocked')
        snap('launch')
        if width != 320:
            press('#modal footer .cta')
            press('#contracts')
            press('#modal [data-offer="ai"]')
            press('#modal [data-market="rehearse"]')
            expect(modal.locator('.forecast')).to_contain_text('Public bonus +46 cr')
            snap('estimate')
            press('#modal [data-market="start"]')
            press('[data-speed="4"]')
            expect(modal.locator('.receipt')).to_be_visible(timeout=40000)
            expect(modal.locator('.receipt')).to_contain_text('288/288 unwanted blocked')
            expect(modal.locator('.receipt')).to_contain_text('Public bonus +46 cr')
            expect(modal.locator('.winnings strong')).to_have_text('+356 cr')
            snap('receipt')
            press('#modal nav [data-market="board"]')
            press('#modal [data-market="build"]')
            press('#shift [data-market="leave"]')
            press('#ltm')
        tab('edge')
        edge('feed','normal')
        edge('cdn','off')
        edge('ai','open')
        edge('web','open')
        tab('ai')
        snap('direct')
        press('[data-setting="tier"][data-value="api"]')
        expect(modal.locator('.flow')).to_contain_text('WEB-01')
        press('[data-setting="api"][data-value="exclude"]')
        expect(modal.locator('.noRoute')).to_be_visible()
        press('[data-setting="api"][data-value="active"]')
        press('#modal footer .cta')
        device(4)
        press('#inspect [data-focus="2-4"]')
        press('#inspect [data-action="remove"]')
        press('[data-tool="switch"]')
        press('#floor [data-cell="4,2"]')
        device(3)
        device(5)
        device(4)
        press('#ltm')
        tab('fabric')
        press('[data-setting="zone"][data-target="5"][data-value="private"]')
        snap('fabric')
        tab('ai')
        expect(modal.locator('.flow .hop')).to_have_count(5)
        snap('api')
        for selector in ['.flow', '.policy button']:
            assert modal.locator(selector).evaluate_all(
                'els=>els.length>0 && els.every(e=>e.scrollWidth <= e.clientWidth + 1)'
            ), selector
        tab('batch')
        expect(modal.locator('.noRoute')).to_be_visible()
        tab('tests')
        press('[data-trial="enclave"]')
        expect(modal.locator('.passed')).to_contain_text('+1 research chip')
        snap('trial')
        press('[data-trial="enclave"]')
        expect(modal.locator('.passed')).to_contain_text('Verified again')
        page.reload()
        press('#ltm')
        tab('ai')
        expect(modal.locator('.flow .hop')).to_have_count(5)
        press('[data-netreset]')
        expect(modal.locator('.noRoute')).to_be_visible()
        press('#modal footer .cta')
        press('[data-tool="undo"]')
        press('#ltm')
        expect(modal.locator('.flow .hop')).to_have_count(5)
        assert not errors,errors
        print(f'{width} traffic pools, isolated back end, trial, reload and undo passed',flush=True)
    except Exception:
        if shots:
            page.screenshot(path=shots / f'{width}-failure.png')
        print(errors,ascii(page.locator('body').inner_text()[-1250:]),flush=True)
        raise
    finally:
        context.close()


with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    for width,height in [(1366,768),(390,844),(320,568)]:
        run(browser,width,height)
    browser.close()
