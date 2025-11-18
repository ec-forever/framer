import { NextResponse } from 'next/server';
import { supabaseServerClient } from '@/lib/supabaseServerClient';
import type { SKUItem } from '@/types/eligibility';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');
  const businessId = searchParams.get('businessId');

  if (!token || !businessId) {
    return NextResponse.json({ error: 'Missing Square token or business id' }, { status: 400 });
  }

  // In a real build you would exchange the token for a Square access token and fetch SKUs.
  const mockedSkus: SKUItem[] = [
    { businessId, name: 'Organic Apples', price: 4.99, source: 'square' },
    { businessId, name: 'Fresh Berries', price: 6.5, source: 'square' },
  ];

  const formatted = mockedSkus.map((sku) => ({
    business_id: businessId,
    name: sku.name,
    price: sku.price ?? null,
    source: sku.source,
    image_url: null,
    metadata: sku.metadata ?? null,
  }));

  await supabaseServerClient.from('skus').insert(formatted);

  return NextResponse.json({ skus: mockedSkus });
}
