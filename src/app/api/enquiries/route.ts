import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { enquirySchema } from '@/lib/validations';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = enquirySchema.safeParse(body);

    if (!parsed.success) {
      const firstError =
        Object.values(parsed.error.flatten().fieldErrors).flat()[0] ||
        'Please check all required enquiry fields.';
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const { full_name, email, phone, subject, message, website } = parsed.data;

    // Silent reject honeypot spam
    if (website && website.length > 0) {
      return NextResponse.json(
        { referenceNumber: 'JUP-ENQ-RECEIVED' },
        { status: 201 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc('submit_enquiry', {
      p_full_name: full_name,
      p_email: email,
      p_phone: phone,
      p_subject: subject,
      p_message: message,
    });

    if (error || !data || !Array.isArray(data) || data.length === 0) {
      return NextResponse.json(
        { error: 'Unable to save your enquiry right now. Please try again.' },
        { status: 500 }
      );
    }

    const created = data[0] as { reference_number: string; created_at: string };

    return NextResponse.json(
      {
        referenceNumber: created.reference_number,
        createdAt: created.created_at,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Invalid request payload.' },
      { status: 400 }
    );
  }
}
