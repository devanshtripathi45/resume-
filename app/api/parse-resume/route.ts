import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
    try {
        const formData = await request.formData();
        const file = formData.get('resume') as File;

        if (!file) {
            return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
        }

        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        const fileName = file.name.toLowerCase();
        let text = '';

        if (fileName.endsWith('.pdf')) {
            text = await parsePDF(buffer);
        } else if (fileName.endsWith('.docx') || fileName.endsWith('.doc')) {
            const mammoth = await import('mammoth');
            const result = await mammoth.extractRawText({ buffer });
            text = result.value;
        } else if (fileName.endsWith('.txt')) {
            text = buffer.toString('utf-8');
        } else {
            return NextResponse.json(
                { error: 'Unsupported file format. Please upload PDF, DOCX, or TXT.' },
                { status: 400 }
            );
        }

        if (!text || text.trim().length < 30) {
            return NextResponse.json(
                { error: 'Could not extract text from resume. Please try a different file.' },
                { status: 400 }
            );
        }

        return NextResponse.json({ text: text.trim(), success: true });
    } catch (error) {
        console.error('Parse error:', error);
        return NextResponse.json(
            { error: `Failed to parse resume: ${(error as Error).message}` },
            { status: 500 }
        );
    }
}

async function parsePDF(buffer: Buffer): Promise<string> {
    // pdf-parse v1 is pure CJS. Use createRequire for reliable interop in Next.js ESM context.
    const { createRequire } = await import('module');
    const _require = createRequire(import.meta.url);
    const pdfParse = _require('pdf-parse') as (buf: Buffer) => Promise<{ text: string }>;
    const data = await pdfParse(buffer);
    return data.text;
}
