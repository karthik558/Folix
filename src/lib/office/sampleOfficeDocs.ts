import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { createDocxFile } from './word';

/**
 * Creates realistic sample Excel document bytes (.xlsx) for demo or fallback.
 */
export async function createSampleExcelDoc(name: string): Promise<Uint8Array> {
  const wb = XLSX.utils.book_new();

  const isInventory = name.toLowerCase().includes('inventory') || name.toLowerCase().includes('audit');
  let aoa: any[][];

  if (isInventory) {
    aoa = [
      ['SKU', 'Product Description', 'Category', 'Quantity', 'Unit Cost ($)', 'Total Value ($)', 'Status'],
      ['SKU-1001', 'Apple MacBook Pro 16" M3', 'Hardware', 12, 2499.00, 29988.00, 'In Stock'],
      ['SKU-1002', 'Dell UltraSharp 32" 4K', 'Monitors', 24, 689.50, 16548.00, 'In Stock'],
      ['SKU-1003', 'Logitech MX Master 3S', 'Peripherals', 65, 99.99, 6499.35, 'In Stock'],
      ['SKU-1004', 'Keychron Q1 Pro Mechanical', 'Peripherals', 40, 199.00, 7960.00, 'In Stock'],
      ['SKU-1005', 'CalDigit TS4 Thunderbolt Dock', 'Accessories', 15, 379.99, 5699.85, 'Low Stock'],
      ['SKU-1006', 'Sony WH-1000XM5 Headset', 'Audio', 32, 399.00, 12768.00, 'In Stock'],
      ['SKU-1007', 'Herman Miller Aeron Chair', 'Furniture', 8, 1295.00, 10360.00, 'Critical'],
      ['TOTAL', '', '', 196, '', 89823.20, 'Audited'],
    ];
  } else {
    aoa = [
      ['Month', 'Revenue ($)', 'Operating Expenses ($)', 'Net Margin ($)', 'Growth (%)'],
      ['January', 45000, 28000, 17000, '12%'],
      ['February', 52000, 31000, 21000, '15%'],
      ['March', 61000, 34500, 26500, '17%'],
      ['April', 68500, 37000, 31500, '12%'],
      ['May', 74000, 39200, 34800, '8%'],
      ['June', 85000, 42000, 43000, '15%'],
      ['TOTAL', 385500, 211700, 173800, '13.2% avg'],
    ];
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return new Uint8Array(buffer);
}

/**
 * Creates realistic sample Word document bytes (.docx) for demo or fallback.
 */
export async function createSampleWordDoc(name: string): Promise<Uint8Array> {
  const title = name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');
  const content = `# ${title}

## Executive Summary
This document outlines operational milestones, infrastructure optimizations, and technical objectives for the current deployment cycle. By transitioning key document and presentation workflows entirely into private, client-side browser operations, our security footprint and operational throughput have shown marked improvements.

## Infrastructure Highlights
- Universal Client-Side Engine: 100% private, zero cloud or server latency.
- Office Suite Integration: Seamless processing for Word (.docx), Excel (.xlsx), and PowerPoint (.pptx).
- Cross-Format Conversion: Direct high-fidelity PDF, image, and office transformation pipelines.

## Operational Milestones
1. Full client-side Word processing with native OpenXML packaging.
2. Reactive spreadsheet computation engine with formula evaluation and Excel import/export.
3. Multi-slide presentation designer with live visual previews and PDF/presentation export.
4. Cryptographic AES-256 PDF encryption and digital signature workflows.

## Next Steps
All engineering units are directed to complete phase-two validation audits before the upcoming quarterly review. Detailed metrics and verification test results are logged in our central repository.

Report finalized by IT Operations Management.`;

  return createDocxFile({
    title,
    content,
  });
}

/**
 * Creates realistic sample PowerPoint presentation bytes (.pptx) for demo or fallback.
 */
export async function createSamplePowerPointDoc(name: string): Promise<Uint8Array> {
  const title = name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');
  const zip = new JSZip();

  // Basic minimal OpenXML presentation archive
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
  <Override PartName="/ppt/slides/slide2.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
  <Override PartName="/ppt/slides/slide3.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  );

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide3.xml"/>
</Relationships>`
  );

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:sldIdLst>
    <p:sldId id="256" r:id="rId1"/>
    <p:sldId id="257" r:id="rId2"/>
    <p:sldId id="258" r:id="rId3"/>
  </p:sldIdLst>
</p:presentation>`
  );

  const makeSlideXml = (slideTitle: string, subtitle: string, bullets: string[]) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
  xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:sp>
        <p:txBody>
          <a:p><a:r><a:t>${slideTitle}</a:t></a:r></a:p>
          ${subtitle ? `<a:p><a:r><a:t>${subtitle}</a:t></a:r></a:p>` : ''}
          ${bullets.map((b) => `<a:p><a:r><a:t>${b}</a:t></a:r></a:p>`).join('\n          ')}
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:sld>`;

  zip.file(
    'ppt/slides/slide1.xml',
    makeSlideXml(title, 'Executive Overview & Strategic Architecture', [
      'Client-side operational sovereignty',
      'Unified PDF and Office document workspace',
    ])
  );

  zip.file(
    'ppt/slides/slide2.xml',
    makeSlideXml('Key Achievements & Milestones', 'Deliverables Completed', [
      'Zero-latency browser compilation',
      'Dynamic formula computation in spreadsheets',
      'Native OpenXML Word & PowerPoint generation',
      'Private enterprise-grade encryption',
    ])
  );

  zip.file(
    'ppt/slides/slide3.xml',
    makeSlideXml('Strategic Roadmap & Next Steps', 'Q4 2026 Deliverables', [
      'Desktop drag-and-drop workspace enhancement',
      'Real-time collaborative editing pipelines',
      'Continuous performance and memory profiling',
    ])
  );

  const buffer = await zip.generateAsync({ type: 'uint8array' });
  return buffer;
}
