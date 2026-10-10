import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const targetFormat = formData.get('targetFormat') as string || 'pdf';

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Input validation
    const allowedExtensions = ['pdf', 'txt', 'csv', 'png', 'jpg', 'jpeg', 'docx'];
    const fileName = file.name.toLowerCase();
    const hasValidExt = allowedExtensions.some((ext) => fileName.endsWith(`.${ext}`));

    if (!hasValidExt) {
      return NextResponse.json(
        { error: 'Unsupported file format for server processing' },
        { status: 415 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        'File received. For privacy-first operations, client-side browser execution is recommended and active by default.',
      fileName: file.name,
      fileSize: file.size,
      targetFormat,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Server processing error' },
      { status: 500 }
    );
  }
}
