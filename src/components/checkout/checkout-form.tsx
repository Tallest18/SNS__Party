'use client';

/**
 * Guest checkout: pick tickets → details → pay on Paystack's own page.
 *
 * Security notes (Section 3A.1):
 * - The browser sends tier ids, quantities and people. Every price comes from the API's quote.
 * - One Idempotency-Key per distinct attempt, so a double tap or retry never creates two orders.
 * - We only ever redirect to https://checkout.paystack.com (checked before leaving the site).
 * - The order access key goes to sessionStorage (this tab only), never into a URL.
 * - Marketing opt-ins are unticked by default (NDPA 2023); tickets are always delivered.
 * - A `?ref=` invite code (cookie) is sent as-is: the API decides if it counts, and it never
 *   changes the price.
 * - Member prices need a signed-in guest and an order on their own number. The API checks both.
 * - After a few wrong promo or access codes the API asks for the bot check before it checks
 *   another code (backend promo/code-guard.ts), then blocks codes for a while.
 */
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Turnstile, turnstileSiteKey, type TurnstileHandle } from '@/components/site/turnstile';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Checkbox, Input } from '@/components/ui/input';
import { api, ApiError } from '@/lib/api';
import {
  CONSENT_TEXT,
  addUnlocked,
  basketItems,
  clampQuantity,
  guestSlots,
  isPaystackCheckoutUrl,
  mergeTiers,
  newIdempotencyKey,
  rememberOrderKey,
  ticketCount,
  withEarlyTiers,
  withUnlockCodes,
  type Basket,
  type UnlockedTiers,
} from '@/lib/checkout';
import { errorMessage, needsCodeCheckTurnstile } from '@/lib/error-message';
import { TIER_STATE_LABEL, isBuyable, maxQuantity } from '@/lib/events';
import { percentOff } from '@/lib/loyalty';
import { formatPhoneInternational } from '@/lib/phone';
import { readReferralCode } from '@/lib/referral';
import { signInLink, useContact } from '@/lib/use-contact';
import { formatLagosClock, formatLagosDate, formatNaira } from '@/lib/utils';
import { checkoutDetailsForm, codeField } from '@/lib/validators';
import { currentUtm, currentVisit, trackingAllowed } from '@/lib/visit';
import type { CheckoutInput, PublicEventDetail } from '@/types/api';

type Errors = Partial<Record<string, string>>;

/** The `?ref=` invite code this browser remembered (read only when paying). */
function referral(): { referralCode?: string } {
  const code = typeof document === 'undefined' ? undefined : readReferralCode(document.cookie);
  return code ? { referralCode: code } : {};
}

/** Where this visit came from (a shared link or a broadcast), for the host's sales report. */
function visitSource(): Pick<CheckoutInput, 'utm' | 'visit'> {
  const utm = currentUtm(window.sessionStorage, window.location.search);
  const visit = trackingAllowed(navigator as Navigator & { globalPrivacyControl?: boolean })
    ? currentVisit(window.sessionStorage, document.referrer, window.location.hostname)
    : null;
  return { ...(utm ? { utm } : {}), ...(visit ? { visit } : {}) };
}

/** This checkout again after signing in, with the first choice still in the basket. */
function checkoutPath(slug: string, items: { tierId: string; quantity: number }[]): string {
  const first = items[0];
  const basket = first ? `?tier=${encodeURIComponent(first.tierId)}&qty=${first.quantity}` : '';
  return `/e/${slug}/checkout${basket}`;
}

export function CheckoutForm({
  event,
  initialBasket,
  testMode,
  whatsappNumber,
  rewardsEnabled = false,
  showAccessCode = false,
}: {
  event: PublicEventDetail;
  initialBasket: Basket;
  testMode: boolean;
  whatsappNumber: string | null;
  /** The loyalty programme is on: offer members a sign-in for their price. */
  rewardsEnabled?: boolean;
  /** Open the access-code box (the event page's "Got an access code?" link). */
  showAccessCode?: boolean;
}) {
  const queryClient = useQueryClient();
  const [basket, setBasket] = useState<Basket>(initialBasket);
  const [promoInput, setPromoInput] = useState('');
  const [promoCode, setPromoCode] = useState<string | undefined>();
  // null = not touched yet: a signed-in guest sees their own details, ready to change.
  const contact = useContact().data ?? null;
  const [nameInput, setName] = useState<string | null>(null);
  const [phoneInput, setPhone] = useState<string | null>(null);
  const [emailInput, setEmail] = useState<string | null>(null);
  const name = nameInput ?? [contact?.firstName, contact?.lastName].filter(Boolean).join(' ');
  const phone = phoneInput ?? contact?.phone ?? '';
  const email = emailInput ?? contact?.email ?? '';

  const perks = useQuery({
    queryKey: ['event-perks', event.slug],
    queryFn: () => api.me.loyalty.eventPerks(event.slug),
    enabled: contact !== null,
    staleTime: 60_000,
  });
  const member = perks.data?.member ?? null;
  const earlyTiers = perks.data?.earlyTiers;
  const hasPerks = member !== null && (member.discountBps > 0 || (earlyTiers?.length ?? 0) > 0);
  const [wantsPerks, setWantsPerks] = useState(true);
  const asMember = hasPerks && wantsPerks;
  const [guestRows, setGuests] = useState<{ name: string; phone: string }[]>([]);
  const [consent, setConsent] = useState({ whatsapp: false, email: false });
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const turnstile = useRef<TurnstileHandle>(null);
  const attempt = useRef<{ payload: string; key: string } | null>(null);
  // Set once the API asks for the bot check before checking more codes.
  const [codeCheckNeeded, setCodeCheckNeeded] = useState(false);
  // The latest Turnstile token, for requests made outside a render (single-use, see codeCheckToken).
  const tokenRef = useRef<string | null>(null);

  const [unlocked, setUnlocked] = useState<UnlockedTiers[]>([]);
  const [unlockInput, setUnlockInput] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  const allTiers = useMemo(
    () => mergeTiers(withEarlyTiers(event.tiers, asMember ? (earlyTiers ?? []) : []), unlocked),
    [event.tiers, unlocked, asMember, earlyTiers],
  );
  const privateTierIds = new Set(unlocked.flatMap((group) => group.tiers.map((t) => t.id)));
  const buyableTiers = allTiers.filter(isBuyable);
  const items = useMemo(() => withUnlockCodes(basketItems(basket), unlocked), [basket, unlocked]);
  const tickets = ticketCount(basket, allTiers);
  const slots = guestSlots(tickets);

  // Fewer tickets → guest rows beyond the ticket count are ignored.
  const guests = guestRows.slice(0, slots);

  // Debounce the basket so tapping + quickly doesn't send a quote per tap.
  const [debouncedItems, setDebouncedItems] = useState(items);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedItems(items), 300);
    return () => clearTimeout(timer);
  }, [items]);

  /**
   * After the API has asked for the bot check, every request that checks a code carries a fresh
   * Turnstile token. Tokens are single-use, so the widget is reset once one has been sent.
   */
  const codeCheckToken = useCallback((): { turnstileToken?: string } => {
    const token = tokenRef.current;
    if (!codeCheckNeeded || !token) return {};
    turnstile.current?.reset();
    return { turnstileToken: token };
  }, [codeCheckNeeded]);

  const codesInQuote = Boolean(promoCode) || debouncedItems.some((item) => item.unlockCode);
  const quote = useQuery({
    queryKey: ['quote', event.slug, debouncedItems, promoCode, asMember],
    queryFn: async ({ signal }) => {
      try {
        return await api.checkout.quote(
          {
            eventSlug: event.slug,
            items: debouncedItems,
            ...(promoCode ? { promoCode } : {}),
            ...(asMember ? { asMember } : {}),
            ...(codesInQuote ? codeCheckToken() : {}),
          },
          signal,
        );
      } catch (error) {
        if (needsCodeCheckTurnstile(error)) setCodeCheckNeeded(true);
        throw error;
      }
    },
    enabled: debouncedItems.length > 0,
    placeholderData: keepPreviousData,
    retry: false,
  });
  const [promoError, setPromoError] = useState<string | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);

  /** Checks a code against the current basket before using it, so a bad code never hides the total. */
  async function applyPromo() {
    const parsed = codeField.safeParse(promoInput);
    if (!parsed.success) {
      setPromoError(parsed.error.issues[0]?.message ?? 'Check the code');
      return;
    }
    if (codeCheckNeeded && turnstileSiteKey && !tokenRef.current) {
      setPromoError('Complete the quick “are you human” check below, then tap Apply again.');
      return;
    }
    setCheckingPromo(true);
    setPromoError(null);
    try {
      await api.checkout.quote({
        eventSlug: event.slug,
        items,
        promoCode: parsed.data,
        ...(asMember ? { asMember } : {}),
        ...codeCheckToken(),
      });
      setPromoCode(parsed.data);
    } catch (error) {
      if (needsCodeCheckTurnstile(error)) setCodeCheckNeeded(true);
      setPromoCode(undefined);
      setPromoError(errorMessage(error));
    } finally {
      setCheckingPromo(false);
    }
  }

  /** Private tiers (VIP lists, partners): the API says which tiers the code opens, if any. */
  async function unlock() {
    const parsed = codeField.safeParse(unlockInput);
    if (!parsed.success) {
      setUnlockError(parsed.error.issues[0]?.message ?? 'Check the code');
      return;
    }
    if (codeCheckNeeded && turnstileSiteKey && !tokenRef.current) {
      setUnlockError('Complete the quick “are you human” check below, then tap Unlock again.');
      return;
    }
    setUnlocking(true);
    setUnlockError(null);
    try {
      const tiers = await api.checkout.unlock({
        eventSlug: event.slug,
        code: parsed.data,
        ...codeCheckToken(),
      });
      setUnlocked((current) => addUnlocked(current, { code: parsed.data, tiers }));
      setUnlockInput('');
    } catch (error) {
      if (needsCodeCheckTurnstile(error)) setCodeCheckNeeded(true);
      setUnlockError(errorMessage(error));
    } finally {
      setUnlocking(false);
    }
  }

  const onToken = useCallback((token: string | null) => {
    tokenRef.current = token;
    setTurnstileToken(token);
  }, []);

  // A fresh bot check after "complete the check" on the total: price it again.
  const { refetch } = quote;
  const quoteNeedsCheck = needsCodeCheckTurnstile(quote.error);
  useEffect(() => {
    if (quoteNeedsCheck && turnstileToken) void refetch();
  }, [quoteNeedsCheck, turnstileToken, refetch]);

  function setQuantity(tierId: string, qty: number) {
    const tier = allTiers.find((t) => t.id === tierId);
    if (!tier) return;
    setBasket((current) => ({ ...current, [tierId]: clampQuantity(tier, qty) }));
  }

  /** Without perks, tickets that were only open for members leave the basket again. */
  function togglePerks(on: boolean) {
    setWantsPerks(on);
    if (on) return;
    const early = new Set(earlyTiers?.map((t) => t.id));
    setBasket((current) => Object.fromEntries(Object.entries(current).filter(([id]) => !early.has(id))));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (items.length === 0) {
      setFormError('Choose at least one ticket.');
      return;
    }
    const filledGuests = guests.filter((g) => g.name.trim() || g.phone.trim());
    const parsed = checkoutDetailsForm.safeParse({
      name,
      phone,
      email,
      guests: filledGuests,
      ageConfirmed,
      minAge: event.minAge,
    });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) next[issue.path.join('.')] ??= issue.message;
      setErrors(next);
      setFormError('Please check the highlighted details.');
      return;
    }
    if (asMember && parsed.data.phone !== contact?.phone) {
      setErrors({
        phone: 'Member perks only work on your own number. Change it back, or untick them above.',
      });
      setFormError('Please check the highlighted details.');
      return;
    }
    setErrors({});
    if (turnstileSiteKey && !turnstileToken) {
      setFormError('Please complete the quick “are you human” check.');
      return;
    }

    const details = parsed.data;
    const input: CheckoutInput = {
      eventSlug: event.slug,
      items,
      ...(promoCode ? { promoCode } : {}),
      ...(asMember ? { asMember } : {}),
      ...referral(),
      buyer: { name: details.name, phone: details.phone, ...(details.email ? { email: details.email } : {}) },
      guests: details.guests,
      consent: { whatsapp: consent.whatsapp, email: consent.email && Boolean(details.email) },
      ageConfirmed: details.ageConfirmed,
      ...visitSource(),
    };
    // Same attempt → same key (a retry returns the same order). Anything changed → a new key.
    const payload = JSON.stringify(input);
    if (attempt.current?.payload !== payload) attempt.current = { payload, key: newIdempotencyKey() };

    setSubmitting(true);
    try {
      const result = await api.checkout.start(
        { ...input, ...(turnstileToken ? { turnstileToken } : {}) },
        attempt.current.key,
      );
      if (!isPaystackCheckoutUrl(result.authorizationUrl)) {
        throw new Error('unexpected payment page');
      }
      rememberOrderKey(window.sessionStorage, result.reference, result.accessKey);
      window.location.assign(result.authorizationUrl);
    } catch (error) {
      setSubmitting(false);
      turnstile.current?.reset();
      if (error instanceof ApiError && error.status === 409) {
        // Sold out / limit reached: refresh live availability and the quote.
        await queryClient.invalidateQueries({ queryKey: ['availability', event.slug] });
        await queryClient.invalidateQueries({ queryKey: ['quote', event.slug] });
      }
      setFormError(
        error instanceof Error && error.message === 'unexpected payment page'
          ? 'Something went wrong starting the payment. Please try again.'
          : errorMessage(error),
      );
    }
  }

  const q = quote.data;

  return (
    <form onSubmit={submit} noValidate className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <div className="flex flex-col gap-8">
        {testMode ? (
          <Alert tone="warning">
            <strong>Test mode:</strong> no real money is taken. Pay with Paystack&apos;s test card 4084 0840
            8408 4081, any future date, CVV 408, PIN 0000, OTP 123456.
          </Alert>
        ) : null}

        <section aria-labelledby="tickets-step">
          <h2 id="tickets-step" className="text-2xl font-bold text-brand-white">
            1. Your tickets
          </h2>
          {member && hasPerks ? (
            <label className="mt-3 flex items-start gap-3 rounded-2xl border border-brand-pink/50 p-4">
              <Checkbox
                checked={wantsPerks}
                onChange={(e) => togglePerks(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <span className="font-semibold text-brand-white">
                  {member.tierName}:{' '}
                  {[
                    ...(member.discountBps > 0 ? [`${percentOff(member.discountBps)} off`] : []),
                    ...(earlyTiers && earlyTiers.length > 0 ? ['early access'] : []),
                  ].join(' and ')}
                </span>
                <span className="block text-sm">
                  For an order on your own number{member.phone ? ` (${member.phone})` : ''}.
                </span>
              </span>
            </label>
          ) : rewardsEnabled && contact === null ? (
            <p className="mt-2 text-sm">
              Have SNS rewards?{' '}
              <Link
                href={signInLink(checkoutPath(event.slug, items))}
                className="text-brand-blue hover:underline"
              >
                Sign in for your member price and early access
              </Link>
            </p>
          ) : null}
          <ul className="mt-3 flex flex-col gap-3">
            {allTiers.map((tier) => {
              const qty = basket[tier.id] ?? 0;
              const buyable = isBuyable(tier);
              return (
                <li key={tier.id}>
                  <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="font-bold text-brand-white">
                        {tier.name}{' '}
                        <span className="text-brand-pink-bright">{formatNaira(tier.priceKobo)}</span>{' '}
                        {privateTierIds.has(tier.id) ? <Badge tone="blue">Unlocked</Badge> : null}
                      </p>
                      {tier.seatsPerUnit > 1 ? (
                        <p className="text-sm">Seats {tier.seatsPerUnit} people</p>
                      ) : null}
                      {tier.bundle ? (
                        <p className="text-sm">
                          Buy {tier.bundle.buy}, pay for {tier.bundle.payFor}
                        </p>
                      ) : null}
                      {!buyable ? <Badge className="mt-1">{TIER_STATE_LABEL[tier.state]}</Badge> : null}
                      {buyable && tier.lowStock && tier.remaining !== undefined ? (
                        <Badge tone="warning" className="mt-1">
                          Only {tier.remaining} left
                        </Badge>
                      ) : null}
                    </div>
                    {buyable ? (
                      <div
                        className="flex items-center rounded-full border border-brand-border"
                        role="group"
                        aria-label={`${tier.name} quantity`}
                      >
                        <button
                          type="button"
                          className="size-11 rounded-full text-xl text-brand-white disabled:opacity-40"
                          onClick={() => setQuantity(tier.id, qty <= tier.minPerOrder ? 0 : qty - 1)}
                          disabled={qty === 0}
                          aria-label={`One less ${tier.name}`}
                        >
                          −
                        </button>
                        <output
                          className="w-8 text-center text-lg font-bold text-brand-white tabular-nums"
                          aria-live="polite"
                        >
                          {qty}
                        </output>
                        <button
                          type="button"
                          className="size-11 rounded-full text-xl text-brand-white disabled:opacity-40"
                          onClick={() => setQuantity(tier.id, qty === 0 ? tier.minPerOrder : qty + 1)}
                          disabled={qty >= maxQuantity(tier)}
                          aria-label={`One more ${tier.name}`}
                        >
                          +
                        </button>
                      </div>
                    ) : null}
                  </Card>
                </li>
              );
            })}
          </ul>
          {buyableTiers.length === 0 ? <p className="mt-3">No tickets are on sale right now.</p> : null}

          <details id="access-code" className="mt-4" open={showAccessCode || undefined}>
            <summary className="cursor-pointer text-sm font-semibold text-brand-blue">
              Got an access code from SNS?
            </summary>
            <div className="mt-3 flex gap-2">
              <Field
                label="Access code"
                className="flex-1"
                error={unlockError ?? undefined}
                hint="For private tickets (guest lists, partners). Promo codes go in the box next to the total."
              >
                <Input
                  value={unlockInput}
                  onChange={(e) => {
                    setUnlockInput(e.target.value.toUpperCase());
                    setUnlockError(null);
                  }}
                  maxLength={40}
                  autoCapitalize="characters"
                  autoComplete="off"
                />
              </Field>
              <Button
                variant="outline"
                size="sm"
                className="mt-7"
                onClick={() => void unlock()}
                disabled={!unlockInput.trim() || unlocking}
              >
                Unlock
              </Button>
            </div>
          </details>
        </section>

        <section aria-labelledby="details-step" className="flex flex-col gap-4">
          <h2 id="details-step" className="text-2xl font-bold text-brand-white">
            2. Your details
          </h2>
          <Field label="Full name" error={errors.name} hint="As on your ID: it's checked at the door.">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              maxLength={80}
            />
          </Field>
          <Field label="WhatsApp number" error={errors.phone} hint="Your ticket QR is sent here.">
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0803 123 4567"
              maxLength={32}
            />
          </Field>
          <Field label="Email (optional)" error={errors.email} hint="For a copy of your ticket and receipt.">
            <Input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              autoComplete="email"
            />
          </Field>

          {slots > 0 ? (
            <fieldset className="flex flex-col gap-3 rounded-2xl border border-brand-border p-4">
              <legend className="px-1 font-semibold text-brand-white">Coming with friends? (optional)</legend>
              <p className="text-sm">
                Add a friend and they get their own QR on WhatsApp. Tickets you don&apos;t assign stay with
                you; you can transfer them later from My tickets.
              </p>
              {guests.map((guest, index) => (
                <div key={index} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                  <Field label={`Friend ${index + 1} name`} error={errors[`guests.${index}.name`]}>
                    <Input
                      value={guest.name}
                      onChange={(e) =>
                        setGuests((rows) =>
                          rows.map((r, i) => (i === index ? { ...r, name: e.target.value } : r)),
                        )
                      }
                      maxLength={80}
                    />
                  </Field>
                  <Field label={`Friend ${index + 1} WhatsApp`} error={errors[`guests.${index}.phone`]}>
                    <Input
                      value={guest.phone}
                      type="tel"
                      inputMode="tel"
                      onChange={(e) =>
                        setGuests((rows) =>
                          rows.map((r, i) => (i === index ? { ...r, phone: e.target.value } : r)),
                        )
                      }
                      maxLength={32}
                    />
                  </Field>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setGuests((rows) => rows.filter((_, i) => i !== index))}
                    aria-label={`Remove friend ${index + 1}`}
                  >
                    Remove
                  </Button>
                </div>
              ))}
              {guests.length < slots ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="self-start"
                  onClick={() => setGuests((rows) => [...rows.slice(0, slots), { name: '', phone: '' }])}
                >
                  + Add a friend ({slots - guests.length} ticket{slots - guests.length === 1 ? '' : 's'} left)
                </Button>
              ) : null}
            </fieldset>
          ) : null}

          <div className="flex flex-col gap-3">
            {event.minAge > 0 ? (
              <label className="flex items-start gap-3">
                <Checkbox
                  checked={ageConfirmed}
                  onChange={(e) => setAgeConfirmed(e.target.checked)}
                  aria-invalid={errors.ageConfirmed ? true : undefined}
                  className="mt-0.5"
                />
                <span>
                  I&apos;m {event.minAge} or older and will bring ID.{' '}
                  {errors.ageConfirmed ? (
                    <span role="alert" className="block text-sm text-brand-danger">
                      {errors.ageConfirmed}
                    </span>
                  ) : null}
                </span>
              </label>
            ) : null}
            <label className="flex items-start gap-3">
              <Checkbox
                checked={consent.whatsapp}
                onChange={(e) => setConsent((c) => ({ ...c, whatsapp: e.target.checked }))}
                className="mt-0.5"
              />
              <span>{CONSENT_TEXT.whatsapp}</span>
            </label>
            {email.trim() ? (
              <label className="flex items-start gap-3">
                <Checkbox
                  checked={consent.email}
                  onChange={(e) => setConsent((c) => ({ ...c, email: e.target.checked }))}
                  className="mt-0.5"
                />
                <span>{CONSENT_TEXT.email}</span>
              </label>
            ) : null}
            <p className="text-xs text-brand-grey">
              Your ticket is always sent, whether or not you tick these. See our{' '}
              <Link href="/privacy" className="text-brand-blue hover:underline">
                privacy notice
              </Link>
              .
            </p>
          </div>
        </section>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <Card className="flex flex-col gap-4">
          <div>
            <h2 className="text-xl font-bold text-brand-white">{event.title}</h2>
            <p className="text-sm">
              {formatLagosDate(event.startsAt)} · {formatLagosClock(event.startsAt)}
            </p>
          </div>

          {items.length === 0 ? (
            <p>Choose your tickets to see the total.</p>
          ) : q ? (
            <dl className="flex flex-col gap-1.5 text-sm" aria-live="polite" aria-busy={quote.isFetching}>
              {q.lines.map((line) => (
                <div key={line.tierId} className="flex justify-between gap-3">
                  <dt>
                    {line.quantity} × {line.tierName}
                  </dt>
                  <dd className="text-brand-white tabular-nums">{formatNaira(line.subtotalKobo)}</dd>
                </div>
              ))}
              {q.memberDiscountKobo > 0 ? (
                <div className="flex justify-between gap-3 text-brand-success">
                  <dt>{member?.tierName ?? 'Member'} price</dt>
                  <dd className="tabular-nums">−{formatNaira(q.memberDiscountKobo)}</dd>
                </div>
              ) : null}
              {q.discountKobo > q.memberDiscountKobo ? (
                <div className="flex justify-between gap-3 text-brand-success">
                  <dt>Discount</dt>
                  <dd className="tabular-nums">−{formatNaira(q.discountKobo - q.memberDiscountKobo)}</dd>
                </div>
              ) : null}
              {q.feeKobo > 0 ? (
                <div className="flex justify-between gap-3">
                  <dt>Card / transfer fee</dt>
                  <dd className="text-brand-white tabular-nums">{formatNaira(q.feeKobo)}</dd>
                </div>
              ) : null}
              <div className="mt-2 flex justify-between gap-3 border-t border-brand-border pt-2 text-base font-bold text-brand-white">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatNaira(q.totalKobo)}</dd>
              </div>
              <p className="text-xs">
                {q.ticketCount} ticket{q.ticketCount === 1 ? '' : 's'} · held for 15 minutes while you pay
              </p>
            </dl>
          ) : quote.isError ? (
            <div role="alert" className="flex flex-col items-start gap-2 text-sm text-brand-danger">
              <p>{errorMessage(quote.error)}</p>
              {promoCode ? (
                // A code that fitted the old basket may not fit the new one (e.g. a minimum).
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPromoCode(undefined);
                    setPromoInput('');
                  }}
                >
                  Remove code {promoCode}
                </Button>
              ) : null}
            </div>
          ) : (
            <p role="status">Working out your total…</p>
          )}

          <div className="flex gap-2">
            <Field
              label="Promo code"
              className="flex-1"
              error={promoError ?? undefined}
              hint={
                promoCode && q?.promoApplied
                  ? `${promoCode} applied`
                  : promoCode && q && q.memberDiscountKobo > 0
                    ? 'Your member price saves you more, so we used that.'
                    : undefined
              }
            >
              <Input
                value={promoInput}
                onChange={(e) => {
                  setPromoInput(e.target.value.toUpperCase());
                  setPromoError(null);
                }}
                maxLength={40}
                autoCapitalize="characters"
              />
            </Field>
            <Button
              variant="outline"
              size="sm"
              className="mt-7"
              onClick={() => void applyPromo()}
              disabled={!promoInput.trim() || items.length === 0 || checkingPromo}
            >
              Apply
            </Button>
          </div>

          <Turnstile ref={turnstile} onToken={onToken} action="checkout" />

          {formError ? <Alert tone="danger">{formError}</Alert> : null}

          <Button
            type="submit"
            size="lg"
            disabled={submitting || items.length === 0 || !q || quote.isFetching}
          >
            {submitting ? 'Opening secure payment…' : q ? `Pay ${formatNaira(q.totalKobo)}` : 'Pay'}
          </Button>
          <p className="text-xs text-brand-grey">
            You&apos;ll pay on Paystack&apos;s secure page (card, bank transfer or USSD). SNS never sees your
            card details.
            {whatsappNumber ? ` Questions? WhatsApp ${formatPhoneInternational(whatsappNumber)}.` : ''}
          </p>
        </Card>
      </aside>
    </form>
  );
}
