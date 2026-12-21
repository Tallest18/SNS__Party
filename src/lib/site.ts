/** Public site settings (safe for the browser: NEXT_PUBLIC_* only, never secrets). */

export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

/** Shown in the anti-scam notice: "SNS only sells tickets on <domain>". */
export const siteDomain = new URL(siteUrl).host;

/** The SNS WhatsApp business number (E.164) for the floating chat button. */
export const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '';

/** The personal key in a `/feedback/<token>` link (the API checks it; this only catches cut-off links). */
export const FEEDBACK_TOKEN = /^[A-Za-z0-9_-]{46}$/;
