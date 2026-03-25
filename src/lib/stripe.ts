import Stripe from "stripe";

let _stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (!_stripe) {
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
      apiVersion: "2026-02-25.clover",
      typescript: true,
    });
  }
  return _stripe;
}

export const PLANS = {
  free: {
    name: "Free",
    maxClients: 5,
    aiDrafts: false,
    analytics: false,
    price: 0,
  },
  solo: {
    name: "Solo",
    maxClients: Infinity,
    aiDrafts: true,
    analytics: true,
    price: 19,
    priceId: process.env.STRIPE_SOLO_PRICE_ID,
  },
  agency: {
    name: "Agency",
    maxClients: Infinity,
    aiDrafts: true,
    analytics: true,
    price: 49,
    maxSeats: 5,
    priceId: process.env.STRIPE_AGENCY_PRICE_ID,
  },
} as const;

export function getPlan(status: string) {
  if (status === "solo" || status === "agency") {
    return PLANS[status];
  }
  return PLANS.free;
}

export function canUseFeature(
  subscriptionStatus: string,
  feature: "ai_drafts" | "analytics" | "unlimited_clients"
): boolean {
  const plan = getPlan(subscriptionStatus);
  switch (feature) {
    case "ai_drafts":
      return plan.aiDrafts;
    case "analytics":
      return plan.analytics;
    case "unlimited_clients":
      return plan.maxClients === Infinity;
    default:
      return false;
  }
}
