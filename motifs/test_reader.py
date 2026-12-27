"""Reader smoke tests. Run with python test_reader.py [motifs-directory|URL]."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
import sys, os
from playwright.sync_api import sync_playwright

def test_reader(page, root, full=False):
    errors = []
    page.on('pageerror',lambda err: errors.append(str(err)))
    page.set_default_timeout(18000)
    page.goto(root)
    L=page.locator
    search=L('#search')
    numbers=L('.numbers')
    def count():
        return numbers.inner_text()
    def result(q, expected):
        search.fill(q)
        assert count()==expected,(q,count(),expected)
    def restore_scroll(before):
        page.wait_for_function('(before)=> Math.abs(window.scrollY-before)<3',arg=before,timeout=3000)
    def no_overflow():
        assert page.evaluate('document.body.scrollWidth<=window.innerWidth'),page.url
    def prepare_scroll(loc):
        loc.evaluate("el=>el.scrollIntoView({block:'center'})")
        return page.evaluate("window.scrollY")
    def settled():
        page.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))")
    assert count().endswith(' codes')
    assert L('.family-readings[open]').count()==0
    for q,slug in [
        ('Nine Hundred Grandmothers','nine-hundred-grandmothers'),
        ('Give It Back','give-it-back'),
        ('The Ninety-Ninth Cubicle','the-99th-cubicle'),
        ('The 99th Cubicle','the-99th-cubicle'),
        ('And WHAT BIG TEARS THE DINOSAUR\'S','and-what-big-tears-the-dinosaurs'),
        ('Да здравствует кит!','ahoy-the-whale'),
        ('Been a Long, Long Time','been-a-long-long-time'),
        ('“Aloys”','aloys')
    ]:
        result(q,'1 matching story')
        assert L('.exact .tile').get_attribute('href')=='#story/'+slug,q
        no_overflow()
    search.press('Enter')
    assert page.url.endswith('#story/aloys')
    assert L('.detailhead .back').inner_text().endswith('Motif codes')
    L('.detailhead .back').click()
    assert search.input_value()=='“Aloys”'
    result('Nine Hundred Grand','1 matching story')
    result('Vivian climbs the stairs humming','1 matching occurrence')
    assert L('.extra-results a').first.get_attribute("href")=='#occurrence/vivian-climbs-the-stairs-humming'
    result('e402.1.1.4','1 code')
    assert L('.extra-results a').count()==2
    assert L('details[data-code="E402.1.1.4"]').count()==1
    search.press('Enter')
    assert page.url.endswith('#motif/E402.1.1.4')
    assert L('h1').inner_text()=='A ghost sings'
    page.go_back()
    assert search.input_value()=='e402.1.1.4'
    result('X1663.3*(b).','1 code')
    assert L('.exact .family-readings').count()==1
    L('#recurring').check()
    assert count()=='0 recurring codes',count()
    assert L('#removeFilter').count()==1
    L('#removeFilter').click()
    assert count()=='1 code'
    result('unmatched zzabc123','No matches')
    L('#resetSearch').click()
    assert search.input_value()==''
    result('Aloys','1 matching story')
    L('#recurring').check()
    assert L('details[data-code="R100"]').count()==1
    assert count()==f"{L('details[data-code]').count()} codes"
    search.fill('Mythological motifs')
    assert L('[data-letter="A"][aria-pressed="true"]').count()==1
    assert L('details[data-code]').count()==int(count().split()[0])
    assert L('details[data-code]:not([data-code^="A"])').count()==0
    L('#recurring').uncheck()
    search.fill('A')
    assert count().split()[0]==str(L('details[data-code]').count())
    no_overflow()
    L('details[data-code="A570"] summary').focus()
    page.keyboard.press('Enter')
    L('select[data-order="A570"]').select_option('year')
    L('details[data-code="A580"] summary').click()
    link=L('details[data-code="A570"] a[href="#story/the-end-of-outward"]')
    before=prepare_scroll(link)
    link.click()
    assert L('h1').inner_text()=='“The End of Outward”'
    page.go_back()
    assert search.input_value()=='A'
    assert L('details[open][data-code]').count()==2
    assert L('select[data-order="A570"]').input_value()=='year'
    restore_scroll(before)
    assert link.evaluate('el=>document.activeElement===el')
    no_overflow()
    # A real cross-document jump must restore the expanded cards and scene link.
    scene=L('details[data-code="A570"] a[href$="the-end-of-outward-16"]')
    before=prepare_scroll(scene)
    scene.click()
    assert 'coverage.html#scene-the-end-of-outward-16' in page.url
    L('#scene-the-end-of-outward-16').wait_for(state='visible')
    page.go_back()
    L('details[open][data-code="A570"]').wait_for(state='visible')
    assert search.input_value()=='A'
    assert L('select[data-order="A570"]').input_value()=='year'
    restore_scroll(before)
    assert scene.evaluate('el=>document.activeElement===el')
    L('#titleNav').click()
    search.fill('The Ninety-Ninth Cubicle')
    search.press('Enter')
    assert page.url.endswith('#story/the-99th-cubicle')
    assert L('.detailhead .back').inner_text().endswith('Story titles')
    page.go_back()
    assert search.input_value()=='The Ninety-Ninth Cubicle'
    search.fill('magic')
    all_codes=L('.extra-results a[href^="#motifs?"]')
    assert all_codes.count()==1
    all_codes.click()
    assert page.url.endswith('#motifs?q=magic')
    # Family queries can match a motif family and a translated title distinctly.
    assert L('[data-letter="D"][aria-pressed="true"]').count()==1
    search.fill('man')
    all_titles=L('.extra-results a[href^="#titles?"]')
    assert all_titles.count()==1
    all_titles.click()
    assert page.url.endswith('#titles?q=man')
    assert L('.tile').count()>6
    if full:
        L('#motifNav').click()
        search.fill('Aloys')
        L('.exact .tile').click()
        L('#expand').click()
        # Repeat links occur in different rows of one story.
        repeated=L('#occurrences a[href="#motif/K1900"]')
        assert repeated.count()==2
        before=prepare_scroll(repeated.last)
        repeated.last.click()
        page.go_back()
        restore_scroll(before)
        assert repeated.last.evaluate('el=>document.activeElement===el')
        L('#motifNav').click()
        L('#more').click()
        assert L('details[data-code]').count()==64
        L('details[data-code]').nth(40).locator('summary').click()
        L('details[data-code]').nth(40).locator('.code-permalink').click()
        page.go_back()
        assert L('details[data-code]').count()==64
        assert L('details[data-code]').nth(40).evaluate('el=>el.open')
    # A curated pair borrows the dialog without replacing manual selections.
    page.goto(root+'#story/beautiful-dreamer')
    pair=L('a[data-feature-comparison][href*="mary-mondo-sings-cantatas"]')
    L('input[data-compare]').first.check()
    assert L('#compare').inner_text()=='Compare (1)'
    while not pair.is_visible() and L('#related-stories .showmore').count():
        L('#related-stories .showmore').click()
    if page.viewport_size['width']<600:
        pair.tap()
    else:
        pair.focus()
        page.keyboard.press('Enter')
    L('dialog[open]').wait_for()
    shared=L('.mt-item .mt-aligned li:first-child')
    assert shared.locator('.code').all_text_contents()==['E402.1.1.4']*2
    assert shared.locator('.mt-label').all_text_contents()==['Related','Primary']
    assert shared.locator('a[href*="coverage.html#scene-"]').count()>=2
    assert shared.locator('.mt-gloss').count()==2
    assert L('dialog').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    if page.viewport_size['width']>620:
        tops=shared.evaluate_all('rows=>rows.map(row=>row.getBoundingClientRect().y)')
        assert abs(tops[1]-tops[0])<1
    else:
        L('.mt-rest summary').first.tap()
        assert L('details[open] .mt-other').first.is_visible()
    page.keyboard.press('Escape')
    L('dialog').wait_for(state='hidden')
    assert L('#compare').inner_text()=='Compare (1)'
    assert L('input[data-compare]').first.is_checked()
    assert pair.evaluate('el=>el===document.activeElement')
    no_overflow()
    assert not errors,errors
    print('PASS',page.viewport_size)

if __name__=='__main__':
    target=sys.argv[1] if len(sys.argv)>1 else str(Path(__file__).resolve().parent)
    if target.startswith(('http://','https://')):
        base=target.rstrip('/')+'/'
    else:
        class Handler(SimpleHTTPRequestHandler):
            def __init__(self,*args,**kwargs): super().__init__(*args,directory=target,**kwargs)
            def log_message(self,*args): pass
        httpd=ThreadingHTTPServer(('127.0.0.1',0),Handler)
        Thread(target=httpd.serve_forever,daemon=True).start()
        base=f'http://127.0.0.1:{httpd.server_port}/'
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),headless=True)
        for width,height in [(1366,900),(820,1180),(390,844),(320,667)]:
            page=browser.new_page(viewport=dict(width=width,height=height),has_touch=width<=1024,is_mobile=width<=1024)
            test_reader(page,base,full=width>1024)
            page.close()
        browser.close()
