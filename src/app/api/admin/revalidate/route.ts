import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { getAuthenticatedStaff } from '@/lib/auth';

export async function POST() {
  const staff = await getAuthenticatedStaff();
  if (!staff) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  revalidatePath('/', 'layout');
  revalidatePath('/services');
  revalidatePath('/portfolio');
  revalidatePath('/about');
  revalidatePath('/contact');
  revalidatePath('/request-quote');

  return NextResponse.json({ revalidated: true });
}
