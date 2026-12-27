import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { PDFDocument } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import JSZip from 'jszip';

const baseURL = process.env.FOLIX_URL || 'http://localhost:3000';
const source = await PDFDocument.create();
for (const n of [1, 2]) {
  source.addPage([500, 600]).drawText('Folix sample ' + n, { x: 50, y: 480, size: 28 });
}
const pdf = Buffer.from(await source.save());
async function pages(bytes) {
  const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true });
  try {
    const doc = await task.promise;
    const text = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      text.push((await page.getTextContent()).items.map(item => item.str).join(' ').trim());
    }
    return text;
  } finally {
    await task.destroy();
  }
}

async function run(suite) {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' });
  try {
    let page;
    const errors = [];
    function listen() {
      page.on('pageerror', error => errors.push(error.message));
      page.on('dialog', async dialog => {
        errors.push(dialog.message());
        console.error(dialog.message());
        await dialog.dismiss();
      });
    }
    async function open(path) {
      await page?.close();
      page = suite === 'install' ? await (await browser.newContext({ baseURL })).newPage() : await browser.newPage({ baseURL });
      listen();
      const response = await page.goto(path, { waitUntil: 'networkidle' });
      assert.equal(response.status(), 200, path);
      await page.locator('main').first().waitFor();
    }
    const upload = (buffer = pdf, ext = 'pdf') => page.locator('input[type=file]').first()
      .setInputFiles({ name: 'sample.' + ext, mimeType: ext === 'pdf' ? 'application/pdf' : 'application/octet-stream', buffer });
    async function download(action) {
      const [file] = await Promise.all([
        page.waitForEvent('download', { timeout: 190000 }),
        typeof action === 'function' ? action() : page.getByRole('button', { name: action }).last().click(),
      ]);
      console.log(file.suggestedFilename());
      return readFile(await file.path());
    }
    if (suite === 'word') {
      for (const ext of ['docx', 'doc']) {
        await open('/convert');
        await upload();
        if (ext === 'doc') await page.locator('main input[type=checkbox]').last().check();
        const word = await download(/convert to word/i);
        if (ext === 'doc') assert.equal(word.subarray(0, 4).toString('hex'), 'd0cf11e0');
        else assert.ok((await JSZip.loadAsync(word)).file('word/document.xml'));
        await open('/convert?mode=word-to-pdf');
        await upload(word, ext);
        const result = await pages(await download(/^Convert to PDF$/));
        assert.match(result.join(' '), /Folix sample 1.*Folix sample 2/s);
      }
    }
    if (suite === 'office') {
      await open('/convert?mode=pdf-to-excel');
      await upload();
      const workbook = await download(/Convert to Excel/);
      await open('/convert?mode=excel-to-pdf');
      await upload(workbook, 'xlsx');
      assert.match((await pages(await download(/^Convert to PDF$/))).join(' '), /sample/);
      await open('/convert?mode=pdf-to-pptx');
      const slides = await download(() => upload());
      await open('/convert?mode=slides-to-pdf');
      await upload(slides, 'pptx');
      assert.equal((await pages(await download(/^Convert to PDF$/))).length, 2);
    }
    if (suite === 'editor') {
      await open('/editor');
      await upload();
      await page.locator('[title="Click to edit text"]').first().click();
      await page.locator('.document-sheet textarea').first().fill('Revised sample');
      assert.match((await pages(await download(/^Export$/)))[0], /Revised sample/);
      await open('/editor?tool=redact');
      await upload();
      const sheet = page.locator('.document-sheet').first();
      await page.getByText(/text sections? detected/).first().waitFor();
      await sheet.hover({ trial: true, position: { x: 55, y: 115 } });
      const box = await sheet.boundingBox();
      await page.mouse.move(box.x + box.width * .07, box.y + box.height * .13);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * .57, box.y + box.height * .24, { steps: 10 });
      await page.mouse.up();
      await sheet.locator('[title^="Marked for True Redaction"]').waitFor({ timeout: 3000 });
      assert.deepEqual(await pages(await download(/^Export$/)), ['', 'Folix sample 2']);

      await open('/convert?mode=pdf-to-images');
      await upload();
      const images = await JSZip.loadAsync(await download(/Extract All Pages/));
      const scan = await PDFDocument.create();
      for (const file of images.file(/\.png$/i)) {
        const image = await scan.embedPng(await file.async('uint8array'));
        scan.addPage([500, 600]).drawImage(image, { width: 500, height: 600 });
      }
      assert.equal(scan.getPageCount(), 2);
      await open('/ocr');
      await upload(Buffer.from(await scan.save()));
      await page.getByText('Start Local OCR Engine').click();
      const recognized = await pages(await download(/Download Searchable/));
      assert.equal(recognized.length, 2);
      for (const text of recognized) assert.match(text, /sample/i);
    }
    if (suite === 'theme') {
      await open('/');
      await page.addInitScript(() => {
        window.firstTheme = new Promise(resolve => {
          const sample = () => {
            if (!document.body) return requestAnimationFrame(sample);
            resolve([getComputedStyle(document.documentElement).backgroundColor,
              getComputedStyle(document.body).backgroundColor]);
          };
          requestAnimationFrame(sample);
        });
      });
      const dark = 'rgb(42, 42, 42)', light = 'rgb(248, 248, 248)';
      const toggle = page.getByRole('button', { name: 'Toggle theme' });
      for (const [saved, system, expected] of [['dark', 'light', dark], ['light', 'dark', light], [null, 'dark', dark]]) {
        await page.emulateMedia({ colorScheme: system });
        await page.evaluate(theme => theme ? localStorage.setItem('folix_theme', theme)
          : localStorage.removeItem('folix_theme'), saved);
        await page.reload({ waitUntil: 'networkidle' });
        assert.deepEqual(await page.evaluate(() => window.firstTheme), [expected, expected]);
        assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), expected);
      }
      await toggle.click();
      assert.equal(await page.evaluate(() => localStorage.getItem('folix_theme')), 'light');
      const primary = page.locator('.desk-open');
      const secondary = page.locator('.desk-new');
      assert.equal((await primary.boundingBox()).height, (await secondary.boundingBox()).height);
      await page.evaluate(() => window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true })));
      const install = page.getByRole('button', { name: 'Install Folix' });
      await install.waitFor();
      for (const theme of ['light', 'dark']) {
        for (const button of [primary, secondary, install]) {
          await page.mouse.move(0, 0);
          for (const hover of [false, true]) {
            if (hover) await button.hover();
            const contrast = await button.evaluate(el => {
              const luminance = color => color.match(/\d+/g).map(Number).reduce((sum, byte, index) => {
                const c = byte / 255;
                return sum + [0.2126, 0.7152, 0.0722][index] * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
              }, 0);
              const style = getComputedStyle(el);
              const fg = luminance(style.color), bg = luminance(style.backgroundColor);
              return (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05);
            });
            assert.ok(contrast >= 4.5, [theme, await button.innerText(), hover, contrast].join(' '));
          }
        }
        await toggle.click();
      }
    }
    if (suite === 'install') {
      await open('/');
      const button = page.locator('header.app-topbar').getByRole('button', { name: 'Install Folix' });
      const offer = async (installed = false, standalone = false) => page.evaluate(([installed, standalone]) => {
        Object.defineProperty(navigator, 'standalone', { configurable: true, value: standalone });
        Object.defineProperty(navigator, 'getInstalledRelatedApps', {
          configurable: true, value: async () => installed ? [{ platform: 'webapp' }] : [],
        });
        const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
          prompt: async () => { document.body.dataset.prompted = 'yes'; },
          userChoice: Promise.resolve({ outcome: 'dismissed' }),
        });
        window.dispatchEvent(event);
        return event.defaultPrevented;
      }, [installed, standalone]);
      assert.equal(await page.getByText('Install Folix Desktop App').count(), 0);
      assert.ok(await offer());
      await button.waitFor();
      assert.equal(await page.evaluate(() => document.body.dataset.prompted), undefined);
      await page.setViewportSize({ width: 375, height: 812 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await button.click();
      assert.equal(await page.evaluate(() => document.body.dataset.prompted), 'yes');
      await button.waitFor({ state: 'hidden' });
      await offer();
      await button.waitFor();
      await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
      await button.waitFor({ state: 'hidden' });
      await offer();
      await button.waitFor();
      await offer(true);
      await button.waitFor({ state: 'hidden' });
      await offer();
      await button.waitFor();
      await offer(false, true);
      await button.waitFor({ state: 'hidden' });
      await offer();
      await button.waitFor();
      const other = await page.context().newPage();
      await other.goto(baseURL, { waitUntil: 'networkidle' });
      await other.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
      await button.waitFor({ state: 'hidden' });
      await other.close();
    }
    if (suite === 'text-fidelity') {
      const document = await PDFDocument.create();
      const sheet = document.addPage([480, 400]);
      const bold = await document.embedFont('Helvetica-Bold');
      const regular = await document.embedFont('Helvetica');
      const italic = await document.embedFont('Times-BoldItalic');
      sheet.drawText('Sample Name', { x: 45, y: 355, font: bold, size: 19 });
      sheet.drawText('123 456 | hello@example.org', { x: 45, y: 326, font: regular, size: 8.5 });
      sheet.drawText('OVERVIEW', { x: 45, y: 300, font: bold, size: 10.2 });
      sheet.drawLine({ start: { x: 45, y: 297 }, end: { x: 415, y: 297 }, thickness: .55 });
      sheet.drawText('Project environment', { x: 45, y: 260, font: bold, size: 9.2 });
      const edge = 45 + [...'Project environment'].reduce((width, char) => width + bold.widthOfTextAtSize(char, 9.2), 0);
      sheet.drawText('— Description stays fixed', { x: edge + 2.5, y: 260, font: regular, size: 9.2 });
      sheet.drawText('Fine print', { x: 45, y: 225, font: italic, size: 6 });
      const input = Buffer.from(await document.save());
      const targets = () => page.locator('[title="Click to edit text"]');
      const canvas = () => page.locator('.document-sheet canvas').last();
      const pixels = () => canvas().evaluate(el => el.toDataURL());
      const edits = [
        ['Sample Name', 355, 19], ['123 456 | hello@example.org', 326, 8.5],
        ['OVERVIEW', 300, 10.2], ['Project environment', 260, 9.2], ['Fine print', 225, 6],
      ];
      for (const rebuild of [false, true]) {
        await open('/editor');
        await upload(input);
        await targets().first().waitFor();
        if (rebuild) {
          await page.getByRole('button', { name: 'Rebuild', exact: true }).click();
          await page.getByText(/Rebuilt 1 page/).waitFor();
        }
        assert.equal(await targets().count(), 6);
        let prior = await pixels();
        for (const [text, baseline, size] of edits) {
          const index = await targets().evaluateAll((nodes, y) => nodes.findIndex(node =>
            parseFloat(node.style.left) === 45 && parseFloat(node.style.top) < y &&
            parseFloat(node.style.top) + parseFloat(node.style.height) >= y), 400 - baseline);
          assert.ok(index >= 0, text);
          await targets().nth(index).click();
          const field = page.locator('textarea:focus');
          assert.equal(await field.inputValue(), text);
          await field.evaluate(el => el.setSelectionRange(3, 3));
          await page.keyboard.type('X');
          await page.locator('canvas[data-rendered=true]').waitFor();
          const active = await pixels();
          assert.notEqual(active, prior);
          const changedOutside = await canvas().evaluate(async (el, { prior, baseline, size, right }) => {
            const img = new Image();
            img.src = prior;
            await img.decode();
            const base = document.createElement('canvas');
            base.width = el.width;
            base.height = el.height;
            const ctx = base.getContext('2d');
            ctx.drawImage(img, 0, 0);
            const a = ctx.getImageData(0, 0, el.width, el.height).data;
            const b = el.getContext('2d').getImageData(0, 0, el.width, el.height).data;
            for (let i = 0; i < a.length; i += 4) {
              if (a[i] === b[i] && a[i+1] === b[i+1] && a[i+2] === b[i+2]) continue;
              const x = (i / 4 % el.width) * 480 / el.width;
              const y = 400 - Math.floor(i / 4 / el.width) * 400 / el.height;
              if (x < 44 || x > right || y > baseline + size + 1 || y < baseline - size * .25) return true;
            }
            return false;
          }, { prior, baseline, size, right: baseline === 260 ? edge + 1 : 450 });
          assert.equal(changedOutside, false, text);
          await page.locator('.document-sheet').click({ position: { x: 10, y: 10 } });
          assert.ok((await pixels()) === active, 'Deselect changed page pixels');
          prior = active;
        }
        const saved = await download(/^Export$/);
        const [content] = await pages(saved);
        for (const [text] of edits) assert.ok(content.includes(text.slice(0, 3) + 'X' + text.slice(3)), text);
        await open('/editor');
        await upload(saved);
        await targets().first().waitFor();
        assert.equal(await targets().count(), 6);
        assert.ok((await pixels()) === prior, 'Reopening changed page pixels');
      }
    }
    if (suite === 'rebuild') {
      const fixture = await PDFDocument.create();
      const font = await fixture.embedFont('Helvetica-Bold');
      const paper = fixture.addPage([590, 500]);
      paper.drawText('FIRST LAST', { x: 38, y: 416, font, size: 33 });
      paper.drawText('Developer and designer', { x: 38, y: 379, size: 17 });
      const original = Buffer.from(await fixture.save());
      await open('/editor');
      await upload(original);
      const sections = () => page.locator('[title="Click to edit text"]');
      const rebuild = () => page.getByRole('button', { name: 'Rebuild', exact: true });
      const ocr = page.getByRole('button', { name: /Run OCR on Page/ });
      const bounds = () => sections().evaluateAll(nodes => nodes.map(el =>
        [el.style.left, el.style.top, el.style.width, el.style.height]));
      const field = () => page.getByLabel('Edit text section');
      const style = () => field().evaluate(el => [
        el.style.fontFamily, el.style.fontWeight, el.style.fontSize, el.parentElement.parentElement.style.height,
      ]);
      await sections().first().waitFor();
      const before = await bounds();
      assert.equal(before.length, 2);
      const bitmap = await page.locator('.document-sheet canvas').first().evaluate(canvas => canvas.toDataURL());
      for (const button of [ocr, ocr, rebuild()]) {
        await button.click();
        await page.getByText(/Page 1 analyzed|Rebuilt 1 page/).waitFor();
        assert.deepEqual(await bounds(), before);
        await page.getByRole('button', { name: 'Dismiss', exact: true }).click();
      }
      assert.ok(original.equals(await download(/^Export$/)));
      await sections().first().click();
      const native = await style();
      assert.match(native[0], /Helvetica/);
      assert.deepEqual(native.slice(1), ['bold', '33px', before[0][3]]);
      await field().fill('FIRST TEST');
      assert.deepEqual(await style(), native);
      await rebuild().click();
      await page.getByText(/Rebuilt 1 page/).waitFor();
      assert.equal(await field().inputValue(), 'FIRST TEST');
      assert.deepEqual(await style(), native);
      const scan = await PDFDocument.create();
      const picture = await scan.embedPng(bitmap);
      for (const hidden of [false, true]) {
        const sheet = scan.addPage([590, 500]);
        sheet.drawImage(picture, { width: 590, height: 500 });
        if (hidden) sheet.drawText('FIRST LAST', { x: 38, y: 416, size: 15, opacity: 0 });
      }
      await open('/editor');
      await upload(Buffer.from(await scan.save()));
      await rebuild().click();
      await page.getByText(/Rebuilt 2 pages/).waitFor();
      assert.equal(await sections().count(), 4);
      await page.getByRole('link', { name: 'Convert', exact: true }).click();
      await page.waitForURL('**/convert');
      await page.getByRole('link', { name: 'Edit PDF', exact: true }).click();
      await page.locator('.document-sheet').last().locator('[title="Click to edit text"]').first().waitFor();
      assert.equal(await sections().count(), 4);
      await sections().first().click();
      const estimated = await style();
      assert.equal(estimated[1], 'bold');
      assert.ok(Math.abs(parseFloat(estimated[2]) - 33) < 2, estimated.join(' '));
      await field().fill('FIRST TEST');
      assert.deepEqual(await style(), estimated);
      assert.equal((await pages(await download(/^Export$/))).length, 2);
    }
    if (suite === 'controls') {
      await open('/tools');
      assert.equal(await page.title(), 'Folix | All Tools');
      await page.getByRole('link', { name: 'Settings', exact: true }).click();
      const size = page.getByRole('combobox', { name: 'Large upload warning' });
      await size.click();
      await page.getByRole('option', { name: /500 MB/ }).click();
      assert.match(await size.innerText(), /500 MB/);
      assert.equal(await page.title(), 'Folix | Settings');
      await size.press('ArrowDown');
      await page.getByRole('listbox').waitFor();
      await page.keyboard.press('Escape');
      await page.getByRole('listbox').waitFor({ state: 'hidden' });
      await page.getByRole('link', { name: 'Merge files' }).click();
      await page.waitForFunction(() => document.title === 'Folix | Merge PDF & Images', null, { timeout: 5000 });
      await page.goBack();
      await size.waitFor();
      await page.waitForFunction(() => document.title === 'Folix | Settings', null, { timeout: 5000 });
      await open('/editor');
      await upload();
      await page.locator('[title="Click to edit text"]').first().click();
      assert.equal(await page.locator('[title="Loaded locally"]').count(), 0);
      await page.locator('[title^="Toggle Text"]').click();
      const family = page.getByRole('combobox', { name: 'Font family' });
      await family.click();
      await page.getByRole('option', { name: 'Georgia', exact: true }).click();
      assert.equal(await family.innerText(), 'Georgia');
      await page.getByRole('button', { name: 'Close PDF' }).click();
      await page.getByRole('dialog').getByText('Cancel').click();
      await page.getByLabel('Edit text section').waitFor();
    }
    if (suite === 'workspace') {
      await open('/editor');
      const example = await PDFDocument.create();
      const paper = example.addPage([500, 620]);
      const font = await example.embedFont('Times-BoldItalic');
      paper.drawText('Heading', { font, x: 42, y: 555, size: 26 });
      for (let n = 0; n < 3; n++) paper.drawText('Line ' + n, { font, x: 42, y: 495 - n * 19, size: 15 });
      const bytes = Buffer.from(await example.save());
      await upload(bytes);
      const sections = page.locator('[title="Click to edit text"]');
      await sections.first().waitFor();
      assert.equal(await sections.count(), 2);
      assert.equal(await page.getByText('sample.pdf', { exact: true }).count(), 1);
      await sections.last().click();
      const field = page.getByLabel('Edit text section');
      assert.equal(await field.inputValue(), 'Line 0\nLine 1\nLine 2');
      assert.deepEqual(await field.evaluate(el => [el.style.fontWeight, el.style.fontStyle, el.style.lineHeight]), ['bold', 'italic', '19px']);
      assert.ok(bytes.equals(await download(/^Export$/)), 'selection alone changed exported bytes');
      await field.focus();
      await field.evaluate(el => el.setSelectionRange(6, 6));
      await page.keyboard.type(' added');
      assert.equal(await field.inputValue(), 'Line 0 added\nLine 1\nLine 2');
      const rendered = page.locator('.document-sheet canvas[data-rendered=true]');
      await rendered.waitFor();
      assert.equal(await page.locator('.document-sheet svg text').count(), 0);
      assert.equal(await page.locator('[style*="z-index: 12"] > div').count(), 0);
      await field.fill('Line 9\nLine 1\nLine 2');
      await rendered.waitFor();
      const [changed] = await pages(await download(/^Export$/));
      assert.match(changed, /Line 9/);
      assert.doesNotMatch(changed, /Line 0/);
      await field.fill('Line 0\nReplacement\nLine 2');
      await page.getByRole('link', { name: 'Convert', exact: true }).click();
      await page.waitForURL('**/convert');
      assert.equal(await page.getByText('sample.pdf', { exact: true }).count(), 0);
      await page.getByRole('link', { name: 'Edit PDF', exact: true }).click();
      await field.waitFor();
      assert.match(await field.inputValue(), /Replacement/);
      const [result] = await pages(await download(/^Export$/));
      assert.match(result, /Replacement/);
      assert.equal(result.match(/Line 2/g)?.length, 1);
      await page.getByRole('button', { name: 'Close PDF' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Close PDF' }).click();
      await page.locator('[data-drop-zone]').waitFor();
      await upload();
      await sections.first().waitFor();
      assert.equal(await field.count(), 0);
      await page.getByRole('button', { name: 'Close PDF' }).click();
      await page.locator('[data-drop-zone]').waitFor();
    }
    if (suite === 'utilities') {
      await open('/convert?mode=text-to-pdf');
      await page.locator('main textarea').fill('Folix test export');
      const generated = await download(/Generate & Download PDF/);
      assert.match((await pages(generated))[0], /Folix test export/);
      await open('/convert?mode=pdf-to-text');
      await upload(generated);
      assert.match((await download(/Download Text/)).toString(), /Folix test export/);

      await open('/tools/merge-pdf');
      await page.locator('input[type=file]').first().setInputFiles([pdf, generated].map((buffer, i) => ({
        name: i + '.pdf', mimeType: 'application/pdf', buffer,
      })));
      const merged = await pages(await download(/Combine 2 Files/));
      assert.equal(merged.length, 3);
      assert.match(merged[2], /Folix test export/);
      for (const tool of ['split-pdf', 'rotate-pdf', 'extract-pages', 'delete-pages', 'crop-pages',
        'watermark-pdf', 'page-numbers', 'sanitize-pdf', 'compress-pdf']) {
        await open('/tools/' + tool);
        await upload();
        if (tool === 'compress-pdf') await page.getByRole('button', { name: /extreme/i }).click();
        const result = await download(/Execute/);
        if (tool === 'split-pdf') {
          assert.equal((await JSZip.loadAsync(result)).file(/\.pdf$/i).length, 2);
          continue;
        }
        const doc = await PDFDocument.load(result);
        assert.equal(doc.getPageCount(), ['extract-pages', 'delete-pages'].includes(tool) ? 1 : 2);
        if (tool === 'rotate-pdf') assert.ok(doc.getPages().every(p => p.getRotation().angle !== 0));
        if (tool === 'compress-pdf') assert.ok(result.length <= pdf.length);
      }
    }
    if (suite === 'routes') {
      await open('/tools');
      const links = await page.locator('main a[href^="/"]').evaluateAll(nodes => [...new Set(nodes.map(a => a.getAttribute('href')))]);
      console.log(links.length, 'mobile routes');
      assert.ok(links.length >= 39);

      for (const path of links) {
        await page.setViewportSize({ width: 390, height: 844 });
        const response = await page.goto(path);
        assert.equal(response.status(), 200, path);
        await page.locator('main').first().waitFor();
        await page.evaluate(() => document.fonts.ready);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path);
      }
    }
    assert.deepEqual(errors, []);
    console.log(suite, 'passed');
  } finally {
    await browser.close();
  }
}

const suites = ['text-fidelity', 'theme', 'rebuild', 'controls', 'word', 'office', 'editor', 'workspace', 'utilities', 'routes', 'install'];
const selected = process.argv.slice(2);
for (const name of selected.length ? selected : suites) {
  assert.ok(suites.includes(name), name);
  await run(name);
}
