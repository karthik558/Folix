import { PDFDocument } from 'pdf-lib';

export interface DiffWord {
  type: 'equal' | 'added' | 'removed';
  text: string;
}

export interface PageDiff {
  pageNumber: number;
  status: 'identical' | 'modified' | 'added' | 'removed';
  similarity: number; // 0 - 100
  textA: string;
  textB: string;
  wordsA: DiffWord[];
  wordsB: DiffWord[];
  diffTokens: DiffWord[];
  additions: number;
  deletions: number;
  unchanged: number;
}

export interface CompareResult {
  fileNameA: string;
  fileNameB: string;
  pageCountA: number;
  pageCountB: number;
  totalPagesCompared: number;
  overallSimilarity: number; // 0 - 100
  totalAdditions: number;
  totalDeletions: number;
  totalUnchanged: number;
  pages: PageDiff[];
}

/**
 * Fast word tokenizer preserving whitespace and punctuation
 */
export function tokenizeWords(text: string): string[] {
  if (!text) return [];
  // Tokenize into words and punctuation
  return text.match(/\S+|\n/g) || [];
}

/**
 * Longest Common Subsequence (LCS) Diff Algorithm for word-level comparison
 */
export function computeWordDiff(wordsA: string[], wordsB: string[]): {
  tokens: DiffWord[];
  wordsAAnnotated: DiffWord[];
  wordsBAnnotated: DiffWord[];
  additions: number;
  deletions: number;
  unchanged: number;
} {
  const m = wordsA.length;
  const n = wordsB.length;

  if (m === 0 && n === 0) {
    return { tokens: [], wordsAAnnotated: [], wordsBAnnotated: [], additions: 0, deletions: 0, unchanged: 0 };
  }

  // Optimize for exact match
  if (wordsA.join(' ') === wordsB.join(' ')) {
    const tokens: DiffWord[] = wordsA.map((text) => ({ type: 'equal', text }));
    return {
      tokens,
      wordsAAnnotated: [...tokens],
      wordsBAnnotated: [...tokens],
      additions: 0,
      deletions: 0,
      unchanged: m,
    };
  }

  // Compute DP table for LCS
  // For large pages, limit matrix size to prevent OOM
  const MAX_WORDS = 2500;
  const cleanA = wordsA.slice(0, MAX_WORDS);
  const cleanB = wordsB.slice(0, MAX_WORDS);
  const rows = cleanA.length;
  const cols = cleanB.length;

  const dp: number[][] = Array.from({ length: rows + 1 }, () => new Array(cols + 1).fill(0));

  for (let i = 1; i <= rows; i++) {
    for (let j = 1; j <= cols; j++) {
      if (cleanA[i - 1].toLowerCase() === cleanB[j - 1].toLowerCase()) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  // Backtrack to build diff
  let i = rows;
  let j = cols;
  const rawDiff: DiffWord[] = [];

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && cleanA[i - 1].toLowerCase() === cleanB[j - 1].toLowerCase()) {
      rawDiff.unshift({ type: 'equal', text: cleanB[j - 1] });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      rawDiff.unshift({ type: 'added', text: cleanB[j - 1] });
      j--;
    } else if (i > 0) {
      rawDiff.unshift({ type: 'removed', text: cleanA[i - 1] });
      i--;
    }
  }

  let additions = 0;
  let deletions = 0;
  let unchanged = 0;

  const wordsAAnnotated: DiffWord[] = [];
  const wordsBAnnotated: DiffWord[] = [];

  for (const item of rawDiff) {
    if (item.type === 'equal') {
      unchanged++;
      wordsAAnnotated.push(item);
      wordsBAnnotated.push(item);
    } else if (item.type === 'added') {
      additions++;
      wordsBAnnotated.push(item);
    } else if (item.type === 'removed') {
      deletions++;
      wordsAAnnotated.push(item);
    }
  }

  return {
    tokens: rawDiff,
    wordsAAnnotated,
    wordsBAnnotated,
    additions,
    deletions,
    unchanged,
  };
}

/**
 * Safely extracts text per page from a PDF Uint8Array using pdfjs-dist
 */
export async function extractPdfPagesText(pdfBytes: Uint8Array): Promise<string[]> {
  try {
    const pdfjsLib = await import('pdfjs-dist');
    // Ensure worker is configured
    if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
    }

    const doc = await pdfjsLib.getDocument({
      data: pdfBytes,
      useSystemFonts: true,
      standardFontDataUrl: undefined,
    }).promise;

    const pageTexts: string[] = [];

    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const textContent = await page.getTextContent();
      const pageStrings = textContent.items
        .map((item: any) => ('str' in item ? item.str : ''))
        .filter(Boolean);
      pageTexts.push(pageStrings.join(' '));
    }

    return pageTexts;
  } catch (err) {
    console.warn('PDFJS text extraction fallback:', err);
    // Fallback: parse page count via pdf-lib and return empty strings
    try {
      const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      return new Array(pdfDoc.getPageCount()).fill('');
    } catch {
      return [''];
    }
  }
}

/**
 * Compare two PDF documents page-by-page
 */
export async function comparePdfDocuments(
  bytesA: Uint8Array,
  bytesB: Uint8Array,
  fileNameA = 'Baseline.pdf',
  fileNameB = 'Modified.pdf'
): Promise<CompareResult> {
  const [pagesA, pagesB] = await Promise.all([
    extractPdfPagesText(bytesA),
    extractPdfPagesText(bytesB),
  ]);

  const pageCountA = pagesA.length;
  const pageCountB = pagesB.length;
  const maxPages = Math.max(pageCountA, pageCountB);

  const pages: PageDiff[] = [];
  let totalAdditions = 0;
  let totalDeletions = 0;
  let totalUnchanged = 0;

  for (let p = 0; p < maxPages; p++) {
    const textA = pagesA[p] || '';
    const textB = pagesB[p] || '';

    const wordsA = tokenizeWords(textA);
    const wordsB = tokenizeWords(textB);

    let status: PageDiff['status'] = 'modified';
    let similarity = 100;

    if (p >= pageCountA) {
      status = 'added';
      similarity = 0;
    } else if (p >= pageCountB) {
      status = 'removed';
      similarity = 0;
    }

    const diff = computeWordDiff(wordsA, wordsB);

    const totalWords = wordsA.length + wordsB.length;
    if (totalWords > 0) {
      similarity = Math.round((2 * diff.unchanged / totalWords) * 100);
      if (similarity === 100) {
        status = 'identical';
      }
    } else if (p < pageCountA && p < pageCountB) {
      status = 'identical';
      similarity = 100;
    }

    totalAdditions += diff.additions;
    totalDeletions += diff.deletions;
    totalUnchanged += diff.unchanged;

    pages.push({
      pageNumber: p + 1,
      status,
      similarity,
      textA,
      textB,
      wordsA: diff.wordsAAnnotated,
      wordsB: diff.wordsBAnnotated,
      diffTokens: diff.tokens,
      additions: diff.additions,
      deletions: diff.deletions,
      unchanged: diff.unchanged,
    });
  }

  const overallTotalWords = totalUnchanged * 2 + totalAdditions + totalDeletions;
  const overallSimilarity =
    overallTotalWords > 0
      ? Math.round(((totalUnchanged * 2) / overallTotalWords) * 100)
      : 100;

  return {
    fileNameA,
    fileNameB,
    pageCountA,
    pageCountB,
    totalPagesCompared: maxPages,
    overallSimilarity,
    totalAdditions,
    totalDeletions,
    totalUnchanged,
    pages,
  };
}

/**
 * Generates an executive comparison markdown/text report
 */
export function generateComparisonReport(result: CompareResult): string {
  const dateStr = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return `# Folix Visual Diff & Document Comparison Report
Generated: ${dateStr}

## Overview
- **Document A (Baseline):** ${result.fileNameA} (${result.pageCountA} pages)
- **Document B (Modified):** ${result.fileNameB} (${result.pageCountB} pages)
- **Overall Match Similarity:** ${result.overallSimilarity}%
- **Total Additions:** +${result.totalAdditions} words
- **Total Deletions:** -${result.totalDeletions} words
- **Unchanged Content:** ${result.totalUnchanged} words

---

## Page-by-Page Comparison
${result.pages
  .map(
    (p) => `### Page ${p.pageNumber}: ${p.status.toUpperCase()} (${p.similarity}% Match)
- Additions: +${p.additions} words
- Deletions: -${p.deletions} words
- Unchanged: ${p.unchanged} words
`
  )
  .join('\n')}

---
Generated locally in-browser with Folix PDF Studio (100% Client-Side & Private).
`;
}
