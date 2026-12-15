import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { getAuthenticatedStaff } from '@/lib/auth';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const staff = await getAuthenticatedStaff();
  if (!staff || staff.role !== 'admin') {
    return NextResponse.json(
      { error: 'Administrator privileges are required to delete hero slides.' },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as { id?: string };
    const id = body.id?.trim();

    if (!id) {
      return NextResponse.json({ error: 'Slide ID is required.' }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();

    // Inspect slide before deletion so we know its storage paths
    const { data: slide, error: fetchError } = await supabase
      .from('hero_slides')
      .select('id, storage_path, mobile_storage_path, image_url, mobile_image_url')
      .eq('id', id)
      .single();

    if (fetchError || !slide) {
      return NextResponse.json({ error: 'Slide not found.' }, { status: 404 });
    }

    const { error: deleteError } = await supabase
      .from('hero_slides')
      .delete()
      .eq('id', id);

    if (deleteError) {
      return NextResponse.json(
        { error: `Failed to delete slide: ${deleteError.message}` },
        { status: 500 }
      );
    }

    // Safely remove storage files ONLY if no remaining slide references them
    const pathsToCheck = [
      { path: slide.storage_path, url: slide.image_url },
      { path: slide.mobile_storage_path, url: slide.mobile_image_url },
    ].filter((item): item is { path: string; url: string } => Boolean(item.path));

    const removedPaths: string[] = [];

    for (const item of pathsToCheck) {
      const { count } = await supabase
        .from('hero_slides')
        .select('id', { count: 'exact', head: true })
        .or(
          `storage_path.eq.${item.path},mobile_storage_path.eq.${item.path},image_url.eq.${item.url},mobile_image_url.eq.${item.url}`
        );

      if ((count ?? 0) === 0) {
        const { error: storageErr } = await supabase.storage
          .from('hero-slides')
          .remove([item.path]);
        if (!storageErr) {
          removedPaths.push(item.path);
        }
      }
    }

    revalidatePath('/');
    return NextResponse.json({ deleted: true, removedPaths });
  } catch {
    return NextResponse.json({ error: 'Invalid delete request.' }, { status: 400 });
  }
}
