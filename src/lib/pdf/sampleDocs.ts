import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export async function createSampleDocumentPdf(name: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const isInvoice = name.toLowerCase().includes('gst') || name.toLowerCase().includes('invoice') || name.toLowerCase().includes('coral');
  const isResume = name.toLowerCase().includes('resume') || name.toLowerCase().includes('cv') || name.toLowerCase().includes('karthik');

  const page = doc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  if (isInvoice) {
    // Professional GST Tax Invoice
    page.drawText('TAX INVOICE', {
      x: 50,
      y: height - 50,
      size: 18,
      font: fontBold,
      color: rgb(0.12, 0.12, 0.14),
    });

    page.drawText('Invoice No: INV-2026-0891\nDate: 11-Oct-2026\nGSTIN: 32AABCU9603R1ZM', {
      x: width - 210,
      y: height - 50,
      size: 9,
      font: fontRegular,
      lineHeight: 14,
      color: rgb(0.3, 0.3, 0.35),
    });

    // Divider
    page.drawLine({
      start: { x: 50, y: height - 90 },
      end: { x: width - 50, y: height - 90 },
      thickness: 1,
      color: rgb(0.85, 0.85, 0.88),
    });

    // Billed To / Shipped To
    page.drawText('Billed To: Coral Enterprises Pvt Ltd\nAddress: Technopark Phase 3, Trivandrum\nState Code: 32 (Kerala)', {
      x: 50,
      y: height - 110,
      size: 10,
      font: fontRegular,
      lineHeight: 15,
      color: rgb(0.2, 0.2, 0.2),
    });

    // Table Header
    page.drawRectangle({
      x: 50,
      y: height - 190,
      width: width - 100,
      height: 24,
      color: rgb(0.95, 0.95, 0.97),
    });

    page.drawText('Description', { x: 60, y: height - 176, size: 9, font: fontBold });
    page.drawText('HSN', { x: 250, y: height - 176, size: 9, font: fontBold });
    page.drawText('Qty', { x: 320, y: height - 176, size: 9, font: fontBold });
    page.drawText('Rate (INR)', { x: 380, y: height - 176, size: 9, font: fontBold });
    page.drawText('Amount', { x: 470, y: height - 176, size: 9, font: fontBold });

    // Table Items
    const items = [
      { desc: 'Cloud Application Infrastructure Services', hsn: '998313', qty: '1', rate: '24,500.00', amt: '24,500.00' },
      { desc: 'Digital PDF Processing Engine License', hsn: '997331', qty: '2', rate: '12,000.00', amt: '24,000.00' },
      { desc: 'Technical Support & Maintenance', hsn: '998314', qty: '1', rate: '7,500.00', amt: '7,500.00' },
    ];

    let rowY = height - 215;
    items.forEach((item) => {
      page.drawText(item.desc, { x: 60, y: rowY, size: 9, font: fontRegular });
      page.drawText(item.hsn, { x: 250, y: rowY, size: 9, font: fontRegular });
      page.drawText(item.qty, { x: 320, y: rowY, size: 9, font: fontRegular });
      page.drawText(item.rate, { x: 380, y: rowY, size: 9, font: fontRegular });
      page.drawText(item.amt, { x: 470, y: rowY, size: 9, font: fontRegular });
      rowY -= 25;
    });

    // Subtotal & GST
    const totalsY = rowY - 20;
    page.drawLine({
      start: { x: 350, y: totalsY + 15 },
      end: { x: width - 50, y: totalsY + 15 },
      thickness: 1,
      color: rgb(0.85, 0.85, 0.88),
    });

    page.drawText('Taxable Value: INR 56,000.00', { x: 370, y: totalsY, size: 9, font: fontRegular });
    page.drawText('CGST (9%): INR 5,040.00', { x: 370, y: totalsY - 18, size: 9, font: fontRegular });
    page.drawText('SGST (9%): INR 5,040.00', { x: 370, y: totalsY - 36, size: 9, font: fontRegular });
    page.drawText('Total Invoice Amount: INR 66,080.00', { x: 350, y: totalsY - 60, size: 10, font: fontBold, color: rgb(0.83, 0.33, 0.23) });

  } else if (isResume) {
    // Professional Resume
    page.drawText('Karthik Lal', {
      x: 50,
      y: height - 50,
      size: 22,
      font: fontBold,
      color: rgb(0.12, 0.12, 0.14),
    });

    page.drawText('Senior Software Engineer & Product Architect', {
      x: 50,
      y: height - 70,
      size: 11,
      font: fontRegular,
      color: rgb(0.83, 0.33, 0.23),
    });

    page.drawText('karthik@example.com  •  +91 98765 43210  •  Bengaluru, India  •  portfolio.dev', {
      x: 50,
      y: height - 88,
      size: 9,
      font: fontRegular,
      color: rgb(0.4, 0.4, 0.45),
    });

    page.drawLine({
      start: { x: 50, y: height - 100 },
      end: { x: width - 50, y: height - 100 },
      thickness: 1,
      color: rgb(0.85, 0.85, 0.88),
    });

    page.drawText('EXECUTIVE SUMMARY', { x: 50, y: height - 120, size: 10, font: fontBold });
    page.drawText(
      'Full-stack engineer with 7+ years of experience engineering high-performance web applications,\ndistributed systems, and document processing studios. Proven track record of architecting client-side\nsecure solutions with WebAssembly, PDF.js, and modern React ecosystems.',
      { x: 50, y: height - 138, size: 9, font: fontRegular, lineHeight: 14 }
    );

    page.drawText('EXPERIENCE', { x: 50, y: height - 190, size: 10, font: fontBold });
    page.drawText('Lead Systems Engineer — Vertex Technologies', { x: 50, y: height - 208, size: 10, font: fontBold });
    page.drawText('2022 — Present  |  Bengaluru', { x: width - 180, y: height - 208, size: 8, font: fontRegular, color: rgb(0.5, 0.5, 0.5) });
    page.drawText('• Architected end-to-end document engine processing 50M+ annual workflows with zero server lag.', { x: 60, y: height - 224, size: 9, font: fontRegular });
    page.drawText('• Spearheaded adoption of client-side privacy-first processing, reducing server costs by 45%.', { x: 60, y: height - 238, size: 9, font: fontRegular });

    page.drawText('Senior Frontend Developer — Apex Solutions', { x: 50, y: height - 265, size: 10, font: fontBold });
    page.drawText('2019 — 2022  |  Kochi', { x: width - 180, y: height - 265, size: 8, font: fontRegular, color: rgb(0.5, 0.5, 0.5) });
    page.drawText('• Built interactive vector annotation canvases and cryptographic digital signature workflows.', { x: 60, y: height - 281, size: 9, font: fontRegular });
    page.drawText('• Optimized browser rendering pipeline delivering 60fps interaction on large complex documents.', { x: 60, y: height - 295, size: 9, font: fontRegular });

    page.drawText('CORE SKILLS', { x: 50, y: height - 330, size: 10, font: fontBold });
    page.drawText('TypeScript, React, Next.js, WebAssembly, PDF.js, Canvas 2D, Node.js, Python, TailwindCSS', { x: 50, y: height - 348, size: 9, font: fontRegular });

  } else {
    // Default Professional Document
    page.drawText(name.replace(/\.pdf$/i, ''), {
      x: 50,
      y: height - 60,
      size: 18,
      font: fontBold,
      color: rgb(0.12, 0.12, 0.14),
    });

    page.drawText('Executive Document  •  Confidential & Internal', {
      x: 50,
      y: height - 80,
      size: 9,
      font: fontRegular,
      color: rgb(0.4, 0.4, 0.45),
    });

    page.drawLine({
      start: { x: 50, y: height - 95 },
      end: { x: width - 50, y: height - 95 },
      thickness: 1,
      color: rgb(0.85, 0.85, 0.88),
    });

    page.drawText(
      'This document contains verified client-side records. All text lines and data elements within\nthis document are fully editable directly in the Folix PDF Studio canvas.\n\nClick on any text or use the Text tool to modify existing content.',
      { x: 50, y: height - 125, size: 10, font: fontRegular, lineHeight: 16 }
    );
  }

  return await doc.save();
}
