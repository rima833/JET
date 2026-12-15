import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdminClient } from '@supabase/supabase-js';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getTrackingSessionHashFromCookies } from '@/lib/tracking-auth';
import { buildOfficialQuotationPdf } from '@/lib/pdf';
import type { VerifiedQuotationPayload } from '@/types/database';

export async function GET(request: Request) {
  const sessionHash = await getTrackingSessionHashFromCookies();
  if (!sessionHash) {
    return NextResponse.json({ error: 'Verification required.' }, { status: 401 });
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc('get_verified_quotation_details', {
    p_session_token_hash: sessionHash,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: 'Verification session expired.' },
      { status: 401 }
    );
  }

  const payload = data as VerifiedQuotationPayload;
  const { searchParams } = new URL(request.url);
  const documentId = searchParams.get('documentId');
  const download = searchParams.get('download') === '1';

  // If a specific uploaded document from private storage is requested
  if (documentId) {
    const doc = payload.documents.find((d) => d.id === documentId);
    if (!doc) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();

    if (serviceRoleKey && supabaseUrl) {
      const adminClient = createSupabaseAdminClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data: signed, error: signErr } = await adminClient.storage
        .from(doc.storage_bucket)
        .createSignedUrl(doc.storage_path, 60);

      if (!signErr && signed?.signedUrl) {
        return NextResponse.redirect(signed.signedUrl);
      }
    }

    return NextResponse.json(
      {
        error:
          'Uploaded private PDF signing requires SUPABASE_SERVICE_ROLE_KEY configured on the server. Use the Official Summary PDF button below or contact JUPLEX.',
      },
      { status: 503 }
    );
  }

  // Generate Official JUPLEX Quotation PDF when an official quotation amount is approved
  if (payload.quote.approved_amount === null) {
    return NextResponse.json(
      { error: 'An official quotation has not been issued yet for this request.' },
      { status: 404 }
    );
  }

  const pdfBuffer = buildOfficialQuotationPdf({
    referenceNumber: payload.quote.reference_number,
    clientName: payload.quote.full_name,
    companyName: payload.quote.company_name,
    clientEmail: payload.quote.email,
    clientPhone: payload.quote.phone,
    serviceName: payload.quote.service_name || 'JUPLEX Service',
    approvedAmountNgn: Number(payload.quote.approved_amount),
    validUntil: payload.quote.valid_until,
    approvedAt: payload.quote.approved_at,
    projectDescription: payload.quote.project_description,
    customerUpdate: payload.quote.customer_visible_update,
    decision: payload.quote.customer_decision,
  });

  const safeFilename = `${payload.quote.reference_number}-Official-Quotation.pdf`;
  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${safeFilename}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
