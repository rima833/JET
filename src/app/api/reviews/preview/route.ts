import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { hashTrackingSecret } from '@/lib/tracking-auth';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = (searchParams.get('token') || '').trim();

    if (!token || token.length < 16) {
      return NextResponse.json({ valid: false, error_code: 'invalid_token' });
    }

    const tokenHash = hashTrackingSecret(token);
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc('get_review_invitation_preview', {
      p_token_hash: tokenHash,
    });

    if (error || !data) {
      return NextResponse.json({ valid: false, error_code: 'invalid_token' });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error('[Review Preview Error]', err);
    return NextResponse.json(
      { valid: false, error_code: 'server_error' },
      { status: 500 }
    );
  }
}
