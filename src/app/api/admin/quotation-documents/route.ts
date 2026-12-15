import { NextResponse } from 'next/server';
import { getAuthenticatedStaff } from '@/lib/auth';
import { createServerSupabaseClient } from '@/lib/supabase/server';

const ALLOWED_DOC_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const MAX_DOC_BYTES = 15 * 1024 * 1024; // 15 MB

export async function POST(request: Request) {
  const staff = await getAuthenticatedStaff();
  if (!staff) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const quoteRequestId = String(formData.get('quoteRequestId') || '').trim();

    if (!quoteRequestId) {
      return NextResponse.json(
        { error: 'Quotation request ID is required.' },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No PDF/file provided.' }, { status: 400 });
    }

    if (!ALLOWED_DOC_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: 'Only PDF, PNG, JPG, or WebP quotation documents are supported.' },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_DOC_BYTES) {
      return NextResponse.json(
        { error: 'Document must be smaller than 15 MB.' },
        { status: 400 }
      );
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
    const storagePath = `official/${quoteRequestId}/${Date.now()}-${safeName}`;
    const buffer = await file.arrayBuffer();

    const supabase = await createServerSupabaseClient();
    const { error: uploadError } = await supabase.storage
      .from('quotation-documents')
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Storage upload failed: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const { data: docRow, error: insertError } = await supabase
      .from('quotation_documents')
      .insert({
        quote_request_id: quoteRequestId,
        document_type: 'official_quotation',
        file_name: file.name,
        storage_bucket: 'quotation-documents',
        storage_path: storagePath,
        mime_type: file.type,
        file_size_bytes: file.size,
        is_customer_visible: true,
        uploaded_by: staff.id,
      })
      .select('*')
      .single();

    if (insertError) {
      return NextResponse.json(
        { error: `Failed to register document: ${insertError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ document: docRow }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Document upload failed.' }, { status: 400 });
  }
}

export async function GET(request: Request) {
  const staff = await getAuthenticatedStaff();
  if (!staff) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const path = searchParams.get('path') || '';
  const bucket = searchParams.get('bucket') || 'quotation-documents';

  if (
    !path ||
    path.includes('..') ||
    !['quotation-documents', 'quote-attachments'].includes(bucket)
  ) {
    return NextResponse.json({ error: 'Invalid path or bucket.' }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, 60);

  if (error || !data?.signedUrl) {
    return NextResponse.json(
      { error: 'Unable to sign document URL.' },
      { status: 404 }
    );
  }

  return NextResponse.json({ url: data.signedUrl });
}
