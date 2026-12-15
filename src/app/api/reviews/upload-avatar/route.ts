import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  getTrackingSessionHashFromCookies,
  hashTrackingSecret,
} from '@/lib/tracking-auth';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 3 * 1024 * 1024; // 3 MB

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const rawToken = String(formData.get('token') || '').trim();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No image provided.' }, { status: 400 });
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: 'Please upload a JPG, PNG, or WEBP image.' },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: 'Image must be 3 MB or smaller.' },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();

    // Require valid review token OR verified portal session before allowing upload
    let authorized = false;
    if (rawToken.length >= 16) {
      const tokenHash = hashTrackingSecret(rawToken);
      const { data } = await supabase.rpc('get_review_invitation_preview', {
        p_token_hash: tokenHash,
      });
      if (data && (data as { valid?: boolean }).valid) {
        authorized = true;
      }
    }

    if (!authorized) {
      const sessionHash = await getTrackingSessionHashFromCookies();
      if (sessionHash) {
        const { data } = await supabase.rpc('get_verified_customer_portal', {
          p_session_token_hash: sessionHash,
        });
        if (data && (data as { review_eligible?: boolean }).review_eligible) {
          authorized = true;
        }
      }
    }

    if (!authorized) {
      return NextResponse.json(
        { error: 'A valid review invitation or verified session is required.' },
        { status: 401 }
      );
    }

    const ext =
      file.type === 'image/png'
        ? 'png'
        : file.type === 'image/webp'
          ? 'webp'
          : 'jpg';
    const objectPath = `verified/${crypto.randomUUID()}.${ext}`;
    const buffer = await file.arrayBuffer();

    const { error: uploadErr } = await supabase.storage
      .from('review-avatars')
      .upload(objectPath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        { error: 'Could not upload image. Please try again.' },
        { status: 500 }
      );
    }

    const { data: pub } = supabase.storage
      .from('review-avatars')
      .getPublicUrl(objectPath);

    return NextResponse.json(
      { url: pub.publicUrl, path: objectPath },
      { status: 201 }
    );
  } catch (err) {
    console.error('[Review Avatar Upload Error]', err);
    return NextResponse.json(
      { error: 'Upload request failed.' },
      { status: 400 }
    );
  }
}
