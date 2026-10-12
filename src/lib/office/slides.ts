import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import JSZip from 'jszip';

export interface SlideMediaItem {
  id: string;
  type: 'image' | 'video' | 'audio';
  name?: string;
  dataUrl: string; // Base64 Data URL for zero-cloud client-side display & playback
  mimeType: string;
  width?: number;
  height?: number;
  caption?: string;
}

export interface SlideShapeItem {
  id: string;
  type: 'card' | 'banner' | 'rectangle';
  title?: string;
  text?: string;
  fillColor?: string;
  textColor?: string;
  borderColor?: string;
}

export interface SlideItem {
  id: string;
  title: string;
  subtitle?: string;
  content: string[]; // Bullet points or body text lines
  layout: 'title' | 'content' | 'two-column' | 'quote' | 'metric' | 'media';
  notes?: string;
  theme?: 'vermilion' | 'dark' | 'slate' | 'minimal' | 'custom';
  backgroundColor?: string;
  textColor?: string;
  media?: SlideMediaItem[];
  shapes?: SlideShapeItem[];
}

export interface PresentationData {
  title: string;
  author?: string;
  slides: SlideItem[];
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    const r = parseInt(clean.substring(0, 2), 16) / 255;
    const g = parseInt(clean.substring(2, 4), 16) / 255;
    const b = parseInt(clean.substring(4, 6), 16) / 255;
    if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
      return { r, g, b };
    }
  }
  return null;
}

function isDarkHex(hex: string): boolean {
  const rgbVal = hexToRgb(hex);
  if (!rgbVal) return false;
  // Perceived luminance formula
  const lum = 0.299 * rgbVal.r + 0.587 * rgbVal.g + 0.114 * rgbVal.b;
  return lum < 0.5;
}

/**
 * Robust OpenXML PowerPoint (.pptx) parser.
 * Extracts slides, embedded media (images, videos, audio), shapes, backgrounds, and text formatting.
 */
export async function parsePptxFile(bytes: Uint8Array): Promise<PresentationData> {
  const zip = await JSZip.loadAsync(bytes);

  // 1. Find all slide files
  const slideFiles = Object.keys(zip.files)
    .filter((f) => /^ppt\/slides\/slide\d+\.xml$/i.test(f))
    .sort((a, b) => {
      const numA = parseInt(a.match(/\d+/)?.[0] || '0', 10);
      const numB = parseInt(b.match(/\d+/)?.[0] || '0', 10);
      return numA - numB;
    });

  // Extract presentation title if available
  let presTitle = 'Imported Presentation';
  const presXmlFile = zip.file('ppt/presentation.xml');
  if (presXmlFile) {
    const presXml = await presXmlFile.async('text');
    const firstTitleMatch = presXml.match(/<p:title[^>]*>([\s\S]*?)<\/p:title>/i);
    if (firstTitleMatch) {
      presTitle = firstTitleMatch[1].replace(/<[^>]+>/g, '').trim();
    }
  }

  const slides: SlideItem[] = [];

  for (let idx = 0; idx < slideFiles.length; idx++) {
    const slidePath = slideFiles[idx];
    const slideNum = slidePath.match(/\d+/)?.[0] || `${idx + 1}`;
    const slideXml = await zip.files[slidePath].async('text');

    // 2. Load relationships for this slide (ppt/slides/_rels/slide{N}.xml.rels)
    const relsPath = `ppt/slides/_rels/slide${slideNum}.xml.rels`;
    const relsFile = zip.file(relsPath);
    const relsMap: Record<string, { target: string; type: string }> = {};

    if (relsFile) {
      const relsXml = await relsFile.async('text');
      const relMatches = relsXml.matchAll(/<Relationship\s+([^>]+)\/?>/gi);
      for (const m of relMatches) {
        const attrs = m[1];
        const idMatch = attrs.match(/Id="([^"]+)"/i);
        const typeMatch = attrs.match(/Type="([^"]+)"/i);
        const targetMatch = attrs.match(/Target="([^"]+)"/i);
        if (idMatch && targetMatch) {
          relsMap[idMatch[1]] = {
            target: targetMatch[1],
            type: typeMatch ? typeMatch[1] : '',
          };
        }
      }
    }

    // 3. Extract Embedded Media (Images, Videos, Audio)
    const slideMedia: SlideMediaItem[] = [];

    for (const [rId, rel] of Object.entries(relsMap)) {
      // Resolve path in zip (e.g., "../media/image1.png" -> "ppt/media/image1.png")
      let mediaZipPath = rel.target;
      if (mediaZipPath.startsWith('../')) {
        mediaZipPath = 'ppt/' + mediaZipPath.replace(/^\.\.\//, '');
      } else if (!mediaZipPath.startsWith('ppt/')) {
        mediaZipPath = 'ppt/slides/' + mediaZipPath;
      }

      const mediaFile = zip.file(mediaZipPath);
      if (mediaFile) {
        const lowerName = mediaZipPath.toLowerCase();
        let mediaType: 'image' | 'video' | 'audio' = 'image';
        let mimeType = 'image/png';

        if (lowerName.endsWith('.png')) {
          mimeType = 'image/png';
        } else if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) {
          mimeType = 'image/jpeg';
        } else if (lowerName.endsWith('.svg')) {
          mimeType = 'image/svg+xml';
        } else if (lowerName.endsWith('.gif')) {
          mimeType = 'image/gif';
        } else if (lowerName.endsWith('.webp')) {
          mimeType = 'image/webp';
        } else if (lowerName.endsWith('.mp4')) {
          mediaType = 'video';
          mimeType = 'video/mp4';
        } else if (lowerName.endsWith('.webm')) {
          mediaType = 'video';
          mimeType = 'video/webm';
        } else if (lowerName.endsWith('.mov')) {
          mediaType = 'video';
          mimeType = 'video/quicktime';
        } else if (lowerName.endsWith('.mp3')) {
          mediaType = 'audio';
          mimeType = 'audio/mp3';
        } else if (lowerName.endsWith('.wav')) {
          mediaType = 'audio';
          mimeType = 'audio/wav';
        } else if (lowerName.endsWith('.m4a')) {
          mediaType = 'audio';
          mimeType = 'audio/mp4';
        }

        try {
          const base64 = await mediaFile.async('base64');
          const dataUrl = `data:${mimeType};base64,${base64}`;
          const fileName = mediaZipPath.split('/').pop() || `media-${slideNum}-${rId}`;

          slideMedia.push({
            id: `media-${idx + 1}-${rId}`,
            type: mediaType,
            name: fileName,
            dataUrl,
            mimeType,
          });
        } catch (e) {
          console.warn('Error reading slide media:', mediaZipPath, e);
        }
      }
    }

    // 4. Extract Background Color & Theme
    let backgroundColor: string | undefined = undefined;
    let theme: 'vermilion' | 'dark' | 'slate' | 'minimal' | 'custom' = 'minimal';

    const bgMatch = slideXml.match(/<p:bg[\s\S]*?<a:srgbClr\s+val="([A-Fa-f0-9]{6})"/i);
    if (bgMatch) {
      backgroundColor = `#${bgMatch[1]}`;
      if (isDarkHex(backgroundColor)) {
        theme = 'dark';
      } else if (bgMatch[1].toUpperCase().startsWith('F4') || bgMatch[1].toUpperCase().startsWith('FF')) {
        theme = 'vermilion';
      } else {
        theme = 'custom';
      }
    }

    // 5. Extract Shapes, Cards, and Text
    const slideShapes: SlideShapeItem[] = [];

    // Parse all shape elements <p:sp>
    const shapeRegex = /<p:sp>([\s\S]*?)<\/p:sp>/gi;
    let shapeMatch: RegExpExecArray | null;

    let slideTitle = '';
    let slideSubtitle = '';
    const bodyBullets: string[] = [];

    while ((shapeMatch = shapeRegex.exec(slideXml)) !== null) {
      const spXml = shapeMatch[1];

      // Check placeholder type
      const isTitlePh = /<p:ph[^>]*type="(?:title|ctrTitle)"/i.test(spXml);
      const isSubTitlePh = /<p:ph[^>]*type="subTitle"/i.test(spXml);

      // Check shape fill color
      const spFillMatch = spXml.match(/<p:spPr>[\s\S]*?<a:solidFill>[\s\S]*?<a:srgbClr\s+val="([A-Fa-f0-9]{6})"/i);
      const spColorHex = spFillMatch ? `#${spFillMatch[1]}` : undefined;

      // Extract text lines from this shape
      const paragraphs = spXml.match(/<a:p>([\s\S]*?)<\/a:p>/gi) || [];
      const paraTexts: string[] = [];

      for (const p of paragraphs) {
        const textRuns = p.match(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi) || [];
        const fullPara = textRuns
          .map((t) => t.replace(/<[^>]+>/g, '').trim())
          .filter((t) => t.length > 0)
          .join(' ');
        if (fullPara.length > 0) {
          paraTexts.push(fullPara);
        }
      }

      if (paraTexts.length === 0) continue;

      if (isTitlePh && !slideTitle) {
        slideTitle = paraTexts[0];
        if (paraTexts.length > 1 && !slideSubtitle) {
          slideSubtitle = paraTexts.slice(1).join(' ');
        }
      } else if (isSubTitlePh && !slideSubtitle) {
        slideSubtitle = paraTexts.join(' ');
      } else if (spColorHex && paraTexts.length > 0) {
        // Rich card / colored shape block
        slideShapes.push({
          id: `shape-${idx + 1}-${slideShapes.length + 1}`,
          type: 'card',
          title: paraTexts[0],
          text: paraTexts.slice(1).join(' ') || undefined,
          fillColor: spColorHex,
          textColor: isDarkHex(spColorHex) ? '#FFFFFF' : '#111827',
        });
      } else {
        bodyBullets.push(...paraTexts);
      }
    }

    // Fallback if title was not explicitly tagged in placeholder
    if (!slideTitle && bodyBullets.length > 0) {
      slideTitle = bodyBullets.shift() || `Slide ${idx + 1}`;
    }
    if (!slideSubtitle && bodyBullets.length > 1 && idx === 0) {
      slideSubtitle = bodyBullets.shift() || '';
    }

    // Default title if slide only has images/videos
    if (!slideTitle) {
      slideTitle = slideMedia.length > 0 ? `Slide ${idx + 1} (Media Showcase)` : `Slide ${idx + 1}`;
    }

    // Determine layout
    let layout: SlideItem['layout'] = 'content';
    if (idx === 0 && !bodyBullets.length && slideMedia.length === 0) {
      layout = 'title';
    } else if (slideMedia.length > 0 && bodyBullets.length === 0) {
      layout = 'media';
    } else if (bodyBullets.length > 4) {
      layout = 'two-column';
    }

    // Set first slide title as presentation title if still default
    if (idx === 0 && slideTitle && presTitle === 'Imported Presentation') {
      presTitle = slideTitle;
    }

    slides.push({
      id: `slide-${idx + 1}`,
      title: slideTitle,
      subtitle: slideSubtitle || undefined,
      content: bodyBullets,
      layout,
      theme,
      backgroundColor,
      media: slideMedia.length > 0 ? slideMedia : undefined,
      shapes: slideShapes.length > 0 ? slideShapes : undefined,
    });
  }

  if (slides.length === 0) {
    // Fallback slide
    slides.push({
      id: 'slide-1',
      title: presTitle,
      subtitle: 'Imported presentation slide',
      content: ['Loaded presentation content'],
      layout: 'title',
      theme: 'minimal',
    });
  }

  return {
    title: presTitle,
    slides,
  };
}

/**
 * Creates a standard Microsoft PowerPoint (.pptx) file from slides.
 * Generates valid OpenXML PowerPoint structure with embedded images and custom backgrounds.
 */
export async function createPptxFile(deck: PresentationData): Promise<Uint8Array> {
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
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  <Default Extension="jpg" ContentType="image/jpeg"/>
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

    // Handle background color
    let bgXml = '';
    if (slide.backgroundColor) {
      const cleanHex = slide.backgroundColor.replace('#', '').toUpperCase();
      bgXml = `<p:bg><p:bgPr><a:solidFill><a:srgbClr val="${cleanHex}"/></a:solidFill></p:bgPr></p:bg>`;
    } else if (slide.theme === 'vermilion') {
      bgXml = `<p:bg><p:bgPr><a:solidFill><a:srgbClr val="F45D22"/></a:solidFill></p:bgPr></p:bg>`;
    } else if (slide.theme === 'dark') {
      bgXml = `<p:bg><p:bgPr><a:solidFill><a:srgbClr val="18181B"/></a:solidFill></p:bgPr></p:bg>`;
    }

    // Slide rels and media pictures
    let slideRelsXml = '';
    let picXml = '';
    if (slide.media && slide.media.length > 0) {
      slide.media.forEach((m, mIdx) => {
        if (m.type === 'image' && m.dataUrl.includes('base64,')) {
          const base64Data = m.dataUrl.split('base64,')[1];
          const imgExt = m.mimeType.includes('jpeg') || m.mimeType.includes('jpg') ? 'jpeg' : 'png';
          const imgFileName = `image_${idx + 1}_${mIdx + 1}.${imgExt}`;
          zip.file(`ppt/media/${imgFileName}`, base64Data, { base64: true });

          const rId = `rIdMedia${mIdx + 1}`;
          slideRelsXml += `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${imgFileName}"/>\n`;

          picXml += `
          <p:pic>
            <p:nvPicPr>
              <p:cNvPr id="${10 + mIdx}" name="${m.name || 'Image'}"/>
              <p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr>
              <p:nvPr/>
            </p:nvPicPr>
            <p:blipFill>
              <a:blip r:embed="${rId}"/>
              <a:stretch><a:fillRect/></a:stretch>
            </p:blipFill>
            <p:spPr>
              <a:xfrm>
                <a:off x="${6000000 + mIdx * 500000}" y="1825625"/>
                <a:ext cx="5000000" cy="3800000"/>
              </a:xfrm>
              <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
            </p:spPr>
          </p:pic>`;
        }
      });
    }

    if (slideRelsXml) {
      zip.file(
        `ppt/slides/_rels/slide${idx + 1}.xml.rels`,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${slideRelsXml}
</Relationships>`
      );
    }

    zip.file(
      `ppt/slides/slide${idx + 1}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    ${bgXml}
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
        <p:spPr><a:xfrm><a:off x="838200" y="1825625"/><a:ext cx="5000000" cy="4351338"/></a:xfrm></p:spPr>
        <p:txBody>
          <a:bodyPr/>
          ${bulletsXml}
        </p:txBody>
      </p:sp>
      ${picXml}
    </p:spTree>
  </p:cSld>
</p:sld>`
    );
  });

  return await zip.generateAsync({ type: 'uint8array' });
}

/**
 * Converts slide deck to landscape 16:9 presentation PDF.
 * Preserves high resolution geometry, background styling, embedded images, and crisp typography.
 */
export async function convertSlidesToPdf(deck: PresentationData): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // 16:9 Widescreen dimensions (standard presentation aspect ratio)
  const slideWidth = 960;
  const slideHeight = 540;

  for (let i = 0; i < deck.slides.length; i++) {
    const slide = deck.slides[i];
    const page = pdfDoc.addPage([slideWidth, slideHeight]);

    // Background color rendering
    let bgColor = rgb(0.98, 0.98, 0.97);
    let isLightText = false;

    if (slide.backgroundColor) {
      const rgbParsed = hexToRgb(slide.backgroundColor);
      if (rgbParsed) {
        bgColor = rgb(rgbParsed.r, rgbParsed.g, rgbParsed.b);
        isLightText = isDarkHex(slide.backgroundColor);
      }
    } else if (slide.theme === 'vermilion') {
      bgColor = rgb(0.96, 0.36, 0.16);
      isLightText = true;
    } else if (slide.theme === 'dark') {
      bgColor = rgb(0.14, 0.14, 0.16);
      isLightText = true;
    }

    page.drawRectangle({
      x: 0,
      y: 0,
      width: slideWidth,
      height: slideHeight,
      color: bgColor,
    });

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

    // Embed slide image if available
    let hasDrawnImage = false;
    if (slide.media && slide.media.length > 0) {
      const imgMedia = slide.media.find((m) => m.type === 'image');
      if (imgMedia && imgMedia.dataUrl.includes('base64,')) {
        try {
          const rawBase64 = imgMedia.dataUrl.split('base64,')[1];
          const imageBytes = Uint8Array.from(atob(rawBase64), (c) => c.charCodeAt(0));
          const isJpg = imgMedia.mimeType.includes('jpeg') || imgMedia.mimeType.includes('jpg');
          const embeddedImage = isJpg
            ? await pdfDoc.embedJpg(imageBytes)
            : await pdfDoc.embedPng(imageBytes);

          const maxImgWidth = 380;
          const maxImgHeight = 300;
          const dims = embeddedImage.scaleToFit(maxImgWidth, maxImgHeight);

          page.drawImage(embeddedImage, {
            x: slideWidth - dims.width - 60,
            y: (slideHeight - dims.height) / 2 - 10,
            width: dims.width,
            height: dims.height,
          });
          hasDrawnImage = true;
        } catch (imgErr) {
          console.warn('PDF slide image embed failed:', imgErr);
        }
      }
    }

    const contentWidth = hasDrawnImage ? slideWidth - 520 : slideWidth - 120;

    if (slide.layout === 'title') {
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

      // Bullets
      let y = slideHeight - 160;
      for (const line of slide.content) {
        if (y < 60) break;
        page.drawCircle({
          x: 70,
          y: y + 5,
          size: 3,
          color: accentColor,
        });

        const trimmedLine = line.length > 55 && hasDrawnImage ? line.substring(0, 52) + '...' : line;
        page.drawText(trimmedLine, {
          x: 85,
          y,
          size: 15,
          font: fontRegular,
          color: textColorPrimary,
        });

        y -= 34;
      }
    }
  }

  return await pdfDoc.save();
}
