import { getPdfjs, pdfSource } from '../pdf/pdfjs-loader';

export async function pdfToSlides(bytes: Uint8Array, progress: (status: string) => void) {
  const { default: Presentation } = await import('pptxgenjs');
  const deck = new Presentation();
  const pdfjs = await getPdfjs();
  const task = pdfjs.getDocument(pdfSource(bytes));
  try {
    const pdf = await task.promise;
    let slideHeight = 0;
    const canvas = document.createElement('canvas');
    for (let i = 1; i <= pdf.numPages; i++) {
      progress(`Rendering page ${i} of ${pdf.numPages}…`);
      const page = await pdf.getPage(i);
      const view = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 2000 / Math.max(view.width, view.height) });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      if (i === 1) {
        slideHeight = Math.min(50, 10 * view.height / view.width);
        deck.defineLayout({ name: 'PDF', width: 10, height: slideHeight });
        deck.layout = 'PDF';
      }
      const ratio = Math.min(10 / view.width, slideHeight / view.height);
      const w = ratio * view.width, h = ratio * view.height;
      deck.addSlide().addImage({ data: canvas.toDataURL('image/png'), w, h, x: (10 - w) / 2, y: (slideHeight - h) / 2 });
      page.cleanup();
    }
    return new Uint8Array(await deck.write({ outputType: 'arraybuffer' }) as ArrayBuffer);
  } finally {
    await task.destroy();
  }
}
