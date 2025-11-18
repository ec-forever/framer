export type BusinessInfo = {
  name: string;
  revenue: number;
  storeCount: number;
  gmv: number;
  ecommerce: boolean;
  channelProvider?: string;
  posSystem: string;
};

export type SKUItem = {
  id?: string;
  businessId: string;
  name: string;
  price?: number;
  source: 'photo' | 'csv' | 'square';
  imageUrl?: string;
  metadata?: Record<string, string | number>;
};

export type EligibilityResult = {
  eligible: boolean;
  reasons: string[];
  businessId: string;
  skuCount: number;
};
