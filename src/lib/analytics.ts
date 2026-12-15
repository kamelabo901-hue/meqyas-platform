"use client";

export type AnalyticsEventName =
  | "exam_start"
  | "exam_complete"
  | "remedial_start"
  | "remedial_complete"
  | "subscribe_view"
  | "payment_submit"
  | "free_trial_24h_activated";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    clarity?: (...args: unknown[]) => void;
  }
}

/**
 * Unified zero-dependency funnel tracker.
 * Safely forwards events to Google Analytics 4 (gtag), Meta Pixel (fbq),
 * and Microsoft Clarity when their respective NEXT_PUBLIC_* IDs are configured.
 */
export function trackEvent(
  event: AnalyticsEventName,
  params?: Record<string, string | number | boolean>
): void {
  if (typeof window === "undefined") return;
  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", event, params || {});
    }
    if (typeof window.fbq === "function") {
      if (event === "payment_submit") {
        window.fbq("track", "InitiateCheckout", params || {});
      } else {
        window.fbq("trackCustom", event, params || {});
      }
    }
    if (typeof window.clarity === "function") {
      window.clarity("event", event);
    }
  } catch {
    // Analytics must never interrupt user flow
  }
}
