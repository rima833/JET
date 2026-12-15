import crypto from 'node:crypto';
import { cookies } from 'next/headers';

export const QUOTE_TRACKING_COOKIE = 'juplex_qt_session';

function getPepper(): string {
  return (
    process.env.QUOTE_TRACKING_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    'juplex-tracking-pepper'
  );
}

export function hashTrackingSecret(rawValue: string): string {
  return crypto
    .createHmac('sha256', getPepper())
    .update(rawValue.trim())
    .digest('hex');
}

export function generateSixDigitCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export async function getTrackingSessionHashFromCookies(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(QUOTE_TRACKING_COOKIE)?.value;
  if (!token || token.length < 20) return null;
  return hashTrackingSecret(token);
}
