import { extractTextFromPdf } from './pdfjs-loader';
import { PDFDocument } from 'pdf-lib';
import { getPdfMetadata } from './core';

export interface AccessibilityAudit {
  hasTitle: boolean;
  hasAuthor: boolean;
  hasTaggedStructure: boolean;
  hasAlternativeText: boolean;
  isSearchable: boolean;
  wcagComplianceScore: number; // 0 - 100
  recommendations: string[];
}

export interface PdfInspectionReport {
  metadata: Awaited<ReturnType<typeof getPdfMetadata>>;
  pdfVersion: string;
  isLinearized: boolean;
  hasAcroForm: boolean;
  formFieldCount: number;
  structureValid: boolean;
  accessibility: AccessibilityAudit;
  pdfACompliance: {
    isPdfAClaimed: boolean;
    conformanceLevel?: string;
    hasOutputIntent: boolean;
    isFontSubsetEmbedded: boolean;
  };
}

export async function inspectPdf(pdfBytes: Uint8Array): Promise<PdfInspectionReport> {
  const metadata = await getPdfMetadata(pdfBytes);
  const pdfDoc = await PDFDocument.load(pdfBytes);

  // Decode binary header and markers
  const decoder = new TextDecoder('latin1');
  const fileHeaderChunk = decoder.decode(pdfBytes.subarray(0, 1024));
  const fileTrailerChunk = decoder.decode(pdfBytes.subarray(Math.max(0, pdfBytes.length - 2048)));

  const versionMatch = fileHeaderChunk.match(/%PDF-(1\.[0-7]|2\.0)/);
  const pdfVersion = versionMatch ? versionMatch[1] : '1.7';

  const isLinearized = fileHeaderChunk.includes('/Linearized');
  const structureValid = fileHeaderChunk.startsWith('%PDF-') && fileTrailerChunk.includes('%%EOF');

  let formFieldCount = 0;
  let hasAcroForm = false;
  try {
    const form = pdfDoc.getForm();
    formFieldCount = form.getFields().length;
    hasAcroForm = formFieldCount > 0;
  } catch {
    hasAcroForm = false;
  }

  // Accessibility checks
  const hasTitle = Boolean(metadata.title && metadata.title.trim().length > 0);
  const hasAuthor = Boolean(metadata.author && metadata.author.trim().length > 0);
  const fullTextScan = decoder.decode(pdfBytes.subarray(0, Math.min(pdfBytes.length, 65536)));
  const hasTaggedStructure = fullTextScan.includes('/MarkInfo') || fullTextScan.includes('/StructTreeRoot');
  const hasAlternativeText = fullTextScan.includes('/Alt');

  let score = 40;
  const recommendations: string[] = [];

  if (hasTitle) score += 20;
  else recommendations.push('Add a document title to assist screen readers and assistive technology.');

  if (hasAuthor) score += 10;
  else recommendations.push('Specify document author in metadata.');

  if (hasTaggedStructure) score += 20;
  else recommendations.push('Document lacks Tagged PDF (/StructTreeRoot) reading order. Convert or tag headings for full WCAG AA compliance.');

  if (hasAlternativeText) score += 10;
  else recommendations.push('Ensure embedded illustrations and images have /Alt descriptions.');

  const isPdfAClaimed = fullTextScan.includes('pdfaid:part') || fullTextScan.includes('GTS_PDFA1');
  const hasOutputIntent = fullTextScan.includes('/OutputIntents');

  return {
    metadata,
    pdfVersion,
    isLinearized,
    hasAcroForm,
    formFieldCount,
    structureValid,
    accessibility: {
      hasTitle,
      hasAuthor,
      hasTaggedStructure,
      hasAlternativeText,
      isSearchable: Boolean((await extractTextFromPdf(pdfBytes)).trim()),
      wcagComplianceScore: Math.min(100, score),
      recommendations,
    },
    pdfACompliance: {
      isPdfAClaimed,
      conformanceLevel: isPdfAClaimed ? 'PDF/A marker (unverified)' : 'No PDF/A marker',
      hasOutputIntent,
      isFontSubsetEmbedded: /\/BaseFont\s*\/[A-Z]{6}\+/.test(fullTextScan),
    },
  };
}
