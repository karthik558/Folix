import { cpSync, readdirSync } from 'node:fs';

// Always ship matching worker, decoder and data versions with the JS packages.
function copy(module, source, destination = source) {
  cpSync(`node_modules/${module}/${source}`, `public/engines/${destination}`, { recursive: true });
}
copy('pdfjs-dist', 'build/pdf.worker.min.mjs', 'pdf.worker.min.mjs');
for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) copy('pdfjs-dist', dir);
const office = '@matbee/libreoffice-converter';
for (const file of ['soffice.js', 'soffice.worker.js', 'soffice.data', 'soffice.wasm']) {
  copy(office, 'wasm/' + file, 'office/' + file);
}
copy(office, 'dist/browser.worker.global.js', 'office/worker.js');
copy('tesseract.js', 'dist/worker.min.js', 'ocr/worker.min.js');
for (const lang of ['eng', 'spa', 'fra', 'deu', 'ita', 'por', 'chi_sim', 'jpn']) {
  copy('@tesseract.js-data/' + lang, '4.0.0/' + lang + '.traineddata.gz', 'ocr/' + lang + '.traineddata.gz');
}
for (const file of readdirSync('node_modules/tesseract.js-core')) {
  if (file.endsWith('-lstm.wasm.js')) copy('tesseract.js-core', file, 'ocr/' + file);
}
