'use client';

import { useMemo, useState } from 'react';
import { supabaseBrowserClient } from '@/lib/supabaseBrowserClient';
import type { BusinessInfo, EligibilityResult, SKUItem } from '@/types/eligibility';

const initialBusiness: BusinessInfo = {
  name: '',
  revenue: 0,
  storeCount: 1,
  gmv: 0,
  ecommerce: false,
  channelProvider: '',
  posSystem: '',
};

export default function Home() {
  const businessId = useMemo(() => crypto.randomUUID(), []);
  const [step, setStep] = useState<'business' | 'sku' | 'result'>('business');
  const [business, setBusiness] = useState<BusinessInfo>(initialBusiness);
  const [skuItems, setSkuItems] = useState<SKUItem[]>([]);
  const [squareToken, setSquareToken] = useState('');
  const [eligibility, setEligibility] = useState<EligibilityResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleBusinessSubmit = () => {
    setStep('sku');
  };

  const handleSquareImport = async () => {
    setMessage('');
    const params = new URLSearchParams({ token: squareToken, businessId });
    const response = await fetch(`/api/square?${params.toString()}`);
    if (!response.ok) {
      setMessage('Failed to import from Square');
      return;
    }

    const data = (await response.json()) as { skus: SKUItem[] };
    setSkuItems((prev) => [...prev, ...data.skus]);
    setMessage('Square SKUs imported and saved.');
  };

  const handleCsvUpload = async (file: File) => {
    const text = await file.text();
    const rows = text.split('\n').map((row) => row.trim()).filter(Boolean);
    const parsed: SKUItem[] = rows.slice(1).map((row, index) => {
      const [name, price] = row.split(',');
      return {
        businessId,
        name: name ?? `SKU ${index + 1}`,
        price: price ? Number(price) : undefined,
        source: 'csv',
      };
    });
    setSkuItems((prev) => [...prev, ...parsed]);
    setMessage('CSV SKUs added to catalog.');
  };

  const handlePhotoUpload = async (files: FileList | null) => {
    if (!files) return;
    setMessage('Uploading photos...');

    const uploads = Array.from(files).map(async (file) => {
      const path = `${businessId}/${Date.now()}-${file.name}`;
      const { data, error } = await supabaseBrowserClient.storage
        .from('sku-photos')
        .upload(path, file);

      if (error) {
        throw error;
      }

      const imageUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/sku-photos/${data.path}`;
      return {
        businessId,
        name: file.name,
        source: 'photo' as const,
        imageUrl,
      } satisfies SKUItem;
    });

    try {
      const newSkus = await Promise.all(uploads);
      setSkuItems((prev) => [...prev, ...newSkus]);
      setMessage('Photos uploaded and cataloged.');
    } catch (error) {
      console.error(error);
      setMessage('Failed to upload photos.');
    }
  };

  const evaluateEligibility = async () => {
    setLoading(true);
    setMessage('');

    try {
      const response = await fetch('/api/eligibility', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ business, skus: skuItems, businessId }),
      });

      if (!response.ok) {
        setMessage('Unable to calculate eligibility.');
        return;
      }

      const data = (await response.json()) as { eligible: boolean; reasons: string[] };
      setEligibility({
        eligible: data.eligible,
        reasons: data.reasons,
        businessId,
        skuCount: skuItems.length,
      });
      setStep('result');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <div className="rounded-2xl bg-white p-10 shadow-md">
        <header className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-emerald-700">Instacart Retailer Eligibility</h1>
            <p className="text-slate-600">Multi-step intake for farms and local stores.</p>
          </div>
          <div className="text-sm text-slate-500">Business ID: {businessId.slice(0, 8)}</div>
        </header>

        {step === 'business' && (
          <section className="space-y-6">
            <h2 className="text-xl font-semibold">Business information</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="flex flex-col gap-2">
                <span>Business name</span>
                <input
                  value={business.name}
                  onChange={(e) => setBusiness({ ...business, name: e.target.value })}
                  placeholder="Sweet Valley Farms"
                />
              </label>
              <label className="flex flex-col gap-2">
                <span>Current revenue or avg monthly sales ($)</span>
                <input
                  type="number"
                  value={business.revenue}
                  onChange={(e) => setBusiness({ ...business, revenue: Number(e.target.value) })}
                />
              </label>
              <label className="flex flex-col gap-2">
                <span>Number of store locations</span>
                <input
                  type="number"
                  min={1}
                  value={business.storeCount}
                  onChange={(e) => setBusiness({ ...business, storeCount: Number(e.target.value) })}
                />
              </label>
              <label className="flex flex-col gap-2">
                <span>Approximate GMV ($)</span>
                <input
                  type="number"
                  value={business.gmv}
                  onChange={(e) => setBusiness({ ...business, gmv: Number(e.target.value) })}
                />
              </label>
              <label className="flex flex-col gap-2">
                <span>POS system</span>
                <input
                  value={business.posSystem}
                  onChange={(e) => setBusiness({ ...business, posSystem: e.target.value })}
                  placeholder="Square, Clover, Lightspeed..."
                />
              </label>
              <label className="flex flex-col gap-2">
                <span>Channel provider (if applicable)</span>
                <input
                  value={business.channelProvider}
                  onChange={(e) => setBusiness({ ...business, channelProvider: e.target.value })}
                  placeholder="Shopify, DoorDash Drive, etc."
                />
              </label>
            </div>
            <div className="flex items-center gap-3">
              <input
                id="ecommerce"
                type="checkbox"
                checked={business.ecommerce}
                onChange={(e) => setBusiness({ ...business, ecommerce: e.target.checked })}
                className="h-4 w-4"
              />
              <label htmlFor="ecommerce" className="text-sm text-slate-700">
                We currently offer e-commerce or delivery
              </label>
            </div>
            <div className="flex justify-end">
              <button
                onClick={handleBusinessSubmit}
                className="bg-emerald-600 text-white hover:bg-emerald-700"
                disabled={!business.name || !business.posSystem}
              >
                Continue to SKU intake
              </button>
            </div>
          </section>
        )}

        {step === 'sku' && (
          <section className="space-y-6">
            <h2 className="text-xl font-semibold">SKU ingestion</h2>
            <p className="text-slate-600">Upload photos, connect to Square, or drop a CSV catalog.</p>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 shadow-sm">
                <h3 className="font-semibold">1. Photo upload</h3>
                <p className="text-sm text-slate-600">Send SKU photos to Supabase storage.</p>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="mt-3"
                  onChange={(e) => handlePhotoUpload(e.target.files)}
                />
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 shadow-sm">
                <h3 className="font-semibold">2. Pull from Square</h3>
                <p className="text-sm text-slate-600">Paste an OAuth token to fetch SKUs.</p>
                <input
                  placeholder="Square OAuth token"
                  value={squareToken}
                  onChange={(e) => setSquareToken(e.target.value)}
                  className="mt-3 w-full"
                />
                <button
                  className="mt-3 w-full bg-emerald-600 text-white hover:bg-emerald-700"
                  onClick={handleSquareImport}
                  disabled={!squareToken}
                >
                  Import SKUs
                </button>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 shadow-sm">
                <h3 className="font-semibold">3. CSV upload</h3>
                <p className="text-sm text-slate-600">CSV headers: name, price</p>
                <input
                  type="file"
                  accept="text/csv"
                  className="mt-3"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleCsvUpload(file);
                  }}
                />
              </div>
            </div>

            <div className="rounded-lg border border-dashed border-emerald-300 bg-white p-4">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold">Collected SKUs</h4>
                <span className="text-sm text-slate-500">{skuItems.length} items</span>
              </div>
              {skuItems.length === 0 ? (
                <p className="mt-2 text-sm text-slate-600">No SKUs added yet.</p>
              ) : (
                <ul className="mt-3 space-y-2 text-sm">
                  {skuItems.map((sku, idx) => (
                    <li key={`${sku.name}-${idx}`} className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2">
                      <div>
                        <p className="font-medium">{sku.name}</p>
                        <p className="text-xs text-slate-500">Source: {sku.source}</p>
                      </div>
                      {sku.imageUrl && (
                        <a href={sku.imageUrl} target="_blank" className="text-emerald-600 underline">
                          Photo
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {message && <p className="text-sm text-emerald-700">{message}</p>}

            <div className="flex items-center justify-between">
              <button className="text-slate-600 underline" onClick={() => setStep('business')}>
                Back to business info
              </button>
              <button
                onClick={evaluateEligibility}
                className="bg-emerald-600 text-white hover:bg-emerald-700"
                disabled={loading}
              >
                {loading ? 'Evaluating...' : 'Evaluate eligibility'}
              </button>
            </div>
          </section>
        )}

        {step === 'result' && eligibility && (
          <section className="space-y-6">
            <h2 className="text-xl font-semibold">Eligibility result</h2>
            <div className={`rounded-lg p-6 ${eligibility.eligible ? 'bg-emerald-50 border border-emerald-200' : 'bg-rose-50 border border-rose-200'}`}>
              <p className="text-3xl font-bold">
                {eligibility.eligible ? 'YES — eligible for onboarding' : 'NO — does not meet requirements'}
              </p>
              {!eligibility.eligible && (
                <ul className="mt-4 list-disc space-y-2 pl-5 text-slate-700">
                  {eligibility.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              )}
              {eligibility.eligible && <p className="mt-4 text-slate-700">All thresholds met and SKU catalog captured.</p>}
            </div>
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Business ID: {eligibility.businessId}</span>
              <span>SKUs captured: {eligibility.skuCount}</span>
            </div>
            <div className="flex gap-3">
              <button className="bg-slate-200 text-slate-800 hover:bg-slate-300" onClick={() => {
                setBusiness(initialBusiness);
                setSkuItems([]);
                setEligibility(null);
                setStep('business');
              }}>
                Start over
              </button>
              <button className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => setStep('sku')}>
                Adjust SKUs
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
