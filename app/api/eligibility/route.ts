import { NextResponse } from 'next/server';
import { supabaseServerClient } from '@/lib/supabaseServerClient';
import type { BusinessInfo, SKUItem } from '@/types/eligibility';

const revenueThreshold = 50000;
const gmvThreshold = 25000;
const storeThreshold = 1;

async function persistSkus(businessId: string, skus: SKUItem[]) {
  if (!skus.length) return;

  const formatted = skus.map((sku) => ({
    business_id: businessId,
    name: sku.name,
    price: sku.price ?? null,
    source: sku.source,
    image_url: sku.imageUrl ?? null,
    metadata: sku.metadata ?? null,
  }));

  await supabaseServerClient.from('skus').insert(formatted);
}

async function persistEligibility(business: BusinessInfo, eligible: boolean, reasons: string[], skuCount: number, businessId: string) {
  await supabaseServerClient.from('eligibility_results').insert({
    business_id: businessId,
    name: business.name,
    revenue: business.revenue,
    store_count: business.storeCount,
    gmv: business.gmv,
    ecommerce: business.ecommerce,
    channel_provider: business.channelProvider ?? null,
    pos_system: business.posSystem,
    eligible,
    reasons,
    sku_count: skuCount,
  });
}

function evaluateEligibility(business: BusinessInfo, skus: SKUItem[]) {
  const reasons: string[] = [];

  if (business.revenue < revenueThreshold) {
    reasons.push(`Revenue below threshold (${revenueThreshold})`);
  }

  if (business.gmv < gmvThreshold) {
    reasons.push(`GMV below threshold (${gmvThreshold})`);
  }

  if (business.storeCount < storeThreshold) {
    reasons.push('Store count below minimum requirement');
  }

  if (!business.posSystem) {
    reasons.push('No POS system provided');
  }

  if (!skus.length) {
    reasons.push('SKU catalog missing');
  }

  const eligible = reasons.length === 0;
  return { eligible, reasons };
}

export async function POST(request: Request) {
  try {
    const { business, skus, businessId } = (await request.json()) as {
      business: BusinessInfo;
      skus: SKUItem[];
      businessId: string;
    };

    const { eligible, reasons } = evaluateEligibility(business, skus);

    await persistSkus(businessId, skus);
    await persistEligibility(business, eligible, reasons, skus.length, businessId);

    return NextResponse.json({ eligible, reasons });
  } catch (error) {
    console.error('Eligibility error', error);
    return NextResponse.json({ error: 'Unable to process eligibility' }, { status: 500 });
  }
}
