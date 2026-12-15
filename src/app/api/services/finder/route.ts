import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPublishedServices } from '@/lib/data';
import { findMatchingServices } from '@/lib/service-finder';

const finderSchema = z.object({
  query: z.string().trim().min(2).max(400),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = finderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please describe what you need (at least 2 characters).' },
        { status: 400 }
      );
    }

    const publishedServices = await getPublishedServices();
    const matches = findMatchingServices(parsed.data.query, publishedServices, 6);

    return NextResponse.json({
      query: parsed.data.query,
      mode: 'smart-keyword-synonym-matching',
      results: matches.map((m) => ({
        service: m.service,
        score: m.score,
        matchedTerms: m.matchedTerms,
      })),
    });
  } catch {
    return NextResponse.json(
      { error: 'Service finder request failed.' },
      { status: 400 }
    );
  }
}
