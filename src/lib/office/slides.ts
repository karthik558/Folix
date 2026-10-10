import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import JSZip from 'jszip';

export interface SlideItem {
  id: string;
  title: string;
  subtitle?: string;
  content: string[]; // Bullet points or body text lines
  layout: 'title' | 'content' | 'two-column' | 'quote' | 'metric';
  notes?: string;
  theme?: 'vermilion' | 'dark' | 'slate' | 'minimal';
}

export interface PresentationData {
  title: string;
  author?: string;
  slides: SlideItem[];
}

/**
 * Creates a standard Microsoft PowerPoint (.pptx) file from slides.
 * Generates valid OpenXML PowerPoint structure.
 */
export async function createPptxFile(
  deck: PresentationData
): Promise<Uint8Array> {
  const zip = new JSZip();

  // 1. [Content_Types].xml
  let overrideTypes = '';
  deck.slides.forEach((_, idx) => {
    overrideTypes += `<Override PartName="/ppt/slides/slide${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>\n`;
  });

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  ${overrideTypes}
</Types>`
  );

  // 2. _rels/.rels
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  );

  // 3. ppt/_rels/presentation.xml.rels
  let presRels = '';
  deck.slides.forEach((_, idx) => {
    presRels += `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${idx + 1}.xml"/>\n`;
  });

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${presRels}
</Relationships>`
  );

  // 4. ppt/presentation.xml
  let sldIdLst = '';
  deck.slides.forEach((_, idx) => {
    sldIdLst += `<p:sldId id="${256 + idx}" r:id="rId${idx + 1}"/>\n`;
  });

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst/>
  <p:sldIdLst>
    ${sldIdLst}
  </p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
</p:presentation>`
  );

  // 5. Each slide in ppt/slides/slide{N}.xml
  deck.slides.forEach((slide, idx) => {
    const escTitle = (slide.title || 'Slide Title')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const escSubtitle = (slide.subtitle || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    const bulletsXml = slide.content
      .map(
        (line) => `<a:p>
        <a:pPr lvl="0"/>
        <a:r>
          <a:rPr lang="en-US" sz="2000"/>
          <a:t>${line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</a:t>
        </a:r>
      </a:p>`
      )
      .join('');

    zip.file(
      `ppt/slides/slide${idx + 1}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="838200" y="365125"/><a:ext cx="10515600" cy="1325563"/></a:xfrm></p:spPr>
        <p:txBody>
          <a:bodyPr/>
          <a:p><a:r><a:rPr lang="en-US" sz="3600" b="1"/><a:t>${escTitle}</a:t></a:r></a:p>
          ${escSubtitle ? `<a:p><a:r><a:rPr lang="en-US" sz="2000" i="1"/><a:t>${escSubtitle}</a:t></a:r></a:p>` : ''}
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Content"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="838200" y="1825625"/><a:ext cx="10515600" cy="4351338"/></a:xfrm></p:spPr>
        <p:txBody>
          <a:bodyPr/>
          ${bulletsXml}
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:sld>`
    );
  });

  return await zip.generateAsync({ type: 'uint8array' });
}

/**
 * Converts slide deck to landscape 16:9 presentation PDF.
 * Preserves high resolution geometry and crisp slide presentation typography.
 */
export async function convertSlidesToPdf(
  deck: PresentationData
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // 16:9 Widescreen dimensions (standard presentation aspect ratio)
  const slideWidth = 960;
  const slideHeight = 540;

  for (let i = 0; i < deck.slides.length; i++) {
    const slide = deck.slides[i];
    const page = pdfDoc.addPage([slideWidth, slideHeight]);

    // Theme background
    if (slide.theme === 'vermilion') {
      page.drawRectangle({
        x: 0,
        y: 0,
        width: slideWidth,
        height: slideHeight,
        color: rgb(0.96, 0.36, 0.16),
      });
    } else if (slide.theme === 'dark') {
      page.drawRectangle({
        x: 0,
        y: 0,
        width: slideWidth,
        height: slideHeight,
        color: rgb(0.14, 0.14, 0.16),
      });
    } else {
      // Clean ivory / white
      page.drawRectangle({
        x: 0,
        y: 0,
        width: slideWidth,
        height: slideHeight,
        color: rgb(0.98, 0.98, 0.97),
      });
    }

    const isLightText = slide.theme === 'vermilion' || slide.theme === 'dark';
    const textColorPrimary = isLightText ? rgb(1, 1, 1) : rgb(0.12, 0.12, 0.14);
    const textColorMuted = isLightText ? rgb(0.9, 0.9, 0.9) : rgb(0.45, 0.45, 0.48);
    const accentColor = isLightText ? rgb(1, 0.85, 0.6) : rgb(0.94, 0.35, 0.14);

    // Accent header ribbon
    page.drawRectangle({
      x: 60,
      y: slideHeight - 40,
      width: 48,
      height: 4,
      color: accentColor,
    });

    // Slide Number & Footer
    page.drawText(`${i + 1} / ${deck.slides.length}`, {
      x: slideWidth - 100,
      y: 35,
      size: 11,
      font: fontRegular,
      color: textColorMuted,
    });

    page.drawText('Folix Presentation Studio', {
      x: 60,
      y: 35,
      size: 11,
      font: fontRegular,
      color: textColorMuted,
    });

    if (slide.layout === 'title') {
      // Large center title
      page.drawText(slide.title, {
        x: 60,
        y: slideHeight / 2 + 30,
        size: 38,
        font: fontBold,
        color: textColorPrimary,
      });

      if (slide.subtitle) {
        page.drawText(slide.subtitle, {
          x: 60,
          y: slideHeight / 2 - 15,
          size: 18,
          font: fontRegular,
          color: textColorMuted,
        });
      }
    } else {
      // Standard Slide Header
      page.drawText(slide.title, {
        x: 60,
        y: slideHeight - 90,
        size: 26,
        font: fontBold,
        color: textColorPrimary,
      });

      if (slide.subtitle) {
        page.drawText(slide.subtitle, {
          x: 60,
          y: slideHeight - 116,
          size: 14,
          font: fontRegular,
          color: textColorMuted,
        });
      }

      // Bullets / Content Lines
      let y = slideHeight - 160;
      for (const line of slide.content) {
        page.drawCircle({
          x: 70,
          y: y + 5,
          size: 3,
          color: accentColor,
        });

        page.drawText(line, {
          x: 85,
          y,
          size: 16,
          font: fontRegular,
          color: textColorPrimary,
        });

        y -= 36;
      }
    }
  }

  return await pdfDoc.save();
}
