"""Run manually with Playwright and Chromium installed."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
import json

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL'))
    for width in (390, 1366):
        page = browser.new_page(viewport={'width': width, 'height': 850})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto((Path(__file__).resolve().parents[1]/'dist/index.html').as_uri())
        page.set_default_timeout(2500)
        assert page.inner_text('#status') == 'Blocked'
        page.click('#result button.primary')
        assert page.inner_text('#status') == 'Passed'
        page.click('#check')
        report = page.inner_text('#report')
        assert 'Atlas → Reports → Budget.xlsx' in report and 'removed at step 5' in report
        assert 'Rechecked revision' in report
        with page.expect_download() as download:
            page.click('#saveTrace')
        trace=json.loads(download.value.path().read_text())
        assert trace['best']['verified']['status']=='Passed'
        assert trace['optimal'] is True
        assert 'minimum within modeled edits' in report
        # A change that bypasses the usual input event must still invalidate export.
        page.evaluate("document.querySelector('#steps').value='grant Budget.xlsx Alex'")
        page.click('#saveTrace')
        assert page.is_disabled('#saveTrace')
        assert 'Inputs changed' in page.inner_text('#report')
        page.click('#example')
        page.fill('#request','Alex must receive Brief.pdf; Alex must not see Brief.pdf')
        assert page.is_disabled('#saveTrace') and not page.input_value('#pairs')
        page.click('#draft')
        assert 'Conflicting' in page.inner_text('#evidence')
        page.click('#example')
        page.fill('#request','Alex may read Brief.pdf\n\nAlex must receive Brief.pdf')
        page.click('#draft')
        assert page.input_value('#goals')=='Alex Brief.pdf'
        page.fill('#assets','A, A.')
        page.fill('#request','Alex must receive A.')
        page.click('#draft')
        assert 'Ambiguous' in page.inner_text('#evidence')
        assert not page.input_value('#pairs')
        page.click('#example')
        page.fill('#steps','grant Brief.pdf Alex\ngrant Budget.xlsx Mira')
        page.click('#check')
        assert page.inner_text('#report').startswith('Passed')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors, errors
        print(width, 'browser checks passed')
        page.close()
    browser.close()
