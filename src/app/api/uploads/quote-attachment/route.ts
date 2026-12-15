import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  ALLOWED_QUOTE_ATTACHMENT_TYPES,
  MAX_QUOTE_ATTACHMENT_BYTES,
} from '@/lib/validations';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file provided.' }, { status: 400 });
    }

    if (!ALLOWED_QUOTE_ATTACHMENT_TYPES.includes(file.type)) {
      return NextResponse.json(
        {
          error:
            'Unsupported file format. Please upload PDF, PNG, JPG, WEBP, DOC, DOCX, or ZIP.',
        },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_QUOTE_ATTACHMENT_BYTES) {
      return NextResponse.json(
        { error: 'File must be between 1 byte and 10 MB.' },
        { status: 400 }
      );
    }

    const sanitizedName = file.name
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 120);
    const objectPath = `submissions/${crypto.randomUUID()}/${sanitizedName}`;

    const arrayBuffer = await file.arrayBuffer();
    const supabase = await createServerSupabaseClient();

    const { error } = await supabase.storage
      .from('quote-attachments')
      .upload(objectPath, arrayBuffer, {
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      return NextResponse.json(
        { error: 'Failed to store attachment securely. Please try again.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        path: objectPath,
        name: file.name,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Upload request failed.' },
      { status: 400 }
    );
  }
}
