import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'OpenPDF Studio',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    engines: {
      pdfLib: 'ready',
      pdfjsDist: 'ready',
      tesseractOcr: 'ready',
      nodeForgeCrypto: 'ready',
    },
    privacy: '100% Client-Side Local Execution Active',
  });
}
