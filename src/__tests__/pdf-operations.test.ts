import { describe, it, expect } from 'vitest';
import { createBlankPdf, getPdfMetadata, sanitizePdfMetadata, sanitizeTextForPdf } from '../lib/pdf/core';
import {
  mergePdfs,
  splitPdf,
  reorderPages,
  rotatePages,
  deletePages,
  extractPages,
  parsePageRangeString,
  combineFilesToPdf,
  combinePagesFromDocs,
} from '../lib/pdf/organize';
import { compressPdf } from '../lib/pdf/compress';
import { addWatermark, addPageNumbers } from '../lib/pdf/annotations';
import {
  generateSelfSignedCertificate,
  computeDocumentDigestHex,
  applyCryptographicSignature,
} from '../lib/pdf/sign';
import {
  addNewFormFields,
  getFormFields,
  fillFormFields,
  flattenForm,
} from '../lib/pdf/forms';
import { textToPdf, csvToPdf } from '../lib/pdf/convert';
import { inspectPdf } from '../lib/pdf/inspect';
import { applyTrueRedactions } from '../lib/pdf/redact';

describe('OpenPDF Studio Core Engines', () => {
  it('1. Creates blank PDF and reads metadata correctly', async () => {
    const bytes = await createBlankPdf({ pageCount: 3, title: 'Test Document' });
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.byteLength).toBeGreaterThan(500);

    const meta = await getPdfMetadata(bytes);
    expect(meta.pageCount).toBe(3);
    expect(meta.title).toBe('Test Document');
    expect(meta.creator).toBe('Folix');
  });

  it('2. Merges three PDFs and verifies page count', async () => {
    const doc1 = await createBlankPdf({ pageCount: 2, title: 'Part 1' });
    const doc2 = await createBlankPdf({ pageCount: 1, title: 'Part 2' });
    const doc3 = await createBlankPdf({ pageCount: 3, title: 'Part 3' });

    const merged = await mergePdfs([doc1, doc2, doc3]);
    const meta = await getPdfMetadata(merged);
    expect(meta.pageCount).toBe(6);
  });

  it('2b. Combines mixed PDFs and images into a single document in custom order', async () => {
    const doc1 = await createBlankPdf({ pageCount: 2, title: 'Document A' });
    const doc2 = await createBlankPdf({ pageCount: 1, title: 'Document B' });
    // Valid 1x1 PNG base64 data URI
    const pngDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    const combined = await combineFilesToPdf([
      { name: 'doc1.pdf', type: 'pdf', bytes: doc1 },
      { name: 'photo.png', type: 'image', bytes: new Uint8Array(), dataUrl: pngDataUrl },
      { name: 'doc2.pdf', type: 'pdf', bytes: doc2 },
    ]);

    const meta = await getPdfMetadata(combined);
    // 2 pages from doc1 + 1 page from image + 1 page from doc2 = 4 pages
    expect(meta.pageCount).toBe(4);
    expect(meta.creator).toBe('Folix');
  });

  it('2c. Combines specific pages across multiple documents in arbitrary order', async () => {
    const docA = await createBlankPdf({ pageCount: 3, title: 'Source A' });
    const docB = await createBlankPdf({ pageCount: 2, title: 'Source B' });

    // Pick: docB page 1, docA page 0, docB page 0
    const stitched = await combinePagesFromDocs([docA, docB], [
      { sourceDocIndex: 1, pageIndex: 1 },
      { sourceDocIndex: 0, pageIndex: 0 },
      { sourceDocIndex: 1, pageIndex: 0 },
    ]);

    const meta = await getPdfMetadata(stitched);
    expect(meta.pageCount).toBe(3);
  });

  it('3. Splits PDF by custom range and extracts pages', async () => {
    const doc = await createBlankPdf({ pageCount: 5 });

    // Parse ranges helper
    const parsed = parsePageRangeString('1-2, 4-5', 5);
    expect(parsed).toEqual([0, 1, 3, 4]);

    const splits = await splitPdf(doc, '1-2; 3; 4-5');
    expect(splits.length).toBe(3);

    const metaPart1 = await getPdfMetadata(splits[0].bytes);
    expect(metaPart1.pageCount).toBe(2);

    const metaPart2 = await getPdfMetadata(splits[1].bytes);
    expect(metaPart2.pageCount).toBe(1);

    const metaPart3 = await getPdfMetadata(splits[2].bytes);
    expect(metaPart3.pageCount).toBe(2);
  });

  it('4. Reorders, rotates, and deletes pages', async () => {
    const doc = await createBlankPdf({ pageCount: 4 });

    // Reorder: 3, 2, 1, 0
    const reordered = await reorderPages(doc, [3, 2, 1, 0]);
    const metaReordered = await getPdfMetadata(reordered);
    expect(metaReordered.pageCount).toBe(4);

    // Rotate page 0 by 90 degrees
    const rotated = await rotatePages(doc, { 0: 90 });
    expect(rotated).toBeInstanceOf(Uint8Array);

    // Delete pages 1 and 2
    const deleted = await deletePages(doc, [1, 2]);
    const metaDeleted = await getPdfMetadata(deleted);
    expect(metaDeleted.pageCount).toBe(2);

    // Extract pages 0 and 3
    const extracted = await extractPages(doc, [0, 3]);
    const metaExtracted = await getPdfMetadata(extracted);
    expect(metaExtracted.pageCount).toBe(2);
  });

  it('5. Compresses PDF and reports actual sizes honestly', async () => {
    const doc = await createBlankPdf({ pageCount: 2, title: 'Uncompressed' });
    const result = await compressPdf(doc, 'balanced');

    expect(result.originalSize).toBe(doc.byteLength);
    expect(result.outputBytes).toBeInstanceOf(Uint8Array);
    // Never claims reduction if resulting file is not smaller
    if (!result.isReduced) {
      expect(result.reductionPercentage).toBe(0);
      expect(result.outputBytes.byteLength).toBe(doc.byteLength);
    } else {
      expect(result.reductionPercentage).toBeGreaterThan(0);
    }
  });

  it('6. Adds watermarks and page numbers', async () => {
    const doc = await createBlankPdf({ pageCount: 3 });

    const watermarked = await addWatermark(doc, {
      text: 'CONFIDENTIAL',
      fontSize: 48,
      opacity: 0.3,
    });
    expect(watermarked.byteLength).toBeGreaterThan(doc.byteLength);

    const numbered = await addPageNumbers(watermarked, {
      position: 'bottom-center',
      format: 'page_of_total',
    });
    expect(numbered.byteLength).toBeGreaterThan(watermarked.byteLength);
  });

  it('7. Generates X.509 certificate and creates cryptographic digital signature', async () => {
    const doc = await createBlankPdf({ pageCount: 1, title: 'Contract' });

    // Generate local RSA 2048-bit certificate
    const cert = generateSelfSignedCertificate('Alice Smith', 'Acme Corp', 'US');
    expect(cert.certificatePem).toContain('-----BEGIN CERTIFICATE-----');
    expect(cert.privateKeyPem).toContain('-----BEGIN RSA PRIVATE KEY-----');
    expect(cert.info.commonName).toBe('Alice Smith');
    expect(cert.info.sha256Fingerprint).toBeDefined();

    // Compute digest and apply cryptographic signature
    const digest = computeDocumentDigestHex(doc);
    expect(digest.length).toBe(64); // SHA-256 hex string

    const signed = await applyCryptographicSignature(
      doc,
      cert.privateKeyPem,
      cert.certificatePem,
      {
        signerName: 'Alice Smith',
        reason: 'Approval of master contract',
      }
    );

    expect(signed.signedBytes).toBeInstanceOf(Uint8Array);
    expect(signed.documentDigest).toBe(digest);
    expect(signed.signatureHex.length).toBeGreaterThan(0);
  });

  it('8. Creates interactive AcroForms, fills them, and flattens', async () => {
    const doc = await createBlankPdf({ pageCount: 1 });

    const withForm = await addNewFormFields(doc, [
      {
        id: 'f1',
        name: 'full_name',
        type: 'text',
        pageIndex: 0,
        x: 50,
        y: 100,
        width: 200,
        height: 25,
        value: 'John Doe',
      },
      {
        id: 'f2',
        name: 'agree_terms',
        type: 'checkbox',
        pageIndex: 0,
        x: 50,
        y: 150,
        width: 20,
        height: 20,
        value: true,
      },
    ]);

    const fields = await getFormFields(withForm);
    expect(fields.length).toBe(2);
    expect(fields.some((f) => f.name === 'full_name')).toBe(true);

    // Fill form
    const filled = await fillFormFields(withForm, { full_name: 'Jane Doe', agree_terms: false });
    const filledFields = await getFormFields(filled);
    const nameField = filledFields.find((f) => f.name === 'full_name');
    expect(nameField?.value).toBe('Jane Doe');

    // Flatten form
    const flattened = await flattenForm(filled);
    expect(flattened).toBeInstanceOf(Uint8Array);
  });

  it('9. Converts text and CSV into structured PDF documents', async () => {
    const textDoc = await textToPdf('Hello OpenPDF Studio!\nThis is a multi-line test document.', {
      title: 'Notes',
    });
    const textMeta = await getPdfMetadata(textDoc);
    expect(textMeta.pageCount).toBeGreaterThanOrEqual(1);

    const csvData = 'Item,Quantity,Price\nWidget A,10,$50.00\nWidget B,25,$125.00';
    const csvDoc = await csvToPdf(csvData, 'Quarterly Sales Report');
    const csvMeta = await getPdfMetadata(csvDoc);
    expect(csvMeta.pageCount).toBe(1);
  });

  it('9b. Converts text containing tabs, smart quotes, dashes, and unicode symbols without WinAnsi encoding errors', async () => {
    // Exact user case: text with tabs '\t' (0x0009)
    const complexText = [
      'Col 1\tCol 2\tCol 3',
      '\tIndented tab line',
      'Quotes: “Folix” and ‘Studio’',
      'Dashes and symbols: Em—dash, En–dash, Ellipsis… and bullet •',
      'Carriage returns:\r\nSecond line after CRLF',
      'Unsupported unicode and emoji: 🚀 🌟 ➔ ✓',
    ].join('\n');

    const pdfBytes = await textToPdf(complexText, {
      title: 'Tabbed Document\tReport',
    });
    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    expect(pdfBytes.byteLength).toBeGreaterThan(500);

    const meta = await getPdfMetadata(pdfBytes);
    expect(meta.pageCount).toBeGreaterThanOrEqual(1);

    // Verify sanitizeTextForPdf replaces tabs with 4 spaces
    const tabCleaned = sanitizeTextForPdf('A\tB\t\tC');
    expect(tabCleaned).toBe('A    B        C');
    expect(tabCleaned).not.toContain('\t');
  });

  it('10. Sanitizes metadata and runs accessibility inspection', async () => {
    const doc = await createBlankPdf({ pageCount: 2, title: 'Sensitive Internal Doc' });
    const sanitized = await sanitizePdfMetadata(doc);
    const meta = await getPdfMetadata(sanitized);
    expect(meta.title).toBe('');
    expect(meta.author).toBe('');

    const audit = await inspectPdf(sanitized);
    expect(audit.structureValid).toBe(true);
    expect(audit.accessibility.wcagComplianceScore).toBeGreaterThan(0);
    expect(audit.pdfVersion).toBeDefined();
  });

  it('11. Executes True Redaction flow and strips document metadata', async () => {
    const doc = await createBlankPdf({ pageCount: 2, title: 'Confidential Records' });
    const result = await applyTrueRedactions(doc, [
      { id: 'r1', pageIndex: 0, x: 50, y: 50, width: 200, height: 30, reason: 'PII' },
    ], async () => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');
    await expect(applyTrueRedactions(doc, [
      { id: 'r2', pageIndex: 0, x: 1, y: 1, width: 10, height: 10 },
    ], async () => { throw new Error('Render failed'); })).rejects.toThrow('Render failed');

    expect(result.isIrreversible).toBe(true);
    expect(result.totalRedactionsApplied).toBe(1);
    expect(result.redactedPagesCount).toBe(1);

    // Verify metadata was sanitized to prevent leaks
    const redactedMeta = await getPdfMetadata(result.outputBytes);
    expect(redactedMeta.title).toBe('');
  });

  it('12. Applies bold, italic, underline, and multi-page text annotations properly', async () => {
    const { applyAnnotationsToPdf } = await import('../lib/pdf/annotations');
    const doc = await createBlankPdf({ pageCount: 2, title: 'Multi-Page Annotation Test' });

    const annotated = await applyAnnotationsToPdf(doc, [
      {
        id: 'ann_p1',
        pageIndex: 0,
        type: 'text',
        x: 50,
        y: 100,
        width: 150,
        height: 24,
        text: 'Page 1 Bold Heading',
        fontSize: 16,
        fontWeight: 'bold',
        fontStyle: 'normal',
        textDecoration: 'underline',
        textAlign: 'left',
      },
      {
        id: 'ann_p2',
        pageIndex: 1,
        type: 'text',
        x: 50,
        y: 100,
        width: 150,
        height: 24,
        text: 'Page 2 Italic Subtitle',
        fontSize: 14,
        fontWeight: 'normal',
        fontStyle: 'italic',
        textDecoration: 'none',
        textAlign: 'center',
      },
    ]);

    expect(annotated).toBeInstanceOf(Uint8Array);
    const meta = await getPdfMetadata(annotated);
    expect(meta.pageCount).toBe(2);
  });

  it('13. Visual Diff engine computes word-level diff, similarity scores and reports', async () => {
    const { tokenizeWords, computeWordDiff, generateComparisonReport } = await import(
      '../lib/pdf/compare'
    );

    const textA = 'Agreement between Company A and Partner B with term of two years.';
    const textB = 'Agreement between Company A and Partner C with term of five years and NDA.';

    const wordsA = tokenizeWords(textA);
    const wordsB = tokenizeWords(textB);

    expect(wordsA.length).toBeGreaterThan(5);
    expect(wordsB.length).toBeGreaterThan(5);

    const diff = computeWordDiff(wordsA, wordsB);
    expect(diff.additions).toBeGreaterThan(0);
    expect(diff.deletions).toBeGreaterThan(0);
    expect(diff.unchanged).toBeGreaterThan(5);

    const report = generateComparisonReport({
      fileNameA: 'Baseline.pdf',
      fileNameB: 'Modified.pdf',
      pageCountA: 1,
      pageCountB: 1,
      totalPagesCompared: 1,
      overallSimilarity: 82,
      totalAdditions: diff.additions,
      totalDeletions: diff.deletions,
      totalUnchanged: diff.unchanged,
      pages: [
        {
          pageNumber: 1,
          status: 'modified',
          similarity: 82,
          textA,
          textB,
          wordsA: diff.wordsAAnnotated,
          wordsB: diff.wordsBAnnotated,
          diffTokens: diff.tokens,
          additions: diff.additions,
          deletions: diff.deletions,
          unchanged: diff.unchanged,
        },
      ],
    });

    expect(report).toContain('Folix Visual Diff');
    expect(report).toContain('82%');
    expect(report).toContain('Baseline.pdf');
  });

  it('14. Creates interactive AcroForms, exports CSV/JSON data, and flattens fields', async () => {
    const {
      createInteractiveFormDocument,
      getFormFields,
      fillFormFields,
      flattenForm,
      exportFormDataJson,
      exportFormDataCsv,
    } = await import('../lib/pdf/forms');

    const formPdf = await createInteractiveFormDocument('Employment Application', [
      {
        id: 'emp_name',
        name: 'applicant_name',
        type: 'text',
        pageIndex: 0,
        x: 50,
        y: 100,
        width: 200,
        height: 25,
        value: 'Jane Doe',
      },
      {
        id: 'emp_role',
        name: 'job_role',
        type: 'dropdown',
        pageIndex: 0,
        x: 50,
        y: 150,
        width: 180,
        height: 25,
        value: 'Engineer',
        options: ['Engineer', 'Product Manager', 'Designer'],
      },
      {
        id: 'emp_agree',
        name: 'terms_agree',
        type: 'checkbox',
        pageIndex: 0,
        x: 50,
        y: 200,
        width: 20,
        height: 20,
        value: true,
      },
    ]);

    expect(formPdf).toBeInstanceOf(Uint8Array);

    const fields = await getFormFields(formPdf);
    expect(fields.length).toBe(3);
    expect(fields.some((f) => f.name === 'applicant_name')).toBe(true);

    const jsonData = await exportFormDataJson(formPdf);
    expect(jsonData.applicant_name).toBe('Jane Doe');

    const csvData = await exportFormDataCsv(formPdf);
    expect(csvData).toContain('FieldName,FieldType,Value');
    expect(csvData).toContain('applicant_name');

    const filled = await fillFormFields(formPdf, { applicant_name: 'John Smith' });
    const filledFields = await getFormFields(filled);
    const applicantField = filledFields.find((f) => f.name === 'applicant_name');
    expect(applicantField?.value).toBe('John Smith');

    const flattened = await flattenForm(filled);
    expect(flattened).toBeInstanceOf(Uint8Array);
  });
});

