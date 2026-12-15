import { NextResponse } from 'next/server';
import { getAuthenticatedStaff } from '@/lib/auth';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  ALLOWED_MEDIA_IMAGE_TYPES,
  MAX_MEDIA_IMAGE_BYTES,
} from '@/lib/validations';

const ALLOWED_BUCKETS = new Set([
  'portfolio-images',
  'service-images',
  'site-assets',
]);

export async function POST(request: Request) {
  const staff = await getAuthenticatedStaff();
  if (!staff) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const bucket = String(formData.get('bucket') || '');

    if (!ALLOWED_BUCKETS.has(bucket)) {
      return NextResponse.json({ error: 'Invalid target bucket.' }, { status: 400 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No image file provided.' }, { status: 400 });
    }

    if (!ALLOWED_MEDIA_IMAGE_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: 'Unsupported image type. Use JPG, PNG, WEBP, AVIF, or SVG.' },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_MEDIA_IMAGE_BYTES) {
      return NextResponse.json(
        { error: 'Image must be smaller than 5 MB.' },
        { status: 400 }
      );
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
    const filePath = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeName}`;
    const arrayBuffer = await file.arrayBuffer();

    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.storage
      .from(bucket)
      .upload(filePath, arrayBuffer, {
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      return NextResponse.json(
        { error: `Upload failed: ${error.message}` },
        { status: 500 }
      );
    }

    const { data: urlData } = supabase.storage
      .from(bucket)
      .getPublicUrl(filePath);

    return NextResponse.json({ url: urlData.publicUrl, path: filePath }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Image upload failed.' }, { status: 400 });
  }
}
