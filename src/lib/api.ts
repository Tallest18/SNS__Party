/**
 * The ONLY module that talks to the SNS backend. Components and hooks call `api.*`, never fetch().
 *
 * Auth model (see backend/src/modules/auth):
 *  - The access token (15 min) is kept IN MEMORY only, never in localStorage (XSS can't steal it
 *    from storage) and sent as `Authorization: Bearer`.
 *  - The refresh token lives in an httpOnly cookie the browser sends to /api/v1/auth/* only.
 *  - Refresh needs the CSRF token from the readable `sns_csrf` cookie in the X-CSRF-Token header.
 *  - Refresh tokens rotate and a reused one signs the user out everywhere, so refreshes are
 *    single-flight within a tab AND serialised across tabs (Web Locks API).
 */
import type {
  AnalyticsOverview,
  AuditEntry,
  EditionsReport,
  EventReport,
  FeeSettings,
  GuestList,
  IntegrationStatus,
  LookInput,
  LookSettings,
  SecurityEventEntry,
  Sponsor,
  SponsorInput,
  StaffInvite,
  StaffInviteInput,
  StaffMember,
  TrackInput,
  AdminAlbum,
  AdminAlbumSummary,
  AdminEnquiry,
  AdminEvent,
  AdminOrderDetail,
  AdminOrderQuery,
  AdminOrderSummary,
  AdminPhoto,
  AdminPromoCode,
  AdminPromoter,
  AdminReward,
  AdminSeries,
  AdminTier,
  AdminVenue,
  AdminWaitlist,
  ApiErrorBody,
  AudiencePage,
  AudienceProfile,
  AudienceQuery,
  AudienceSegment,
  AudienceUpdateInput,
  BrandSettings,
  BroadcastDetail,
  BroadcastInput,
  BroadcastSummary,
  ChannelConsent,
  CheckoutInput,
  CheckoutQuote,
  CheckoutResult,
  CompInput,
  ContactProfile,
  DeletionRequest,
  DeletionStatus,
  EnquiryInput,
  EnquiryPage,
  EnquiryStatus,
  EnrollmentStart,
  EventAvailability,
  EventInput,
  EventPerks,
  EventReferralSummary,
  EventStaff,
  EventStatus,
  FeedbackAnswer,
  FeedbackForm,
  FlaggedReferral,
  FlyerUploadSignature,
  GrowthSettings,
  GuestOption,
  HealthStatus,
  ImportResult,
  Leaderboard,
  LoginResult,
  LoyaltyMember,
  LoyaltyProgramme,
  LoyaltyRules,
  LoyaltyTierInput,
  MarketingChannel,
  Me,
  MessageTemplate,
  MessageTemplateInput,
  MfaResult,
  MyLoyalty,
  MyPhotos,
  MyPrivacy,
  MyReferral,
  OfflineScan,
  OtpChannel,
  PhotoRemoval,
  PhotoUploadSignatures,
  PromoCreateInput,
  PromoterDashboard,
  PromoterOption,
  PromoUpdateInput,
  PublicAlbum,
  PublicAlbumSummary,
  PublicEventDetail,
  PublicEventSummary,
  PublicOrderStatus,
  PublicSite,
  PublicTestimonial,
  PublicTier,
  ReferralRule,
  RemovalDecision,
  RemovalStatus,
  RewardStatus,
  ScanManifest,
  ScannableEvent,
  ScannerDevice,
  ScanOutcome,
  ScanSearchResult,
  ScanStats,
  SegmentInput,
  SegmentReach,
  SegmentRules,
  SessionTokens,
  ShareCard,
  SubscribeInput,
  SyncResult,
  TestimonialList,
  TestimonialStatus,
  TicketVerification,
  TicketView,
  TierInput,
  Utm,
  VenueInput,
  WaitlistJoinInput,
  WaitlistMessage,
} from '@/types/api';

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const CSRF_COOKIE = 'sns_csrf';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function hasAccessToken(): boolean {
  return accessToken !== null;
}

/** True when this browser may hold a session (signed in before). Says nothing about who it is. */
export function mayHaveSession(): boolean {
  return accessToken !== null || readCookie(CSRF_COOKIE) !== undefined;
}

function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const match = document.cookie.split('; ').find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

let refreshInFlight: Promise<boolean> | null = null;

async function doRefresh(): Promise<boolean> {
  const response = await fetch(`${API_URL}/api/v1/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json', 'X-CSRF-Token': readCookie(CSRF_COOKIE) ?? '' },
    cache: 'no-store',
  });
  if (!response.ok) {
    accessToken = null;
    return false;
  }
  const body = (await response.json()) as SessionTokens;
  accessToken = body.accessToken;
  return true;
}

/** Gets a new access token from the refresh cookie. Returns false if the session has ended. */
export function refreshSession(): Promise<boolean> {
  refreshInFlight ??= (async () => {
    try {
      if (typeof navigator !== 'undefined' && 'locks' in navigator) {
        return await navigator.locks.request('sns-auth-refresh', doRefresh);
      }
      return await doRefresh();
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Sent as it is, instead of JSON (CSV files). */
  text?: { type: 'text/csv'; content: string };
  /** Send the access token (default true). */
  auth?: boolean;
  /** Send the CSRF token (cookie-authenticated endpoints such as logout). */
  csrf?: boolean;
  /** Extra headers (e.g. Idempotency-Key). */
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Sends a request, once more with a fresh access token if the old one had expired. */
async function send(path: string, options: RequestOptions = {}, isRetry = false): Promise<Response> {
  const { method = 'GET', body, text, auth = true, csrf = false, signal } = options;
  const headers: Record<string, string> = { ...options.headers, Accept: 'application/json' };
  if (text) headers['Content-Type'] = text.type;
  else if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (csrf) headers['X-CSRF-Token'] = readCookie(CSRF_COOKIE) ?? '';

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: text ? text.content : body === undefined ? undefined : JSON.stringify(body),
    credentials: 'include',
    cache: 'no-store',
    signal,
  });

  if (response.status === 401 && auth && !isRetry && (await refreshSession())) {
    return send(path, options, true);
  }
  return response;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return parseResponse<T>(await send(path, options));
}

/** A file made by the API (CSV exports). Errors come back as JSON, like everywhere else. */
async function download(
  path: string,
  options: RequestOptions = {},
): Promise<{ blob: Blob; filename: string }> {
  const response = await send(path, options);
  if (!response.ok) return parseResponse<never>(response);
  const name = /filename="([\w.-]+)"/.exec(response.headers.get('Content-Disposition') ?? '')?.[1];
  return { blob: await response.blob(), filename: name ?? 'sns-export.csv' };
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (data as ApiErrorBody | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'INTERNAL_ERROR',
      error?.message ?? 'Something went wrong. Please try again.',
      error?.details,
    );
  }
  return data as T;
}

/**
 * Public, cookie-less GET. Safe to call from Server Components: Next caches the result for
 * `revalidateSeconds` (event pages stay fast and survive short API hiccups).
 */
async function publicGet<T>(path: string, revalidateSeconds: number): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { Accept: 'application/json' },
    next: { revalidate: revalidateSeconds },
  });
  return parseResponse<T>(response);
}

const id = (value: string) => encodeURIComponent(value);

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

/** Uploads one flyer straight to Cloudinary with a signature from our API (never via our servers). */
async function uploadFlyerToCloudinary(file: File, signature: FlyerUploadSignature) {
  const form = new FormData();
  form.append('file', file);
  form.append('api_key', signature.apiKey);
  form.append('timestamp', String(signature.timestamp));
  form.append('public_id', signature.publicId);
  form.append('allowed_formats', signature.allowedFormats);
  form.append('signature', signature.signature);
  const response = await fetch(signature.uploadUrl, { method: 'POST', body: form });
  const data = (await response.json().catch(() => null)) as {
    public_id?: string;
    width?: number;
    height?: number;
    error?: { message?: string };
  } | null;
  if (!response.ok || !data?.public_id) {
    throw new ApiError(
      response.status,
      'UPLOAD_FAILED',
      data?.error?.message ?? 'The upload failed. Please try again.',
    );
  }
  return { publicId: data.public_id, width: data.width ?? null, height: data.height ?? null };
}

/** Uploads one party photo straight to Cloudinary, with the exact fields our API signed. */
async function uploadPhotoToCloudinary(
  file: Blob,
  signed: Pick<PhotoUploadSignatures, 'uploadUrl' | 'apiKey' | 'params'>,
  upload: PhotoUploadSignatures['uploads'][number],
): Promise<void> {
  const form = new FormData();
  form.append('file', file);
  form.append('api_key', signed.apiKey);
  for (const [key, value] of Object.entries(signed.params)) form.append(key, String(value));
  form.append('public_id', upload.publicId);
  form.append('signature', upload.signature);
  const response = await fetch(signed.uploadUrl, { method: 'POST', body: form });
  if (response.ok) return;
  const data = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
  throw new ApiError(
    response.status,
    'UPLOAD_FAILED',
    data?.error?.message ?? 'The upload failed. Please try again.',
  );
}

/**
 * Page views for the dashboard's funnel. Fire and forget: `keepalive` lets it finish while the page
 * changes, and nothing waits for it or shows an error.
 */
function sendTrack(input: TrackInput): void {
  void fetch(`${API_URL}/api/v1/public/analytics`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    keepalive: true,
    credentials: 'omit',
  }).catch(() => undefined);
}

function keepToken<T extends { accessToken?: string }>(result: T): T {
  if (result.accessToken) accessToken = result.accessToken;
  return result;
}

export const api = {
  health: () => request<HealthStatus>('/health', { auth: false }),

  auth: {
    /** Staff step 1: email + password. */
    login: async (email: string, password: string) => {
      const result = await request<LoginResult>('/api/v1/auth/login', {
        method: 'POST',
        body: { email, password },
        auth: false,
      });
      if (result.status === 'OK') accessToken = result.accessToken;
      return result;
    },
    /** Staff step 2: 6-digit authenticator code, or a recovery code. */
    verifyMfa: async (mfaToken: string, input: { code: string } | { recoveryCode: string }) =>
      keepToken(
        await request<MfaResult>('/api/v1/auth/2fa/verify', {
          method: 'POST',
          body: { mfaToken, ...input },
          auth: false,
        }),
      ),
    startEnrollment: (enrollmentToken: string) =>
      request<EnrollmentStart>('/api/v1/auth/2fa/enroll/start', {
        method: 'POST',
        body: { enrollmentToken },
        auth: false,
      }),
    confirmEnrollment: async (enrollmentToken: string, code: string) =>
      keepToken(
        await request<MfaResult>('/api/v1/auth/2fa/enroll/confirm', {
          method: 'POST',
          body: { enrollmentToken, code },
          auth: false,
        }),
      ),
    /** Fresh 2FA confirmation before sensitive actions (valid 5 minutes). */
    stepUp: async (code: string) =>
      keepToken(
        await request<{ accessToken: string }>('/api/v1/auth/step-up', { method: 'POST', body: { code } }),
      ),
    acceptInvite: (token: string, password: string) =>
      request<{ status: 'OK'; email: string }>('/api/v1/auth/invite/accept', {
        method: 'POST',
        body: { token, password },
        auth: false,
      }),

    /** Attendees: send a login code by WhatsApp, SMS or email. */
    requestOtp: (input: { channel: OtpChannel; phone?: string; email?: string; turnstileToken?: string }) =>
      request<{ status: string; message: string }>('/api/v1/auth/otp/request', {
        method: 'POST',
        body: input,
        auth: false,
      }),
    verifyOtp: async (input: { channel: OtpChannel; phone?: string; email?: string; code: string }) =>
      keepToken(
        await request<{ status: 'OK'; contact: ContactProfile } & SessionTokens>('/api/v1/auth/otp/verify', {
          method: 'POST',
          body: input,
          auth: false,
        }),
      ),

    me: () => request<Me>('/api/v1/auth/me'),
    /** Call on app start to restore a session from the refresh cookie. */
    restoreSession: refreshSession,
    logout: async () => {
      await request<void>('/api/v1/auth/logout', { method: 'POST', auth: false, csrf: true }).catch(
        () => undefined,
      );
      accessToken = null;
    },
    logoutAllDevices: async () => {
      await request<void>('/api/v1/auth/logout-all', { method: 'POST' });
      accessToken = null;
    },
  },

  /** Public site data (no login). */
  public: {
    events: async (scope: 'upcoming' | 'past' | 'all' = 'upcoming') =>
      (await publicGet<{ data: PublicEventSummary[] }>(`/api/v1/public/events?scope=${scope}`, 30)).data,
    event: async (slug: string) =>
      (await publicGet<{ event: PublicEventDetail }>(`/api/v1/public/events/${id(slug)}`, 30)).event,
    availability: (slug: string) =>
      publicGet<EventAvailability>(`/api/v1/public/events/${id(slug)}/availability`, 10),
    site: async () => (await publicGet<{ site: PublicSite }>('/api/v1/public/site', 60)).site,
    /** Is this ticket code real? (valid / used / invalid + event name; never who holds it) */
    verifyTicket: async (code: string) =>
      (
        await request<{ verification: TicketVerification }>(`/api/v1/public/verify${queryString({ code })}`, {
          auth: false,
        })
      ).verification,
    /** Counts a `?ref=` link visit. Always succeeds (204), whatever the code. */
    /** A page view or share tap (no cookies, no personal data; see lib/visit.ts). */
    track: (input: TrackInput) => sendTrack(input),
    referralClick: (code: string, eventSlug: string) =>
      request<void>('/api/v1/public/referrals/click', {
        method: 'POST',
        body: { code, eventSlug },
        auth: false,
      }),
    /** Top inviters for a party: only people who opted in, a name and a count. */
    leaderboard: async (slug: string) =>
      (
        await request<{ leaderboard: Leaderboard }>(`/api/v1/public/referrals/leaderboard/${id(slug)}`, {
          auth: false,
        })
      ).leaderboard,
    /** "Get first access on WhatsApp": needs the ticked box; same answer for known numbers. */
    subscribe: (input: SubscribeInput) =>
      request<{ subscribed: true }>('/api/v1/public/subscribe', { method: 'POST', body: input, auth: false }),
    /** The signed link from a message is the proof; no sign-in needed to say no. */
    unsubscribe: (token: string, channel: MarketingChannel) =>
      request<{ unsubscribed: true }>('/api/v1/public/unsubscribe', {
        method: 'POST',
        body: { token, channel },
        auth: false,
      }),
    /** Reports that a page was opened from a broadcast (`?m=`); says where the visit came from. */
    broadcastClick: async (token: string) =>
      (await request<{ utm: Utm }>(`/api/v1/public/clicks/${id(token)}`, { method: 'POST', auth: false }))
        .utm,
    /** Published photo albums, newest party first. */
    albums: async () => (await publicGet<{ data: PublicAlbumSummary[] }>('/api/v1/public/gallery', 60)).data,
    album: async (slug: string) =>
      (await publicGet<{ album: PublicAlbum }>(`/api/v1/public/gallery/${id(slug)}`, 60)).album,
    /** The next photos of a big album ("Show more"). */
    morePhotos: async (slug: string, cursor: string) =>
      (
        await request<{ album: PublicAlbum }>(
          `/api/v1/public/gallery/${id(slug)}${queryString({ cursor })}`,
          { auth: false },
        )
      ).album,
    /** "Please take this photo down". Signed-in guests are recognised; nobody has to sign in. */
    requestPhotoRemoval: (photoId: string, input: { reason?: string; turnstileToken?: string }) =>
      request<void>(`/api/v1/public/gallery/photos/${id(photoId)}/removal`, {
        method: 'POST',
        body: input,
        auth: hasAccessToken(),
      }),
    testimonials: async () =>
      (await publicGet<{ data: PublicTestimonial[] }>('/api/v1/public/testimonials', 300)).data,
    /** The personal link in the thank-you message is the proof; no sign-in needed. */
    feedback: async (token: string) =>
      (await request<{ form: FeedbackForm }>(`/api/v1/public/feedback/${id(token)}`, { auth: false })).form,
    sendFeedback: (token: string, input: FeedbackAnswer) =>
      request<{ pointsEarned: number }>(`/api/v1/public/feedback/${id(token)}`, {
        method: 'POST',
        body: input,
        auth: false,
      }),
    sendEnquiry: (input: EnquiryInput) =>
      request<unknown>('/api/v1/public/enquiries', { method: 'POST', body: input, auth: false }),
    /** "Notify me": same answer whether or not the number was already on the list. */
    joinWaitlist: (slug: string, input: WaitlistJoinInput) =>
      request<{ joined: true }>(`/api/v1/public/waitlist/${id(slug)}`, {
        method: 'POST',
        body: input,
        auth: false,
      }),
  },

  /**
   * Share-card data for the image route (server side). The share key opens only the card, never the
   * ticket. Cached briefly so the story and square images share one API call.
   */
  shareCard: async (ticketId: string, key: string) =>
    (
      await publicGet<{ card: ShareCard }>(
        `/api/v1/public/share-cards/${id(ticketId)}${queryString({ k: key })}`,
        300,
      )
    ).card,

  /** Guest checkout. The browser sends WHAT it wants; the API works out every price. */
  checkout: {
    quote: async (
      input: Pick<CheckoutInput, 'eventSlug' | 'items' | 'promoCode' | 'asMember' | 'turnstileToken'>,
      signal?: AbortSignal,
    ) =>
      (
        await request<{ quote: CheckoutQuote }>('/api/v1/checkout/quote', {
          method: 'POST',
          body: input,
          auth: Boolean(input.asMember),
          ...(signal ? { signal } : {}),
        })
      ).quote,
    /** Private tiers an access code opens. Wrong codes count towards the guessing limit. */
    unlock: async (input: { eventSlug: string; code: string; turnstileToken?: string }) =>
      (
        await request<{ tiers: PublicTier[] }>('/api/v1/checkout/unlock', {
          method: 'POST',
          body: input,
          auth: false,
        })
      ).tiers,
    /** Holds the tickets and returns Paystack's checkout URL. Reuse the key when retrying. */
    start: async (input: CheckoutInput, idempotencyKey: string) =>
      (
        await request<{ checkout: CheckoutResult }>('/api/v1/checkout', {
          method: 'POST',
          body: input,
          auth: Boolean(input.asMember),
          headers: { 'Idempotency-Key': idempotencyKey },
        })
      ).checkout,
    /** Read-only status for the "confirming your payment" page. */
    orderStatus: async (reference: string, accessKey?: string) =>
      (
        await request<{ order: PublicOrderStatus }>(
          `/api/v1/checkout/orders/${id(reference)}${queryString({ key: accessKey })}`,
          { auth: false },
        )
      ).order,
  },

  /** A ticket opened from its WhatsApp / email link (the `k` key is the credential). */
  tickets: {
    byLink: async (ticketId: string, key: string) =>
      (
        await request<{ ticket: TicketView }>(`/api/v1/tickets/${id(ticketId)}${queryString({ k: key })}`, {
          auth: false,
        })
      ).ticket,
  },

  /** The signed-in attendee's own tickets. */
  me: {
    tickets: {
      list: async () => (await request<{ data: TicketView[] }>('/api/v1/me/tickets')).data,
      /** A QR that changes every 30 seconds. */
      rotatingQr: (ticketId: string) =>
        request<{ qrToken: string; refreshSeconds: number }>(`/api/v1/me/tickets/${id(ticketId)}/qr`),
      transfer: async (ticketId: string, to: { name: string; phone: string }) =>
        (
          await request<{ ticket: { id: string; holderName: string; status: string } }>(
            `/api/v1/me/tickets/${id(ticketId)}/transfer`,
            { method: 'POST', body: to },
          )
        ).ticket,
      resend: (ticketId: string) =>
        request<{ queued: boolean }>(`/api/v1/me/tickets/${id(ticketId)}/resend`, { method: 'POST' }),
    },
    /** The guest's own invite link, progress per party and leaderboard choice. */
    referral: async () => (await request<{ referral: MyReferral }>('/api/v1/me/referral')).referral,
    updateReferral: async (input: { leaderboardOptIn: boolean; leaderboardName?: string }) =>
      (await request<{ referral: MyReferral }>('/api/v1/me/referral', { method: 'PUT', body: input }))
        .referral,
    /** Marketing choices and data deletion. */
    privacy: {
      get: async () => (await request<{ privacy: MyPrivacy }>('/api/v1/me/privacy')).privacy,
      setConsent: async (input: Partial<ChannelConsent>) =>
        (await request<{ privacy: MyPrivacy }>('/api/v1/me/privacy/consents', { method: 'PUT', body: input }))
          .privacy,
      requestDeletion: async (reason?: string) =>
        (
          await request<{ privacy: MyPrivacy }>('/api/v1/me/privacy/deletion-request', {
            method: 'POST',
            body: reason ? { reason } : {},
          })
        ).privacy,
      cancelDeletion: async () =>
        (await request<{ privacy: MyPrivacy }>('/api/v1/me/privacy/deletion-request', { method: 'DELETE' }))
          .privacy,
    },
    /** "Find my photos": photos this guest is tagged in, and the parties they can tag themselves at. */
    photos: {
      list: () => request<MyPhotos>('/api/v1/me/photos'),
      tag: (photoId: string) => request<void>(`/api/v1/me/photos/${id(photoId)}/tag`, { method: 'PUT' }),
      untag: (photoId: string) => request<void>(`/api/v1/me/photos/${id(photoId)}/tag`, { method: 'DELETE' }),
    },
    loyalty: {
      get: async () => (await request<{ loyalty: MyLoyalty }>('/api/v1/me/loyalty')).loyalty,
      /** Member price and early access at one party. */
      eventPerks: async (slug: string) =>
        (await request<{ perks: EventPerks }>(`/api/v1/me/loyalty/events/${id(slug)}`)).perks,
    },
  },

  /** A promoter's own dashboard (the API only ever returns their own figures). */
  promoter: {
    me: async () => (await request<{ dashboard: PromoterDashboard }>('/api/v1/promoter/me')).dashboard,
  },

  /** Door scanner (door staff on their assigned events; Owner/Admin on any). */
  scan: {
    events: async () => (await request<{ events: ScannableEvent[] }>('/api/v1/scan/events')).events,
    device: async () => (await request<{ device: ScannerDevice }>('/api/v1/scan/device')).device,
    registerDevice: async (label: string) =>
      (await request<{ device: ScannerDevice }>('/api/v1/scan/device', { method: 'POST', body: { label } }))
        .device,
    checkIn: async (eventId: string, ref: { token: string } | { ticketId: string }) =>
      (
        await request<{ scan: ScanOutcome }>(`/api/v1/scan/events/${id(eventId)}/check-in`, {
          method: 'POST',
          body: ref,
        })
      ).scan,
    search: async (eventId: string, q: string, signal?: AbortSignal) =>
      (
        await request<{ tickets: ScanSearchResult[] }>(
          `/api/v1/scan/events/${id(eventId)}/search${queryString({ q })}`,
          signal ? { signal } : {},
        )
      ).tickets,
    stats: async (eventId: string) =>
      (await request<{ stats: ScanStats }>(`/api/v1/scan/events/${id(eventId)}/stats`)).stats,
    manifest: async (eventId: string) =>
      (await request<{ manifest: ScanManifest }>(`/api/v1/scan/events/${id(eventId)}/manifest`)).manifest,
    sync: (eventId: string, scans: OfflineScan[]) =>
      request<SyncResult>(`/api/v1/scan/events/${id(eventId)}/sync`, { method: 'POST', body: { scans } }),
  },

  /** Admin dashboard (Owner/Admin; the API checks every permission). */
  admin: {
    events: {
      list: async () => (await request<{ data: AdminEvent[] }>('/api/v1/admin/events')).data,
      get: async (eventId: string) =>
        (await request<{ event: AdminEvent }>(`/api/v1/admin/events/${id(eventId)}`)).event,
      create: async (input: EventInput) =>
        (await request<{ event: AdminEvent }>('/api/v1/admin/events', { method: 'POST', body: input })).event,
      update: async (eventId: string, input: EventInput) =>
        (
          await request<{ event: AdminEvent }>(`/api/v1/admin/events/${id(eventId)}`, {
            method: 'PATCH',
            body: input,
          })
        ).event,
      setStatus: async (eventId: string, status: EventStatus) =>
        (
          await request<{ event: AdminEvent }>(`/api/v1/admin/events/${id(eventId)}/status`, {
            method: 'POST',
            body: { status },
          })
        ).event,
      pauseSales: async (eventId: string, reason: string) =>
        (
          await request<{ event: AdminEvent }>(`/api/v1/admin/events/${id(eventId)}/pause-sales`, {
            method: 'POST',
            body: { reason },
          })
        ).event,
      resumeSales: async (eventId: string) =>
        (
          await request<{ event: AdminEvent }>(`/api/v1/admin/events/${id(eventId)}/resume-sales`, {
            method: 'POST',
            body: {},
          })
        ).event,
      remove: (eventId: string) => request<void>(`/api/v1/admin/events/${id(eventId)}`, { method: 'DELETE' }),
      /** Masked numbers and the last 4 characters of each code; every download is audited. */
      guestList: async (eventId: string) =>
        (await request<{ guestList: GuestList }>(`/api/v1/admin/events/${id(eventId)}/guest-list`)).guestList,
      guestListCsv: (eventId: string) =>
        download(`/api/v1/admin/events/${id(eventId)}/guest-list?format=csv`),
      /** Door team: only DOOR_STAFF accounts assigned here can scan this event. */
      staff: {
        list: async (eventId: string) =>
          (await request<{ staff: EventStaff }>(`/api/v1/admin/events/${id(eventId)}/staff`)).staff,
        assign: async (eventId: string, userId: string) =>
          (
            await request<{ staff: EventStaff }>(`/api/v1/admin/events/${id(eventId)}/staff`, {
              method: 'POST',
              body: { userId },
            })
          ).staff,
        unassign: async (eventId: string, userId: string) =>
          (
            await request<{ staff: EventStaff }>(`/api/v1/admin/events/${id(eventId)}/staff/${id(userId)}`, {
              method: 'DELETE',
            })
          ).staff,
      },
    },
    tiers: {
      create: async (eventId: string, input: TierInput) =>
        (
          await request<{ tier: AdminTier }>(`/api/v1/admin/events/${id(eventId)}/tiers`, {
            method: 'POST',
            body: input,
          })
        ).tier,
      update: async (tierId: string, input: TierInput) =>
        (
          await request<{ tier: AdminTier }>(`/api/v1/admin/tiers/${id(tierId)}`, {
            method: 'PATCH',
            body: input,
          })
        ).tier,
      remove: (tierId: string) => request<void>(`/api/v1/admin/tiers/${id(tierId)}`, { method: 'DELETE' }),
    },
    venues: {
      list: async () => (await request<{ data: AdminVenue[] }>('/api/v1/admin/venues')).data,
      create: async (input: VenueInput) =>
        (await request<{ venue: AdminVenue }>('/api/v1/admin/venues', { method: 'POST', body: input })).venue,
      update: async (venueId: string, input: VenueInput) =>
        (
          await request<{ venue: AdminVenue }>(`/api/v1/admin/venues/${id(venueId)}`, {
            method: 'PATCH',
            body: input,
          })
        ).venue,
    },
    series: {
      list: async () => (await request<{ data: AdminSeries[] }>('/api/v1/admin/series')).data,
    },
    promoCodes: {
      list: (query: { eventId?: string; q?: string } = {}) =>
        request<{ promoCodes: AdminPromoCode[]; promoters: PromoterOption[] }>(
          `/api/v1/admin/promo-codes${queryString(query)}`,
        ),
      create: async (input: PromoCreateInput) =>
        (
          await request<{ promoCode: AdminPromoCode }>('/api/v1/admin/promo-codes', {
            method: 'POST',
            body: input,
          })
        ).promoCode,
      update: async (promoId: string, input: PromoUpdateInput) =>
        (
          await request<{ promoCode: AdminPromoCode }>(`/api/v1/admin/promo-codes/${id(promoId)}`, {
            method: 'PATCH',
            body: input,
          })
        ).promoCode,
      remove: (promoId: string) =>
        request<void>(`/api/v1/admin/promo-codes/${id(promoId)}`, { method: 'DELETE' }),
    },
    referrals: {
      rewards: async (status?: RewardStatus) =>
        (
          await request<{ rewards: AdminReward[] }>(
            `/api/v1/admin/referrals/rewards${queryString({ status })}`,
          )
        ).rewards,
      decideReward: async (rewardId: string, action: 'approve' | 'reject' | 'mark-paid', note?: string) =>
        (
          await request<{ reward: AdminReward }>(`/api/v1/admin/referrals/rewards/${id(rewardId)}/decision`, {
            method: 'POST',
            body: { action, ...(note ? { note } : {}) },
          })
        ).reward,
      flagged: async () =>
        (await request<{ referrals: FlaggedReferral[] }>('/api/v1/admin/referrals/flagged')).referrals,
      decideFlagged: (attributionId: string, action: 'clear' | 'reject', note: string) =>
        request<{ referral: { id: string; status: string } }>(
          `/api/v1/admin/referrals/flagged/${id(attributionId)}/decision`,
          { method: 'POST', body: { action, note } },
        ),
      promoters: async () =>
        (await request<{ promoters: AdminPromoter[] }>('/api/v1/admin/referrals/promoters')).promoters,
      updatePromoter: (
        promoterId: string,
        input: { displayName?: string; commissionBps?: number | null; isActive?: boolean },
      ) =>
        request<{
          promoter: { id: string; displayName: string; commissionBps: number | null; isActive: boolean };
        }>(`/api/v1/admin/referrals/promoters/${id(promoterId)}`, { method: 'PATCH', body: input }),
      forEvent: async (eventId: string) =>
        (await request<{ summary: EventReferralSummary }>(`/api/v1/admin/referrals/events/${id(eventId)}`))
          .summary,
      /** null = use the site-wide rule. */
      setEventRule: async (eventId: string, rule: ReferralRule | null) =>
        (
          await request<{ summary: EventReferralSummary }>(
            `/api/v1/admin/referrals/events/${id(eventId)}/rule`,
            {
              method: 'PUT',
              body: { rule },
            },
          )
        ).summary,
    },
    waitlist: {
      get: async (eventId: string) =>
        (await request<{ waitlist: AdminWaitlist }>(`/api/v1/admin/waitlist/${id(eventId)}`)).waitlist,
      notify: (eventId: string, message: WaitlistMessage) =>
        request<{ queued: number }>(`/api/v1/admin/waitlist/${id(eventId)}/notify`, {
          method: 'POST',
          body: { message },
        }),
      remove: (eventId: string, entryId: string) =>
        request<void>(`/api/v1/admin/waitlist/${id(eventId)}/entries/${id(entryId)}`, { method: 'DELETE' }),
    },
    settings: {
      getGrowth: async () =>
        (await request<{ growth: GrowthSettings }>('/api/v1/admin/settings/growth')).growth,
      updateGrowth: async (input: Partial<GrowthSettings>) =>
        (
          await request<{ growth: GrowthSettings }>('/api/v1/admin/settings/growth', {
            method: 'PUT',
            body: input,
          })
        ).growth,
      getLook: async () => (await request<{ look: LookSettings }>('/api/v1/admin/settings/look')).look,
      updateLook: async (input: LookInput) =>
        (await request<{ look: LookSettings }>('/api/v1/admin/settings/look', { method: 'PUT', body: input }))
          .look,
      getSponsors: async () =>
        (await request<{ sponsors: Sponsor[] }>('/api/v1/admin/settings/sponsors')).sponsors,
      updateSponsors: async (sponsors: SponsorInput[]) =>
        (
          await request<{ sponsors: Sponsor[] }>('/api/v1/admin/settings/sponsors', {
            method: 'PUT',
            body: { sponsors },
          })
        ).sponsors,
      getFees: async () => (await request<{ fees: FeeSettings }>('/api/v1/admin/settings/fees')).fees,
      /** Owner only. */
      updateFees: async (input: FeeSettings) =>
        (await request<{ fees: FeeSettings }>('/api/v1/admin/settings/fees', { method: 'PUT', body: input }))
          .fees,
      integrations: async () =>
        (await request<{ integrations: IntegrationStatus }>('/api/v1/admin/settings/integrations'))
          .integrations,
      getBrand: async () => (await request<{ brand: BrandSettings }>('/api/v1/admin/settings/brand')).brand,
      updateBrand: async (input: Partial<Omit<BrandSettings, 'name' | 'shortName'>>) =>
        (
          await request<{ brand: BrandSettings }>('/api/v1/admin/settings/brand', {
            method: 'PATCH',
            body: input,
          })
        ).brand,
    },
    orders: {
      list: (query: AdminOrderQuery = {}) =>
        request<{ data: AdminOrderSummary[]; nextCursor: string | null }>(
          `/api/v1/admin/orders${queryString({ ...query })}`,
        ),
      get: async (orderId: string) =>
        (await request<{ order: AdminOrderDetail }>(`/api/v1/admin/orders/${id(orderId)}`)).order,
      resend: (orderId: string) =>
        request<{ queued: boolean }>(`/api/v1/admin/orders/${id(orderId)}/resend`, { method: 'POST' }),
      /** Needs a fresh 2FA step-up (api.auth.stepUp). */
      refund: async (orderId: string, reason: string) =>
        (
          await request<{ order: AdminOrderDetail }>(`/api/v1/admin/orders/${id(orderId)}/refund`, {
            method: 'POST',
            body: { reason },
          })
        ).order,
      /** Owner only, needs a fresh 2FA step-up and a written reason. */
      override: async (orderId: string, reason: string) =>
        (
          await request<{ order: AdminOrderDetail }>(`/api/v1/admin/orders/${id(orderId)}/override`, {
            method: 'POST',
            body: { reason },
          })
        ).order,
      comp: async (input: CompInput) =>
        (
          await request<{ order: AdminOrderDetail }>('/api/v1/admin/orders/comps', {
            method: 'POST',
            body: input,
          })
        ).order,
    },
    audience: {
      list: (query: AudienceQuery = {}) =>
        request<AudiencePage>(`/api/v1/admin/contacts${queryString({ ...query })}`),
      get: async (contactId: string) =>
        (await request<{ contact: AudienceProfile }>(`/api/v1/admin/contacts/${id(contactId)}`)).contact,
      update: async (contactId: string, input: AudienceUpdateInput) =>
        (
          await request<{ contact: AudienceProfile }>(`/api/v1/admin/contacts/${id(contactId)}`, {
            method: 'PATCH',
            body: input,
          })
        ).contact,
      /** Only ever switches marketing OFF. */
      optOut: async (contactId: string, channels: MarketingChannel[]) =>
        (
          await request<{ contact: AudienceProfile }>(`/api/v1/admin/contacts/${id(contactId)}/opt-out`, {
            method: 'POST',
            body: { channels },
          })
        ).contact,
      /** The full number, written to the audit log each time. */
      reveal: (contactId: string) =>
        request<{ phone: string | null; email: string | null; whatsappLink: string | null }>(
          `/api/v1/admin/contacts/${id(contactId)}/reveal`,
          { method: 'POST' },
        ),
      requestDeletion: (contactId: string) =>
        request<{ id: string }>(`/api/v1/admin/contacts/${id(contactId)}/deletion-request`, {
          method: 'POST',
          body: {},
        }),
      import: async (csv: string, options: { dryRun: boolean; consentConfirmed: boolean; tag?: string }) =>
        (
          await request<{ result: ImportResult }>(
            `/api/v1/admin/contacts/import${queryString({
              dryRun: String(options.dryRun),
              consentConfirmed: String(options.consentConfirmed),
              tag: options.tag,
            })}`,
            { method: 'POST', text: { type: 'text/csv', content: csv } },
          )
        ).result,
      /** Needs a fresh 2FA step-up; audited, and the host is alerted. */
      export: (segmentId?: string) =>
        download('/api/v1/admin/contacts/export', {
          method: 'POST',
          body: segmentId ? { segmentId } : {},
        }),
      deletionRequests: async (status: DeletionStatus = 'PENDING') =>
        (
          await request<{ requests: DeletionRequest[] }>(
            `/api/v1/admin/deletion-requests${queryString({ status })}`,
          )
        ).requests,
      /** Needs a fresh 2FA step-up. COMPLETE wipes the person's data for good. */
      decideDeletion: (requestId: string, decision: 'COMPLETE' | 'REJECT', note?: string) =>
        request<void>(`/api/v1/admin/deletion-requests/${id(requestId)}`, {
          method: 'POST',
          body: { decision, ...(note ? { note } : {}) },
        }),
    },
    segments: {
      list: async () => (await request<{ segments: AudienceSegment[] }>('/api/v1/admin/segments')).segments,
      preview: async (rules: SegmentRules) =>
        (
          await request<{ reach: SegmentReach }>('/api/v1/admin/segments/preview', {
            method: 'POST',
            body: { rules },
          })
        ).reach,
      create: async (input: SegmentInput) =>
        (
          await request<{ segment: AudienceSegment }>('/api/v1/admin/segments', {
            method: 'POST',
            body: input,
          })
        ).segment,
      update: async (segmentId: string, input: Partial<SegmentInput>) =>
        (
          await request<{ segment: AudienceSegment }>(`/api/v1/admin/segments/${id(segmentId)}`, {
            method: 'PATCH',
            body: input,
          })
        ).segment,
      remove: (segmentId: string) =>
        request<void>(`/api/v1/admin/segments/${id(segmentId)}`, { method: 'DELETE' }),
    },
    messageTemplates: {
      list: async () =>
        (await request<{ templates: MessageTemplate[] }>('/api/v1/admin/message-templates')).templates,
      create: async (input: MessageTemplateInput) =>
        (
          await request<{ template: MessageTemplate }>('/api/v1/admin/message-templates', {
            method: 'POST',
            body: input,
          })
        ).template,
      update: async (templateId: string, input: MessageTemplateInput) =>
        (
          await request<{ template: MessageTemplate }>(`/api/v1/admin/message-templates/${id(templateId)}`, {
            method: 'PUT',
            body: input,
          })
        ).template,
      remove: (templateId: string) =>
        request<void>(`/api/v1/admin/message-templates/${id(templateId)}`, { method: 'DELETE' }),
    },
    broadcasts: {
      list: async () =>
        (await request<{ broadcasts: BroadcastSummary[] }>('/api/v1/admin/broadcasts')).broadcasts,
      get: async (broadcastId: string) =>
        (await request<{ broadcast: BroadcastDetail }>(`/api/v1/admin/broadcasts/${id(broadcastId)}`))
          .broadcast,
      create: async (input: BroadcastInput) =>
        (
          await request<{ broadcast: BroadcastDetail }>('/api/v1/admin/broadcasts', {
            method: 'POST',
            body: input,
          })
        ).broadcast,
      update: async (broadcastId: string, input: Partial<BroadcastInput>) =>
        (
          await request<{ broadcast: BroadcastDetail }>(`/api/v1/admin/broadcasts/${id(broadcastId)}`, {
            method: 'PATCH',
            body: input,
          })
        ).broadcast,
      remove: (broadcastId: string) =>
        request<void>(`/api/v1/admin/broadcasts/${id(broadcastId)}`, { method: 'DELETE' }),
      test: (broadcastId: string, channel: MarketingChannel, to: string) =>
        request<{ sent: boolean }>(`/api/v1/admin/broadcasts/${id(broadcastId)}/test`, {
          method: 'POST',
          body: { channel, to },
        }),
      /** Needs a fresh 2FA step-up. No time = now. */
      send: async (broadcastId: string, scheduledAt?: string) =>
        (
          await request<{ broadcast: BroadcastDetail }>(`/api/v1/admin/broadcasts/${id(broadcastId)}/send`, {
            method: 'POST',
            body: scheduledAt ? { scheduledAt } : {},
          })
        ).broadcast,
      cancel: async (broadcastId: string) =>
        (
          await request<{ broadcast: BroadcastDetail }>(
            `/api/v1/admin/broadcasts/${id(broadcastId)}/cancel`,
            { method: 'POST' },
          )
        ).broadcast,
    },
    gallery: {
      list: () => request<{ pendingRemovals: number; albums: AdminAlbumSummary[] }>('/api/v1/admin/gallery'),
      album: async (eventId: string) =>
        (await request<{ album: AdminAlbum }>(`/api/v1/admin/gallery/${id(eventId)}`)).album,
      updateAlbum: async (eventId: string, input: { title?: string; isPublished?: boolean }) =>
        (
          await request<{ album: { title: string; isPublished: boolean } }>(
            `/api/v1/admin/gallery/${id(eventId)}`,
            { method: 'PATCH', body: input },
          )
        ).album,
      signatures: (eventId: string, count: number) =>
        request<PhotoUploadSignatures>(`/api/v1/admin/gallery/${id(eventId)}/signatures`, {
          method: 'POST',
          body: { count },
        }),
      upload: uploadPhotoToCloudinary,
      addPhotos: async (eventId: string, photos: { publicId: string; alt?: string }[]) =>
        (
          await request<{ photos: AdminPhoto[] }>(`/api/v1/admin/gallery/${id(eventId)}/photos`, {
            method: 'POST',
            body: { photos },
          })
        ).photos,
      /** People who had a ticket for this party, to tag. */
      guests: async (eventId: string, q: string, signal?: AbortSignal) =>
        (
          await request<{ data: GuestOption[] }>(
            `/api/v1/admin/gallery/${id(eventId)}/guests${queryString({ q })}`,
            signal ? { signal } : {},
          )
        ).data,
      updatePhoto: async (photoId: string, input: { alt?: string | null; isHidden?: boolean }) =>
        (
          await request<{ photo: AdminPhoto }>(`/api/v1/admin/gallery/photos/${id(photoId)}`, {
            method: 'PATCH',
            body: input,
          })
        ).photo,
      deletePhoto: (photoId: string) =>
        request<void>(`/api/v1/admin/gallery/photos/${id(photoId)}`, { method: 'DELETE' }),
      tag: async (photoId: string, contactId: string) =>
        (
          await request<{ photo: AdminPhoto }>(`/api/v1/admin/gallery/photos/${id(photoId)}/tags`, {
            method: 'POST',
            body: { contactId },
          })
        ).photo,
      untag: async (photoId: string, contactId: string) =>
        (
          await request<{ photo: AdminPhoto }>(
            `/api/v1/admin/gallery/photos/${id(photoId)}/tags/${id(contactId)}`,
            { method: 'DELETE' },
          )
        ).photo,
      removals: async (status: RemovalStatus = 'PENDING') =>
        (
          await request<{ data: PhotoRemoval[] }>(
            `/api/v1/admin/gallery/removal-requests${queryString({ status })}`,
          )
        ).data,
      decideRemoval: (requestId: string, decision: RemovalDecision) =>
        request<void>(`/api/v1/admin/gallery/removal-requests/${id(requestId)}`, {
          method: 'POST',
          body: { decision },
        }),
    },
    testimonials: {
      list: (query: { status?: TestimonialStatus; eventId?: string } = {}) =>
        request<TestimonialList>(`/api/v1/admin/testimonials${queryString(query)}`),
      decide: (testimonialId: string, status: 'APPROVED' | 'REJECTED') =>
        request<void>(`/api/v1/admin/testimonials/${id(testimonialId)}`, {
          method: 'POST',
          body: { status },
        }),
    },
    enquiries: {
      list: (query: { status?: EnquiryStatus; cursor?: string } = {}) =>
        request<EnquiryPage>(`/api/v1/admin/enquiries${queryString(query)}`),
      update: async (enquiryId: string, input: { status?: EnquiryStatus; notes?: string | null }) =>
        (
          await request<{ enquiry: AdminEnquiry }>(`/api/v1/admin/enquiries/${id(enquiryId)}`, {
            method: 'PATCH',
            body: input,
          })
        ).enquiry,
      remove: (enquiryId: string) =>
        request<void>(`/api/v1/admin/enquiries/${id(enquiryId)}`, { method: 'DELETE' }),
    },
    loyalty: {
      get: async () => (await request<{ programme: LoyaltyProgramme }>('/api/v1/admin/loyalty')).programme,
      updateRules: async (rules: LoyaltyRules) =>
        (
          await request<{ programme: LoyaltyProgramme }>('/api/v1/admin/loyalty/rules', {
            method: 'PUT',
            body: rules,
          })
        ).programme,
      createTier: async (input: LoyaltyTierInput) =>
        (
          await request<{ programme: LoyaltyProgramme }>('/api/v1/admin/loyalty/tiers', {
            method: 'POST',
            body: input,
          })
        ).programme,
      updateTier: async (tierId: string, input: Partial<LoyaltyTierInput>) =>
        (
          await request<{ programme: LoyaltyProgramme }>(`/api/v1/admin/loyalty/tiers/${id(tierId)}`, {
            method: 'PATCH',
            body: input,
          })
        ).programme,
      removeTier: async (tierId: string) =>
        (
          await request<{ programme: LoyaltyProgramme }>(`/api/v1/admin/loyalty/tiers/${id(tierId)}`, {
            method: 'DELETE',
          })
        ).programme,
      member: async (contactId: string) =>
        (await request<{ member: LoyaltyMember }>(`/api/v1/admin/loyalty/members/${id(contactId)}`)).member,
      adjustPoints: async (contactId: string, input: { points: number; note: string }) =>
        (
          await request<{ member: LoyaltyMember }>(`/api/v1/admin/loyalty/members/${id(contactId)}/points`, {
            method: 'POST',
            body: input,
          })
        ).member,
    },
    media: {
      /** 1) signature from our API, 2) direct upload to Cloudinary. Save the publicId on the event. */
      uploadFlyer: async (file: File) => {
        const signature = await request<FlyerUploadSignature>('/api/v1/admin/media/flyer-signature', {
          method: 'POST',
        });
        if (file.size > signature.maxBytes) {
          throw new ApiError(400, 'FILE_TOO_LARGE', 'Flyers must be 10 MB or smaller.');
        }
        return uploadFlyerToCloudinary(file, signature);
      },
      /** A logo (the site's or a sponsor's): same signed, direct upload as flyers. */
      uploadLogo: async (file: File) => {
        const signature = await request<FlyerUploadSignature>('/api/v1/admin/media/brand-signature', {
          method: 'POST',
        });
        if (file.size > signature.maxBytes) {
          throw new ApiError(400, 'FILE_TOO_LARGE', 'Logos must be 5 MB or smaller.');
        }
        return uploadFlyerToCloudinary(file, signature);
      },
    },
    analytics: {
      overview: async () =>
        (await request<{ overview: AnalyticsOverview }>('/api/v1/admin/analytics/overview')).overview,
      event: async (eventId: string) =>
        (await request<{ report: EventReport }>(`/api/v1/admin/analytics/events/${id(eventId)}`)).report,
      editions: (seriesId?: string) =>
        request<EditionsReport>(`/api/v1/admin/analytics/editions${queryString({ seriesId })}`),
    },
    /** Owner only; changes need a fresh 2FA step-up. */
    staff: {
      list: async () => (await request<{ data: StaffMember[] }>('/api/v1/staff')).data,
      invite: (input: StaffInviteInput) =>
        request<StaffInvite>('/api/v1/staff', { method: 'POST', body: input }),
      update: async (
        staffId: string,
        input: { name?: string; role?: StaffInviteInput['role']; status?: 'ACTIVE' | 'DISABLED' },
      ) =>
        (
          await request<{ staff: StaffMember }>(`/api/v1/staff/${id(staffId)}`, {
            method: 'PATCH',
            body: input,
          })
        ).staff,
      revokeSessions: (staffId: string) =>
        request<{ sessionsRevoked: number }>(`/api/v1/staff/${id(staffId)}/revoke-sessions`, {
          method: 'POST',
          body: {},
        }),
    },
    /** Read-only: the API has no way to change or delete these. */
    activity: {
      list: (query: { actionPrefix?: string; cursor?: string } = {}) =>
        request<{ data: AuditEntry[]; nextCursor: string | null }>(
          `/api/v1/audit${queryString({ limit: 50, ...query })}`,
        ),
      securityEvents: (query: { severity?: 'INFO' | 'WARN' | 'CRITICAL'; cursor?: string } = {}) =>
        request<{ data: SecurityEventEntry[]; nextCursor: string | null }>(
          `/api/v1/audit/security-events${queryString({ limit: 50, ...query })}`,
        ),
    },
  },
};
