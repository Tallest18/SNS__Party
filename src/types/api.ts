/**
 * Types for backend API responses. The backend is the source of truth: keep these in step with
 * backend/src/modules/*. Money is integer kobo; dates are ISO-8601 UTC strings.
 */

export type Role = 'OWNER' | 'ADMIN' | 'DOOR_STAFF' | 'PROMOTER';

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface StaffUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  permissions: string[];
  twoFactorEnabled: boolean;
}

export interface SessionTokens {
  accessToken: string;
  accessTokenExpiresAt: string;
  csrfToken: string;
}

export type LoginResult =
  | ({ status: 'OK'; user: StaffUser } & SessionTokens)
  | { status: 'MFA_REQUIRED'; mfaToken: string }
  | { status: 'MFA_ENROLLMENT_REQUIRED'; enrollmentToken: string };

export interface EnrollmentStart {
  secret: string;
  otpauthUrl: string;
  qrCodeDataUrl: string;
}

export type MfaResult = { status: 'OK'; user: StaffUser; recoveryCodes?: string[] } & SessionTokens;

export interface ContactProfile {
  id: string;
  firstName: string | null;
  lastName?: string | null;
  phone?: string | null;
  email?: string | null;
}

export type OtpChannel = 'WHATSAPP' | 'SMS' | 'EMAIL';

export type Me = { kind: 'user'; user: StaffUser } | { kind: 'contact'; contact: ContactProfile };

export interface HealthStatus {
  status: 'ok' | 'degraded';
  checks: { database: string; redis: string };
}

// ───────────────────────── Phase 2: events (public) ─────────────────────────
// Mirrors backend/src/modules/events/events-public.service.ts.

export type PublicTierState = 'ON_SALE' | 'NOT_STARTED' | 'ENDED' | 'SOLD_OUT' | 'PAUSED';
export type PublicEventStatus = 'ON_SALE' | 'COMING_SOON' | 'SOLD_OUT' | 'PAST' | 'CANCELLED';
export type TierType = 'EARLY_BIRD' | 'REGULAR' | 'VIP' | 'TABLE' | 'GROUP_BUNDLE';

export interface Flyer {
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
}

export interface PublicEventSummary {
  slug: string;
  title: string;
  series: { slug: string; name: string };
  editionLabel: string;
  theme: string | null;
  tagline: string | null;
  startsAt: string;
  endsAt: string | null;
  timezone: string;
  status: PublicEventStatus;
  salesPaused: boolean;
  minAge: number;
  flyer: Flyer | null;
  area: string | null;
  city: string | null;
  priceFromKobo: number | null;
}

export interface PublicTier {
  id: string;
  name: string;
  description: string | null;
  type: TierType;
  priceKobo: number;
  seatsPerUnit: number;
  bundle: { buy: number; payFor: number } | null;
  minPerOrder: number;
  maxPerOrder: number;
  salesStartAt: string | null;
  salesEndAt: string | null;
  state: PublicTierState;
  lowStock: boolean;
  remaining?: number;
  /** Members of this loyalty tier (and above) can buy from `opensAt`, before everyone else. */
  earlyAccess: { tierName: string; opensAt: string } | null;
}

export interface PublicVenue {
  area: string | null;
  city: string;
  revealed: boolean;
  name: string | null;
  address: string | null;
  mapUrl: string | null;
  revealNote: string | null;
}

export interface PublicEventDetail extends PublicEventSummary {
  description: string | null;
  doorsOpenAt: string | null;
  dressCode: string | null;
  whatToBring: string[];
  lineup: { name: string; role?: string }[];
  faqs: { question: string; answer: string }[];
  waitlistEnabled: boolean;
  maxTicketsPerBuyer: number;
  venue: PublicVenue | null;
  tiers: PublicTier[];
}

export interface TierAvailability {
  id: string;
  state: PublicTierState;
  lowStock: boolean;
  remaining?: number;
}

export interface EventAvailability {
  status: PublicEventStatus;
  salesPaused: boolean;
  tiers: TierAvailability[];
}

export interface PublicSite {
  name: string;
  shortName: string;
  tagline: string | null;
  instagramHandle: string | null;
  instagramUrl: string | null;
  whatsappNumber: string | null;
  whatsappLink: string | null;
  domain: string | null;
  /** Online checkout (Paystack) is set up. When false, the site shows "book on WhatsApp". */
  checkout?: { enabled: boolean; testMode: boolean };
  /** The loyalty programme is on. */
  rewards?: { enabled: boolean };
  /** Colours, headline font and logo from Admin → Settings → Look (Phase 8). */
  theme?: SiteTheme;
  /** Sponsor logos for the home page (Phase 8). */
  sponsors?: PublicSponsor[];
}

// ───────────────────────── Phase 2: admin ─────────────────────────
// Mirrors backend/src/modules/{events,tiers,venues,series,settings}.

export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'SOLD_OUT' | 'PAST' | 'CANCELLED';
export type VenueRevealMode = 'PUBLIC' | 'AFTER_PURCHASE' | 'HOURS_BEFORE';
export type TierVisibility = 'PUBLIC' | 'HIDDEN' | 'CODE_UNLOCK';

export interface AdminVenue {
  id: string;
  name: string;
  address: string;
  area: string | null;
  city: string;
  mapUrl: string | null;
  notes: string | null;
}

export interface AdminSeries {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  editions: number;
}

export interface AdminTier {
  id: string;
  eventId: string;
  name: string;
  description: string | null;
  type: TierType;
  priceKobo: number;
  capacity: number;
  quantitySold: number;
  quantityHeld: number;
  remaining: number;
  seatsPerUnit: number;
  bundleBuyQty: number | null;
  bundlePayQty: number | null;
  minPerOrder: number;
  maxPerOrder: number;
  salesStartAt: string | null;
  salesEndAt: string | null;
  visibility: TierVisibility;
  hasUnlockCode: boolean;
  sortOrder: number;
  isActive: boolean;
  /** Early access for a loyalty tier: both set, or neither. Needs `salesStartAt`. */
  earlyAccessTierId: string | null;
  earlyAccessHours: number | null;
}

export interface AdminEvent {
  id: string;
  slug: string;
  title: string;
  series: { id: string; slug: string; name: string };
  editionLabel: string;
  editionSort: number;
  theme: string | null;
  tagline: string | null;
  description: string | null;
  status: EventStatus;
  startsAt: string;
  endsAt: string | null;
  doorsOpenAt: string | null;
  timezone: string;
  venue: AdminVenue | null;
  venueRevealMode: VenueRevealMode;
  venueRevealHoursBefore: number | null;
  minAge: number;
  dressCode: string | null;
  whatToBring: string[];
  maxTicketsPerBuyer: number;
  waitlistEnabled: boolean;
  salesPaused: boolean;
  salesPausedAt: string | null;
  salesPausedReason: string | null;
  flyer: (Flyer & { publicId: string | null }) | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  tiers: AdminTier[];
  compTicketLimit: number;
  /** paidOrders / grossKobo exclude free (comp) orders; compTickets counts those. */
  stats: {
    ticketsSold: number;
    ticketCapacity: number;
    paidOrders: number;
    grossKobo: number;
    compTickets: number;
    checkedIn: number;
  };
}

/** Body for POST/PATCH /admin/events (dates are ISO-8601 with an offset). */
export interface EventInput {
  seriesId?: string;
  title?: string;
  slug?: string;
  editionLabel?: string;
  editionSort?: number;
  theme?: string | null;
  tagline?: string | null;
  description?: string | null;
  startsAt?: string;
  endsAt?: string | null;
  doorsOpenAt?: string | null;
  venueId?: string | null;
  venueRevealMode?: VenueRevealMode;
  venueRevealHoursBefore?: number | null;
  minAge?: number;
  dressCode?: string | null;
  maxTicketsPerBuyer?: number;
  waitlistEnabled?: boolean;
  flyer?: { url?: string; publicId?: string; alt: string; width?: number; height?: number } | null;
}

export interface TierInput {
  name?: string;
  description?: string | null;
  type?: TierType;
  priceKobo?: number;
  capacity?: number;
  seatsPerUnit?: number;
  bundleBuyQty?: number | null;
  bundlePayQty?: number | null;
  minPerOrder?: number;
  maxPerOrder?: number;
  salesStartAt?: string | null;
  salesEndAt?: string | null;
  visibility?: TierVisibility;
  unlockCode?: string;
  sortOrder?: number;
  isActive?: boolean;
  earlyAccessTierId?: string | null;
  earlyAccessHours?: number | null;
}

export interface VenueInput {
  name?: string;
  address?: string;
  area?: string | null;
  city?: string;
  mapUrl?: string | null;
  notes?: string | null;
}

export interface BrandSettings {
  name: string;
  shortName: string;
  tagline: string | null;
  instagramHandle: string | null;
  whatsappNumber: string | null;
  domain: string | null;
}

export interface FlyerUploadSignature {
  uploadUrl: string;
  cloudName: string;
  apiKey: string;
  timestamp: number;
  publicId: string;
  allowedFormats: string;
  signature: string;
  maxBytes: number;
}

// ───────────────────────── Phase 3: checkout, tickets, orders ─────────────────────────
// Mirrors backend/src/modules/{checkout,tickets,orders}. Money is always integer kobo, computed by the API.

export interface CheckoutItem {
  tierId: string;
  quantity: number;
  /** For tiers opened with an access code (api.checkout.unlock). */
  unlockCode?: string;
}

export interface QuoteLine {
  tierId: string;
  tierName: string;
  quantity: number;
  tickets: number;
  unitPriceKobo: number;
  subtotalKobo: number;
  bundleDiscountKobo: number;
  promoDiscountKobo: number;
  memberDiscountKobo: number;
  totalKobo: number;
}

export interface CheckoutQuote {
  lines: QuoteLine[];
  subtotalKobo: number;
  discountKobo: number;
  feeKobo: number;
  totalKobo: number;
  feeBearer: 'BUYER' | 'HOST';
  ticketCount: number;
  promoApplied: boolean;
  /** Part of `discountKobo`. Never added on top of a promo code: the better of the two counts. */
  memberDiscountKobo: number;
}

export interface CheckoutInput {
  eventSlug: string;
  items: CheckoutItem[];
  promoCode?: string;
  buyer: { name: string; phone: string; email?: string };
  guests: { name: string; phone: string }[];
  consent: { whatsapp: boolean; email: boolean };
  ageConfirmed: boolean;
  utm?: { source?: string; medium?: string; campaign?: string };
  /** This tab's visit (analytics only; never changes the order). */
  visit?: { id: string; referrerHost?: string };
  /** From the `sns_ref` cookie (a `?ref=` link). It only says who sent the buyer; it never changes the price. */
  referralCode?: string;
  /** Use the signed-in member's price and early access. Only for an order on their own number. */
  asMember?: boolean;
  turnstileToken?: string;
}

export interface CheckoutResult {
  reference: string;
  status: 'PENDING';
  expiresAt: string;
  authorizationUrl: string;
  publicKey: string;
  accessKey: string;
  totals: CheckoutQuote;
}

export type OrderStatus =
  'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED' | 'FLAGGED' | 'REFUNDED' | 'PARTIALLY_REFUNDED';

export type TicketStatus = 'VALID' | 'CHECKED_IN' | 'VOID' | 'REFUNDED';

export interface OrderTicketLink {
  id: string;
  code: string;
  holderName: string;
  tierName: string;
  status: TicketStatus;
  viewKey: string;
  /** Opens only this ticket's share card (never the ticket itself). */
  shareKey: string;
}

export interface PublicOrderStatus {
  reference: string;
  status: OrderStatus;
  expiresAt: string | null;
  totalKobo: number;
  event: { slug: string; title: string; startsAt: string };
  ticketCount: number;
  tickets: OrderTicketLink[] | null;
}

export interface TicketView {
  id: string;
  code: string;
  status: TicketStatus;
  holderName: string;
  isComp: boolean;
  checkedInAt: string | null;
  tier: { name: string; description: string | null; type: TierType };
  event: {
    slug: string;
    title: string;
    startsAt: string;
    doorsOpenAt: string | null;
    minAge: number;
    dressCode: string | null;
    whatToBring: string[];
    past: boolean;
  };
  venue: PublicVenue;
  /** Signed QR token (null once the ticket can no longer get anyone in). */
  qrToken: string | null;
  transferableUntil: string;
  /** Opens only this ticket's share card; null once the ticket can't get anyone in. */
  shareKey: string | null;
}

export interface TicketVerification {
  result: 'VALID' | 'USED' | 'INVALID';
  event: { title: string; startsAt: string } | null;
}

export interface AdminOrderSummary {
  id: string;
  reference: string;
  status: OrderStatus;
  isComp: boolean;
  buyerName: string;
  buyerPhone: string;
  buyerEmail: string | null;
  totalKobo: number;
  ticketCount: number;
  event: { id: string; title: string; slug: string };
  createdAt: string;
  paidAt: string | null;
  flaggedReason: string | null;
}

export interface AdminOrderDetail {
  id: string;
  reference: string;
  status: OrderStatus;
  isComp: boolean;
  compReason: string | null;
  buyerName: string;
  buyerPhone: string;
  buyerEmail: string | null;
  event: { id: string; title: string; slug: string; startsAt: string; endsAt: string };
  subtotalKobo: number;
  discountKobo: number;
  memberDiscountKobo: number;
  feeKobo: number;
  totalKobo: number;
  processorFeeKobo: number | null;
  feeBearer: 'BUYER' | 'HOST';
  promoCode: string | null;
  createdAt: string;
  paidAt: string | null;
  expiresAt: string | null;
  flaggedAt: string | null;
  flaggedReason: string | null;
  items: {
    tierName: string;
    quantity: number;
    unitPriceKobo: number;
    discountKobo: number;
    totalKobo: number;
  }[];
  tickets: {
    id: string;
    code: string;
    tierName: string;
    holderName: string;
    holderPhone: string | null;
    status: TicketStatus;
    checkedInAt: string | null;
  }[];
  payments: {
    id: string;
    provider: 'PAYSTACK' | 'FLUTTERWAVE' | 'MANUAL_OVERRIDE' | 'COMP';
    status: string;
    amountKobo: number;
    paidAmountKobo: number | null;
    channel: string | null;
    paidAt: string | null;
    overrideReason: string | null;
  }[];
  refunds: { id: string; amountKobo: number; status: string; reason: string | null; createdAt: string }[];
}

export interface AdminOrderQuery {
  eventId?: string;
  status?: OrderStatus;
  comp?: 'true' | 'false';
  q?: string;
  limit?: number;
  cursor?: string;
}

export interface CompInput {
  eventId: string;
  tierId: string;
  quantity: number;
  name: string;
  phone: string;
  email?: string;
  reason: string;
}

// ── Door scanner (Phase 4) ──

export interface ScannableEvent {
  id: string;
  title: string;
  slug: string;
  startsAt: string;
  endsAt: string;
  scanningOpensAt: string;
  scanningClosesAt: string;
  scanningOpen: boolean;
}

export interface ScannerDevice {
  registered: boolean;
  label: string | null;
  /** false: this session has no device cookie (sign out and in again on this phone). */
  canRegister: boolean;
}

export type ScanInvalidReason = 'SIGNATURE' | 'STALE' | 'WRONG_EVENT' | 'NOT_FOUND' | 'SUPERSEDED' | 'VOID';

export interface ScannedTicket {
  id: string;
  holderName: string;
  tierName: string;
  code: string;
  /** Their loyalty tier includes the priority line. */
  priority: boolean;
}

export type ScanOutcome =
  | { result: 'VALID'; ticket: ScannedTicket; checkedInAt: string }
  | { result: 'ALREADY_USED'; ticket: ScannedTicket; checkedInAt: string; checkedInBy: string }
  | { result: 'INVALID'; reason: ScanInvalidReason };

export interface ScanSearchResult extends ScannedTicket {
  status: TicketStatus;
  checkedInAt: string | null;
  /** Masked, e.g. +234 803 *** **12. */
  phone: string | null;
}

export interface ScanStats {
  checkedIn: number;
  total: number;
  tiers: { tierId: string; name: string; checkedIn: number; total: number }[];
  updatedAt: string;
}

/** The offline ticket list. Ticket ids are only stored as HMAC(salt, id). */
export interface ScanManifest {
  eventId: string;
  eventTitle: string;
  generatedAt: string;
  /** No offline admissions after this. */
  scanningClosesAt: string;
  /** Delete the list after this (offline scans can be synced until then). */
  validUntil: string;
  /** Raw 32-byte Ed25519 public key, base64. */
  publicKey: string;
  rotatingStepSeconds: number;
  salt: string;
  tiers: string[];
  /** `p: 1` = priority line (loyalty). */
  tickets: { h: string; v: number; s: 'V' | 'U'; t: number; n: string; p?: 1 }[];
}

export interface OfflineScan {
  clientScanId: string;
  token?: string;
  ticketId?: string;
  scannedAt: string;
}

export interface SyncResult {
  results: (ScanOutcome & { clientScanId: string; conflict: boolean })[];
  summary: { admitted: number; alreadyUsed: number; invalid: number; conflicts: number };
}

export interface EventStaffMember {
  userId: string;
  name: string;
  email: string;
  active: boolean;
  assignedAt: string;
  scans: number;
  lastScanAt: string | null;
}

export interface EventStaff {
  assigned: EventStaffMember[];
  available: { userId: string; name: string; email: string }[];
}

// ───────────────────────── Phase 5: growth ─────────────────────────
// Mirrors backend/src/modules/{promo,referrals,waitlist} and settings/growth-settings.ts.

export type PromoState = 'OFF' | 'EXPIRED' | 'USED_UP' | 'SCHEDULED' | 'LIVE';
export type DiscountType = 'PERCENT' | 'FIXED';

export interface AdminPromoCode {
  id: string;
  code: string;
  description: string | null;
  /** null = every party. */
  event: { id: string; slug: string; title: string } | null;
  discountType: DiscountType;
  percentOff: number | null;
  amountOffKobo: number | null;
  /** Empty = every tier. */
  tiers: { id: string; name: string }[];
  maxUses: number | null;
  maxUsesPerBuyer: number | null;
  usedCount: number;
  startsAt: string | null;
  expiresAt: string | null;
  promoter: { id: string; displayName: string } | null;
  isActive: boolean;
  state: PromoState;
  stats: { paidOrders: number; revenueKobo: number; discountKobo: number };
  createdAt: string;
}

export interface PromoterOption {
  id: string;
  displayName: string;
}

export interface PromoLimitsInput {
  description?: string | null;
  maxUses?: number | null;
  maxUsesPerBuyer?: number | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  promoterId?: string | null;
  tierIds?: string[];
}

export interface PromoCreateInput extends PromoLimitsInput {
  /** Leave out to get a long random code. */
  code?: string;
  eventId: string | null;
  discountType: DiscountType;
  percentOff?: number;
  amountOffKobo?: number;
}

/** The code, party and discount are fixed once created. */
export interface PromoUpdateInput extends PromoLimitsInput {
  isActive?: boolean;
}

export type ReferralRewardType = 'DRINK_VOUCHER' | 'TICKET_REFUND';
export type RewardStatus = 'PENDING_REVIEW' | 'APPROVED' | 'PAID' | 'REJECTED';

export interface ReferralRule {
  enabled: boolean;
  friendsNeeded: number;
  reward: ReferralRewardType;
  /** What guests see: "a free drink at the bar". */
  label: string;
}

export interface MyReferralEvent {
  slug: string;
  title: string;
  startsAt: string;
  /** Still inviting people (published and not over). */
  open: boolean;
  link: string | null;
  friendsPaid: number;
  friendsCheckedIn: number;
  reward: { friendsNeeded: number; label: string } | null;
  rewardStatus: RewardStatus | null;
}

export interface MyReferral {
  code: string;
  leaderboardOptIn: boolean;
  leaderboardName: string | null;
  events: MyReferralEvent[];
}

export interface Leaderboard {
  event: { slug: string; title: string };
  /** Only people who opted in; a name and a count, nothing else. */
  entries: { rank: number; name: string; friends: number }[];
}

export interface ShareCard {
  event: {
    slug: string;
    title: string;
    theme: string | null;
    editionLabel: string;
    startsAt: string;
    flyer: { url: string; width: number | null; height: number | null } | null;
  };
  headline: string;
  firstName: string | null;
  referralCode: string | null;
  link: string;
}

export interface PromoterTotals {
  orders: number;
  tickets: number;
  revenueKobo: number;
  /** Earned on orders whose guests haven't been scanned in yet. */
  commissionPendingKobo: number;
  /** Earned on orders with at least one guest scanned in. */
  commissionOwedKobo: number;
}

export interface PromoterEventStats extends PromoterTotals {
  event: { id: string; slug: string; title: string; startsAt: string };
  checkedInOrders: number;
}

export interface PromoterDashboard {
  promoter: { id: string; displayName: string; commissionBps: number | null; isActive: boolean };
  referralCode: string;
  clicks: number;
  links: { slug: string; title: string; url: string }[];
  totals: PromoterTotals;
  events: PromoterEventStats[];
  promoCodes: {
    id: string;
    code: string;
    usedCount: number;
    maxUses: number | null;
    isActive: boolean;
    expiresAt: string | null;
  }[];
}

export interface AdminPromoter {
  id: string;
  displayName: string;
  commissionBps: number | null;
  isActive: boolean;
  email: string;
  accountStatus: string;
  referralCode: string;
  clicks: number;
  totals: PromoterTotals;
}

export interface Referrer {
  kind: 'PROMOTER' | 'GUEST';
  name: string;
  /** Masked. */
  phone: string | null;
}

export interface AdminReward {
  id: string;
  status: RewardStatus;
  type: ReferralRewardType | 'POINTS' | 'COMMISSION';
  label: string | null;
  friendsCheckedIn: number;
  referrer: Referrer;
  event: { slug: string; title: string; startsAt: string };
  reviewedAt: string | null;
  createdAt: string;
}

export interface FlaggedReferral {
  id: string;
  reason: string | null;
  referrer: Referrer;
  order: {
    reference: string;
    buyerName: string;
    buyerPhone: string | null;
    totalKobo: number;
    status: OrderStatus;
  };
  event: { slug: string; title: string };
  createdAt: string;
}

export interface EventReferralSummary {
  rule: ReferralRule;
  usesSiteRule: boolean;
  referrals: { paid: number; checkedIn: number; flagged: number; rejected: number };
  rewardsToReview: number;
}

export interface GrowthSettings {
  referralRule: ReferralRule;
  shareHeadline: string;
}

export type WaitlistStatus = 'WAITING' | 'NOTIFIED' | 'CONVERTED' | 'REMOVED';
export type WaitlistMessage = 'ON_SALE' | 'SPOTS_OPEN';

export interface WaitlistJoinInput {
  name: string;
  phone: string;
  email?: string;
  tierId?: string;
  consent: { whatsapp: boolean };
  turnstileToken?: string;
}

export interface AdminWaitlist {
  counts: { waiting: number; notified: number; converted: number; removed: number };
  lastNotifiedAt: string | null;
  entries: {
    id: string;
    name: string;
    /** Masked. */
    phone: string | null;
    tier: string | null;
    status: WaitlistStatus;
    joinedAt: string;
    notifiedAt: string | null;
  }[];
}

// ── Audience, segments, broadcasts, privacy (Phase 6) ──

export type MarketingChannel = 'WHATSAPP' | 'EMAIL' | 'SMS';
export type ContactSource =
  | 'CHECKOUT'
  | 'WAITLIST'
  | 'IMPORT'
  | 'PARTNER_FORM'
  | 'SUBSCRIBE'
  | 'REFERRAL'
  | 'OTP_LOGIN'
  | 'MANUAL'
  | 'SEED';

export interface ChannelConsent {
  whatsapp: boolean;
  email: boolean;
  sms: boolean;
}

export interface AudienceContact {
  id: string;
  name: string;
  /** Masked. */
  phone: string | null;
  email: string | null;
  tags: string[];
  source: ContactSource;
  consent: ChannelConsent;
  loyaltyTier: string | null;
  flagged: boolean;
  lastAttendedAt: string | null;
  createdAt: string;
  tickets: number;
  partiesAttended: number;
  spentKobo: number;
}

export interface AudienceQuery {
  q?: string;
  segmentId?: string;
  tag?: string;
  page?: number;
  limit?: number;
}

export interface AudiencePage {
  total: number;
  page: number;
  limit: number;
  tags: string[];
  contacts: AudienceContact[];
}

export type MessageStatus = 'QUEUED' | 'SENT' | 'DELIVERED' | 'READ' | 'CLICKED' | 'FAILED';

export interface AudienceProfile {
  id: string;
  firstName: string | null;
  lastName: string | null;
  name: string;
  phone: string | null;
  email: string | null;
  instagramHandle: string | null;
  source: ContactSource;
  tags: string[];
  notes: string | null;
  consent: ChannelConsent;
  flaggedReason: string | null;
  createdAt: string;
  lastAttendedAt: string | null;
  stats: { tickets: number; partiesAttended: number; spentKobo: number; referrals: number };
  loyalty: { tier: string | null; points: number; lifetimePoints: number } | null;
  deletionRequest: { id: string; createdAt: string } | null;
  tickets: {
    id: string;
    status: TicketStatus;
    tier: string;
    event: string;
    edition: string | null;
    startsAt: string;
    checkedInAt: string | null;
  }[];
  orders: {
    id: string;
    reference: string;
    status: OrderStatus;
    totalKobo: number;
    event: string;
    createdAt: string;
  }[];
  consentHistory: {
    channel: MarketingChannel;
    granted: boolean;
    source: string;
    wording: string | null;
    createdAt: string;
  }[];
  waitlist: { event: string; status: WaitlistStatus }[];
  messages: {
    channel: MarketingChannel;
    purpose: string;
    status: MessageStatus;
    broadcast: string | null;
    createdAt: string;
  }[];
}

export interface AudienceUpdateInput {
  firstName?: string | null;
  lastName?: string | null;
  instagramHandle?: string | null;
  tags?: string[];
  notes?: string | null;
}

export interface ImportResult {
  dryRun: boolean;
  rows: number;
  added: number;
  updated: number;
  unchanged: number;
  skipped: number;
  consent: ChannelConsentCounts;
  /** People who opted out before: they stay opted out, whatever the file says. */
  keptOptedOut: number;
  consentNeedsConfirmation: boolean;
  columns: string[];
  ignoredColumns: string[];
  problems: { line: number; reason: string }[];
}
export interface ChannelConsentCounts {
  whatsapp: number;
  email: number;
  sms: number;
}

/** All rules that are set must match. */
export interface SegmentRules {
  attendedMin?: number;
  inactiveDays?: number;
  boughtTierType?: TierType;
  hasTicketEventId?: string;
  noTicketEventId?: string;
  attendedEventId?: string;
  waitlistEventId?: string;
  tagsAny?: string[];
  loyaltyTierId?: string;
  spentMinKobo?: number;
  source?: ContactSource;
}

export interface SegmentReach extends ChannelConsentCounts {
  total: number;
}

export interface AudienceSegment {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  rules: SegmentRules | null;
  reach: SegmentReach | null;
}

export interface SegmentInput {
  name: string;
  description?: string | null;
  rules: SegmentRules;
}

export interface MessageTemplate {
  id: string;
  name: string;
  channel: MarketingChannel;
  subject: string | null;
  body: string;
  variables: string[];
  waTemplateName: string | null;
  waLanguage: string;
  waApproved: boolean;
  /** The same text the way WhatsApp Manager wants it, with sample values. */
  meta: { text: string; samples: string[] };
  usedBy: number;
  updatedAt: string;
}

export interface MessageTemplateInput {
  name: string;
  channel: MarketingChannel;
  subject?: string | null;
  body: string;
  waTemplateName?: string | null;
  waLanguage?: string;
  waApproved?: boolean;
}

export type BroadcastStatus = 'DRAFT' | 'SCHEDULED' | 'SENDING' | 'SENT' | 'CANCELLED' | 'FAILED';

export interface BroadcastStats {
  people: number;
  queued: number;
  sent: number;
  delivered: number;
  read: number;
  clicked: number;
  failed: number;
}

export interface BroadcastSummary {
  id: string;
  name: string;
  status: BroadcastStatus;
  channels: MarketingChannel[];
  segment: { id: string; name: string } | null;
  template: { id: string; name: string };
  event: { id: string; title: string } | null;
  linkPath: string | null;
  scheduledAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  stats: BroadcastStats;
}

export interface BroadcastDetail extends BroadcastSummary {
  audience: SegmentReach & { notReachable: number };
  /** Why it can't go out yet. Empty = ready. */
  problems: string[];
  previews: {
    channel: MarketingChannel;
    subject: string | null;
    text: string;
    smsParts: number | null;
  }[];
  failures: { reason: string; people: number }[];
}

export interface BroadcastInput {
  name: string;
  segmentId: string;
  templateId: string;
  channels: MarketingChannel[];
  eventId?: string | null;
  linkPath?: string | null;
}

export type DeletionStatus = 'PENDING' | 'COMPLETED' | 'REJECTED';

export interface DeletionRequest {
  id: string;
  status: DeletionStatus;
  reason: string | null;
  createdAt: string;
  resolvedAt: string | null;
  contact: { id: string; name: string; phone: string | null } | null;
  upcomingTickets: number;
}

export interface MyPrivacy {
  phone: string | null;
  email: string | null;
  consent: ChannelConsent;
  wording: { whatsapp: string; email: string; sms: string };
  deletionRequest: { status: DeletionStatus; createdAt: string } | null;
}

export interface SubscribeInput {
  name: string;
  phone: string;
  consent: true;
  turnstileToken?: string;
}

export interface Utm {
  source?: string;
  medium?: string;
  campaign?: string;
}

// ───────────────────────── Phase 7: gallery ─────────────────────────
// Mirrors backend/src/modules/gallery. Every photo already has the SNS watermark in it.

export interface PublicPhoto {
  id: string;
  thumbUrl: string;
  viewUrl: string;
  /** Saves the photo instead of opening it. */
  downloadUrl: string;
  width: number | null;
  height: number | null;
  alt: string;
}

export interface PublicAlbumSummary {
  slug: string;
  title: string;
  eventTitle: string;
  editionLabel: string;
  startsAt: string;
  photoCount: number;
  cover: PublicPhoto;
}

export interface PublicAlbum {
  slug: string;
  title: string;
  eventTitle: string;
  startsAt: string;
  photoCount: number;
  photos: PublicPhoto[];
  nextCursor: string | null;
}

export interface MyPhoto extends PublicPhoto {
  party: { slug: string; title: string };
}

export interface MyPhotos {
  photos: MyPhoto[];
  /** Parties they had a ticket for: the only galleries where they can tag themselves. */
  parties: { slug: string; title: string }[];
}

export interface AdminAlbumSummary {
  eventId: string;
  slug: string;
  title: string;
  startsAt: string;
  isPublished: boolean;
  photos: number;
}

export interface PhotoTagInfo {
  contactId: string;
  name: string;
  phone: string | null;
  source: 'ADMIN' | 'SELF';
}

export interface AdminPhoto {
  id: string;
  thumbUrl: string;
  width: number | null;
  height: number | null;
  alt: string | null;
  isHidden: boolean;
  hiddenReason: string | null;
  tags: PhotoTagInfo[];
}

export interface AdminAlbum {
  eventId: string;
  slug: string;
  eventTitle: string;
  title: string;
  isPublished: boolean;
  publishedAt: string | null;
  maxPhotos: number;
  photos: AdminPhoto[];
}

/** One signature per file. The browser sends the file straight to Cloudinary with these fields. */
export interface PhotoUploadSignatures {
  uploadUrl: string;
  apiKey: string;
  params: Record<string, string | number>;
  maxBytes: number;
  maxSide: number;
  uploads: { publicId: string; signature: string }[];
}

export interface GuestOption {
  id: string;
  name: string;
  phone: string | null;
}

export type RemovalStatus = 'PENDING' | 'COMPLETED' | 'REJECTED';
export type RemovalDecision = 'HIDE' | 'DELETE' | 'KEEP';

export interface PhotoRemoval {
  id: string;
  status: RemovalStatus;
  reason: string | null;
  createdAt: string;
  from: { name: string; phone: string | null } | null;
  party: { id: string; title: string };
  photo: { id: string; isHidden: boolean; alt: string | null; thumbUrl: string };
}

// ───────────────────────── Phase 7: feedback ─────────────────────────

export interface FeedbackAnswer {
  rating: number;
  comment: string | null;
  displayName: string | null;
  allowPublic: boolean;
}

export interface FeedbackForm {
  event: { title: string; slug: string; startsAt: string };
  firstName: string;
  suggestedName: string | null;
  /** Points for answering (0 when the loyalty programme is off). */
  points: number;
  mine: FeedbackAnswer | null;
}

export interface PublicTestimonial {
  id: string;
  rating: number;
  comment: string;
  displayName: string;
  event: { title: string; slug: string };
}

export type TestimonialStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface AdminTestimonial extends FeedbackAnswer {
  id: string;
  status: TestimonialStatus;
  createdAt: string;
  event: { id: string; title: string };
  contact: GuestOption | null;
}

export interface TestimonialList {
  counts: Record<TestimonialStatus, number>;
  averageRating: number | null;
  answers: number;
  data: AdminTestimonial[];
}

// ───────────────────────── Phase 7: partner & booking enquiries ─────────────────────────

export type EnquiryKind = 'BRAND_PARTNERSHIP' | 'SPONSORSHIP' | 'PRIVATE_EVENT' | 'OTHER';
export type EnquiryStatus = 'NEW' | 'IN_PROGRESS' | 'CLOSED';

export interface EnquiryInput {
  kind: EnquiryKind;
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  message: string;
  budget?: string;
  /** YYYY-MM-DD */
  preferredDate?: string;
  turnstileToken?: string;
}

export interface AdminEnquiry {
  id: string;
  kind: EnquiryKind;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  message: string;
  budget: string | null;
  preferredDate: string | null;
  status: EnquiryStatus;
  notes: string | null;
  createdAt: string;
}

export interface EnquiryPage {
  newCount: number;
  data: AdminEnquiry[];
  nextCursor: string | null;
}

// ───────────────────────── Phase 7: loyalty ─────────────────────────

export interface LoyaltyTier {
  id: string;
  name: string;
  minPoints: number;
  perks: string[];
  /** Member price: 1000 = 10% off. */
  discountBps: number | null;
  /** Only the suggestion; the setting that counts is on each ticket type. */
  earlyAccessHours: number | null;
  priorityEntry: boolean;
}
export type LoyaltyTierInput = Omit<LoyaltyTier, 'id'>;

export interface LoyaltyRules {
  enabled: boolean;
  koboPerPoint: number;
  checkInPoints: number;
  referralPoints: number;
  feedbackPoints: number;
}

export interface LoyaltyProgramme {
  rules: LoyaltyRules;
  members: number;
  membersWithoutTier: number;
  maxTiers: number;
  tiers: (LoyaltyTier & { members: number })[];
}

export type PointsReason =
  'TICKET_PURCHASE' | 'CHECK_IN' | 'REFERRAL' | 'FEEDBACK' | 'ADJUSTMENT' | 'REVERSAL';

export interface LoyaltyMember {
  points: number;
  tier: LoyaltyTier | null;
  history: { id: string; points: number; reason: PointsReason; note: string | null; createdAt: string }[];
}

export interface MyLoyalty {
  enabled: boolean;
  points: number;
  tier: LoyaltyTier | null;
  nextTier: (LoyaltyTier & { pointsToGo: number }) | null;
  tiers: LoyaltyTier[];
  earn: { nairaPerPoint: number; checkInPoints: number; referralPoints: number; feedbackPoints: number };
  history: { id: string; points: number; reason: PointsReason; createdAt: string; text: string }[];
}

/** What the signed-in member gets at one party. */
export interface EventPerks {
  member: { tierName: string; discountBps: number; phone: string | null } | null;
  /** Ticket types open for them before everyone else. */
  earlyTiers: PublicTier[];
}

// ───────────────────────── Phase 8: analytics, guest list, staff, activity, settings ─────────────────────────
// Mirrors backend/src/modules/{analytics,events/guest-list,staff,audit,settings}.

export type TrafficSource =
  'WHATSAPP' | 'INSTAGRAM' | 'X' | 'FACEBOOK' | 'TIKTOK' | 'EMAIL' | 'REFERRAL' | 'DIRECT' | 'OTHER';

/** What the browser reports: page views and share taps only (the server writes the money steps). */
export interface TrackInput {
  type: 'PAGE_VIEW' | 'SHARE_CLICKED';
  path: string;
  visitId: string;
  referrerHost?: string;
  utm?: Utm;
  referralCode?: string;
}

export interface MoneySummary {
  orders: number;
  tickets: number;
  compTickets: number;
  grossKobo: number;
  buyerFeesKobo: number;
  paystackFeesKobo: number;
  refundsKobo: number;
  netKobo: number;
}

export interface DaySales {
  date: string;
  orders: number;
  tickets: number;
  grossKobo: number;
}

export interface Funnel {
  visits: number;
  checkouts: number;
  paid: number;
}

export interface AnalyticsOverview {
  generatedAt: string;
  today: MoneySummary;
  week: MoneySummary;
  month: MoneySummary;
  allTime: MoneySummary;
  salesByDay: DaySales[];
  upcoming: {
    id: string;
    title: string;
    slug: string;
    editionLabel: string;
    status: EventStatus;
    salesPaused: boolean;
    startsAt: string;
    capacity: number;
    sold: number;
    held: number;
    grossKobo: number;
  }[];
  lastCheckIn: {
    eventId: string;
    title: string;
    startsAt: string;
    tickets: number;
    checkedIn: number;
  } | null;
  attention: {
    flaggedOrders: number;
    deletionRequests: number;
    enquiries: number;
    photoRemovals: number;
    rewards: number;
    flaggedReferrals: number;
    testimonials: number;
  };
}

export interface EventReport {
  event: {
    id: string;
    title: string;
    slug: string;
    editionLabel: string;
    status: EventStatus;
    startsAt: string;
    endsAt: string;
    series: { id: string; name: string };
  };
  money: MoneySummary;
  capacity: { total: number; sold: number; held: number };
  checkIn: { tickets: number; checkedIn: number };
  salesByDay: DaySales[];
  tiers: {
    id: string;
    name: string;
    priceKobo: number;
    capacity: number;
    isActive: boolean;
    tickets: number;
    compTickets: number;
    grossKobo: number;
  }[];
  promoCodes: { code: string; orders: number; discountKobo: number; grossKobo: number }[];
  referrers: {
    code: string;
    name: string;
    kind: 'GUEST' | 'PROMOTER';
    clicks: number;
    orders: number;
    grossKobo: number;
  }[];
  sources: {
    source: TrafficSource;
    label: string;
    visits: number;
    checkouts: number;
    orders: number;
    grossKobo: number;
  }[];
  funnel: Funnel;
  audience: { people: number; returning: number; new: number };
  waitlist: { waiting: number; notified: number; converted: number };
}

export interface EditionRow {
  id: string;
  title: string;
  editionLabel: string;
  startsAt: string;
  isPast: boolean;
  capacity: number;
  ticketsSold: number;
  compTickets: number;
  checkedIn: number;
  ticketsTotal: number;
  orders: number;
  grossKobo: number;
  netKobo: number;
  avgTicketKobo: number;
  visits: number;
  paidVisits: number;
  people: number;
  returning: number;
}

export interface EditionsReport {
  series: { id: string; name: string }[];
  editions: EditionRow[];
}

export interface GuestList {
  event: {
    id: string;
    title: string;
    slug: string;
    editionLabel: string;
    startsAt: string;
    venue: string | null;
  };
  generatedAt: string;
  totals: { guests: number; checkedIn: number };
  guests: {
    name: string;
    tier: string;
    codeEnd: string;
    phone: string;
    isComp: boolean;
    checkedInAt: string | null;
    boughtBy: string | null;
  }[];
}

export type StaffStatus = 'INVITED' | 'ACTIVE' | 'DISABLED';

export interface StaffMember {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: Role;
  status: StaffStatus;
  twoFactorEnabled: boolean;
  lastLoginAt: string | null;
  lockedUntil: string | null;
  createdAt: string;
}

export interface StaffInviteInput {
  email: string;
  name: string;
  role: Exclude<Role, 'OWNER'>;
  phone?: string;
}

export interface StaffInvite {
  staff: StaffMember;
  /** Shown once: the person sets their password and 2FA from this link. */
  inviteUrl: string;
  inviteExpiresAt: string;
}

export interface AuditEntry {
  id: string;
  actorType: 'USER' | 'CONTACT' | 'SYSTEM';
  actorUserId: string | null;
  actor: { name: string; role: Role } | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  before: unknown;
  after: unknown;
  reason: string | null;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface SecurityEventEntry {
  id: string;
  type: string;
  severity: 'INFO' | 'WARN' | 'CRITICAL';
  ip: string | null;
  details: unknown;
  createdAt: string;
}

export type HeadlineFont = 'knewave' | 'permanent-marker' | 'bangers';

export interface SiteTheme {
  pink: string;
  pinkBright: string;
  pinkDeep: string;
  blue: string;
  headlineFont: HeadlineFont;
  logo: { url: string; width: number; height: number } | null;
  isDefault: boolean;
}

export interface PublicSponsor {
  name: string;
  url: string | null;
  logo: string;
  width: number;
  height: number;
}

interface StoredLogo {
  publicId: string;
  url: string;
  width: number;
  height: number;
}

export interface LookSettings {
  mainColour: string;
  secondColour: string;
  headlineFont: HeadlineFont;
  logo: StoredLogo | null;
}

export interface LookInput {
  mainColour?: string;
  secondColour?: string;
  headlineFont?: HeadlineFont;
  logoPublicId?: string | null;
}

export interface Sponsor {
  id: string;
  name: string;
  url: string | null;
  logo: StoredLogo;
}

export interface SponsorInput {
  id?: string;
  name: string;
  url?: string | null;
  logoPublicId: string;
}

export interface FeeSettings {
  feeBearer: 'BUYER' | 'HOST';
}

export interface IntegrationStatus {
  payments: { paystack: boolean; mode: 'test' | 'live' | null; webhookIpAllowlist: boolean };
  messaging: {
    provider: 'console' | 'live';
    whatsapp: boolean;
    whatsappWebhook: boolean;
    templates: Record<
      'ticket' | 'otp' | 'alert' | 'waitlist' | 'reminder' | 'thanks' | 'earlyAccess' | 'photos',
      boolean
    >;
    email: boolean;
    emailWebhook: boolean;
    sms: boolean;
  };
  media: { cloudinary: boolean };
  security: {
    turnstile: boolean;
    hostAlertsTo: string | null;
    sentry: boolean;
    redis: boolean;
    ticketSigningKey: boolean;
  };
}
