"""Plays Cookies end to end in headless Chromium, desktop (mouse + keyboard) and phone (390x844, touch).

Run from the repo root:  python3 test/play.py [--shots DIR]
Serves the repo on a local port, so no other server is needed.
"""
import functools, http.server, math, os, socketserver, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Quiet, directory=ROOT)
    httpd = socketserver.TCPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f'http://127.0.0.1:{httpd.server_address[1]}/'


def centre(page, sel):
    b = page.locator(sel).bounding_box()
    return b['x'] + b['width'] / 2, b['y'] + b['height'] / 2


def shot(page, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        page.screenshot(path=os.path.join(SHOTS, f'{name}.png'))


def check_no_sideways_scroll(page, where):
    sw, iw = page.evaluate('[document.documentElement.scrollWidth, innerWidth]')
    assert sw <= iw, f'{where}: sideways scroll ({sw} > {iw})'


def solve_banner(page, label):
    page.locator('.toggle.master input').scroll_into_view_if_needed()
    page.locator('.toggle.master input').click()
    page.get_by_role('button', name=label).click()


def corner_x(page, touch):
    """Herd the fleeing X into the popup's top-right corner, then press it."""
    # A straight press must not work.
    x, y = centre(page, '.x')
    if touch:
        page.touchscreen.tap(x, y)
    else:
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.up()
    page.wait_for_timeout(200)
    assert page.locator('.popup').count(), 'X was caught without cornering it'
    for _ in range(120):
        if page.locator('.x.cornered').count():
            break
        x, y = centre(page, '.x')
        px, py = x - 55, y + 55  # push from below-left, towards top-right
        if touch:
            page.touchscreen.tap(px, py)
        else:
            page.mouse.move(px, py)
        page.wait_for_timeout(140)
    assert page.locator('.x.cornered').count(), 'X never cornered'
    x, y = centre(page, '.x')
    if touch:
        page.touchscreen.tap(x, y)
    else:
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.up()


def solve_captcha(page):
    page.get_by_role('button', name='Verify').click()
    page.wait_for_selector('.err:text("Please try again.")')
    page.get_by_role('button', name='🔊 Audio challenge').click()
    page.get_by_role('button', name='I said it').click()


def escape_reject(page, touch):
    before = centre(page, '.reject')
    x, y = before
    if touch:
        page.touchscreen.tap(x, y)
    else:
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.up()
    page.wait_for_timeout(300)
    assert page.locator('.reject').count(), 'Reject was caught by a plain pointer press'
    assert centre(page, '.reject') != before, 'Reject did not run'
    if touch:
        x, y = centre(page, '.reject')
        cdp = page.context.new_cdp_session(page)
        far = {'x': 30, 'y': 400, 'id': 1}
        on = {'x': x, 'y': y, 'id': 2}
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [far]})
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [far, on]})
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    else:
        for _ in range(12):
            page.keyboard.press('Tab')
            if page.evaluate("document.activeElement.classList.contains('reject')"):
                break
        page.keyboard.press('Enter')
    page.wait_for_timeout(100)
    assert not page.locator('.reject').count(), 'Reject trick did not work'


def cont(page):
    page.locator('.continue:visible').click()


def run(p, base, mobile):
    tag = 'phone' if mobile else 'desktop'
    browser = p.chromium.launch()
    opts = dict(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True) if mobile else dict(viewport={'width': 1280, 'height': 800})
    page = browser.new_context(**opts).new_page()
    errors = []
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    page.on('pageerror', lambda e: errors.append(str(e)))

    page.goto(base + '#exit')
    page.wait_for_selector('.banner')
    assert page.evaluate('location.hash') == '#p1', 'skipping to #exit should bounce to #p1'
    shot(page, f'{tag}-p1')
    check_no_sideways_scroll(page, f'{tag} p1')

    # p1a: Reject runs. Pointer can't catch it; keyboard (desktop) or two fingers (touch) can.
    escape_reject(page, mobile)
    page.wait_for_selector('.toggle.master')

    # p1b: 40-toggle banner. Accept resets it; the master switch is the way out.
    page.get_by_role('button', name='Accept all').click()
    solve_banner(page, 'Save my choices')
    cont(page)

    # p2: runaway X
    page.wait_for_selector('.popup')
    shot(page, f'{tag}-p2')
    check_no_sideways_scroll(page, f'{tag} p2')
    corner_x(page, mobile)
    cont(page)

    # p3: captcha
    page.wait_for_selector('.captcha')
    shot(page, f'{tag}-p3')
    check_no_sideways_scroll(page, f'{tag} p3')
    solve_captcha(page)
    cont(page)

    # p4: 12-toggle banner
    page.wait_for_selector('.banner')
    solve_banner(page, 'Save (again)')
    cont(page)

    # p5: smaller popup, then captcha
    page.wait_for_selector('.popup')
    corner_x(page, mobile)
    page.wait_for_selector('.captcha')
    solve_captcha(page)
    cont(page)

    page.wait_for_selector('.exit')
    shot(page, f'{tag}-exit')
    check_no_sideways_scroll(page, f'{tag} exit')
    assert 'Thanks for accepting all cookies' in page.inner_text('.exit')
    assert ':' in page.inner_text('.exit .time')
    assert not errors, f'{tag} console errors: {errors}'
    browser.close()
    print(f'{tag}: full run OK')


if __name__ == '__main__':
    httpd, base = serve()
    with sync_playwright() as p:
        run(p, base, mobile=False)
        run(p, base, mobile=True)
    httpd.shutdown()
