import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { getAuthenticatedStaff } from '@/lib/auth';
import { createServerSupabaseClient } from '@/lib/supabase/server';

const ALLOWED_HERO_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB source limit before compression
const MIN_DIMENSION = 200;

export async function POST(request: Request) {
  const staff = await getAuthenticatedStaff();
  if (!staff || staff.role !== 'admin') {
    return NextResponse.json(
      { error: 'Administrator privileges are required to upload hero slides.' },
      { status: 403 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const variant = String(formData.get('variant') || 'desktop');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No image file provided.' }, { status: 400 });
    }

    if (!ALLOWED_HERO_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: 'Unsupported format. Upload JPG, PNG, WebP, or AVIF images.' },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: 'Image must be between 1 byte and 10 MB.' },
        { status: 400 }
      );
    }

    const inputBuffer = Buffer.from(await file.arrayBuffer());
    const meta = await sharp(inputBuffer).metadata();

    if (
      !meta.width ||
      !meta.height ||
      meta.width < MIN_DIMENSION ||
      meta.height < MIN_DIMENSION
    ) {
      return NextResponse.json(
        {
          error: `Image resolution is too small (${meta.width ?? 0}×${meta.height ?? 0}). Use at least ${MIN_DIMENSION}×${MIN_DIMENSION}px.`,
        },
        { status: 400 }
      );
    }

    const maxWidth = variant === 'mobile' ? 1080 : 1920;
    const processed = await sharp(inputBuffer)
      .rotate() // auto-orient EXIF
      .resize({
        width: maxWidth,
        withoutEnlargement: true,
        fit: 'inside',
      })
      .webp({ quality: 84, effort: 4 })
      .toBuffer({ resolveWithObject: true });

    const baseName = file.name
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 60);
    const folder = variant === 'mobile' ? 'mobile' : 'desktop';
    const storagePath = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${baseName || 'slide'}.webp`;

    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.storage
      .from('hero-slides')
      .upload(storagePath, processed.data, {
        contentType: 'image/webp',
        cacheControl: '31536000',
        upsert: false,
      });

    if (error) {
      return NextResponse.json(
        { error: `Storage upload failed: ${error.message}` },
        { status: 500 }
      );
    }

    const { data: urlData } = supabase.storage
      .from('hero-slides')
      .getPublicUrl(storagePath);

    return NextResponse.json(
      {
        url: urlData.publicUrl,
        storagePath,
        width: processed.info.width,
        height: processed.info.height,
        sizeBytes: processed.info.size,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Unable to process and upload image. Please verify the file is a valid image.' },
      { status: 400 }
    );
  }
}
