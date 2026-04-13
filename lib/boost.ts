import { supabase } from "./supabase";

export type BoostLevel = "basic" | "standard" | "premium";

export const BOOST_PLANS = {
  basic: {
    label: "Basic Boost",
    price: 4.99,
    days: 1,
    score: 10,
  },
  standard: {
    label: "Standard Boost",
    price: 9.99,
    days: 3,
    score: 20,
  },
  premium: {
    label: "Premium Boost",
    price: 14.99,
    days: 7,
    score: 30,
  },
} as const;

export function getBoostExpiry(days: number) {
  const now = new Date();
  now.setDate(now.getDate() + days);
  return now.toISOString();
}

export async function fakeBoostRequest(
  requestId: string,
  boostLevel: BoostLevel
) {
  const plan = BOOST_PLANS[boostLevel];

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("User not authenticated");
  }

  const providerReference = `FAKE-${Date.now()}-${Math.floor(
    Math.random() * 100000
  )}`;

  const { error: paymentError } = await supabase.from("payments").insert({
    user_id: user.id,
    request_id: requestId,
    provider: "fake_portal",
    platform: "expo_test",
    payment_status: "paid",
    amount: plan.price,
    currency: "AUD",
    boost_level: boostLevel,
    provider_reference: providerReference,
  });

  if (paymentError) {
    throw new Error(paymentError.message);
  }

  const expiry = getBoostExpiry(plan.days);

  const { error: requestError } = await supabase
    .from("requests")
    .update({
      is_boosted: true,
      boost_level: boostLevel,
      boost_expires_at: expiry,
      boost_score: plan.score,
      boost_paid: true,
      boost_amount: plan.price,
    })
    .eq("id", requestId)
    .eq("user_id", user.id);

  if (requestError) {
    throw new Error(requestError.message);
  }

  return {
    success: true,
    plan,
    expiry,
    providerReference,
  };
}

export function isBoostActive(boostExpiresAt?: string | null) {
  if (!boostExpiresAt) return false;
  return new Date(boostExpiresAt).getTime() > Date.now();
}