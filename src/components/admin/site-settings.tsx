'use client';

/**
 * Settings → Look, Sponsors, Fees and Connected services (Section 4.9 "Settings").
 * Colours: the API refuses a colour that can't be read on the dark site and works out the lighter and
 * deeper shades itself, so whatever is saved here stays readable. Logos go straight to Cloudinary with
 * a signed, admin-only upload. Fees can only be changed by the Owner. Connected services show only
 * "set up / not set up": no key ever leaves the server.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import Link from 'next/link';
import { useRef, useState, type CSSProperties } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { HEADLINE_FONTS } from '@/lib/theme';
import type { HeadlineFont, IntegrationStatus, LookSettings, Sponsor, SponsorInput } from '@/types/api';

const HEX = /^#[0-9A-Fa-f]{6}$/;
const LOGO_TYPES = ['image/png', 'image/webp', 'image/jpeg'];
const LOOK_KEY = ['admin', 'look'] as const;

/** The SNS colours, read from the stylesheet (the admin itself always uses the default look). */
function defaultColour(name: 'pink' | 'blue'): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--brand-${name}`).trim().toUpperCase();
}

function checkLogo(file: File): string | null {
  if (!LOGO_TYPES.includes(file.type)) return 'Logos must be PNG, WebP or JPG images.';
  if (file.size > 5 * 1024 * 1024) return 'Logos must be 5 MB or smaller.';
  return null;
}

// ── Look ──

export function LookSection() {
  const query = useQuery({ queryKey: LOOK_KEY, queryFn: api.admin.settings.getLook });
  if (query.isPending) return <p role="status">Loading…</p>;
  if (query.isError) return <Alert tone="danger">{errorMessage(query.error)}</Alert>;
  return <LookForm key={JSON.stringify(query.data)} look={query.data} />;
}

function ColourField({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const valid = HEX.test(value);
  return (
    <Field label={label} hint={hint} error={valid ? undefined : 'Use a colour code like #E5197E'}>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label}: colour picker`}
          value={valid ? value.toLowerCase() : '#000000'}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="size-11 shrink-0 cursor-pointer rounded-lg border border-brand-border bg-transparent"
        />
        <Input
          value={value}
          maxLength={7}
          spellCheck={false}
          onChange={(e) => onChange(e.target.value.trim().toUpperCase())}
          className="font-mono uppercase"
        />
      </div>
    </Field>
  );
}

function LookForm({ look }: { look: LookSettings }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [main, setMain] = useState(look.mainColour);
  const [second, setSecond] = useState(look.secondColour);
  const [font, setFont] = useState<HeadlineFont>(look.headlineFont);
  const [logo, setLogo] = useState(look.logo ? { url: look.logo.url, publicId: look.logo.publicId } : null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const valid = HEX.test(main) && HEX.test(second);
  const preview = {
    '--brand-pink': HEX.test(main) ? main : undefined,
    '--brand-pink-bright': HEX.test(main) ? main : undefined,
    '--brand-blue': HEX.test(second) ? second : undefined,
    '--font-display': HEADLINE_FONTS.find((f) => f.value === font)?.variable,
  } as CSSProperties;

  async function uploadLogo(file: File) {
    const problem = checkLogo(file);
    if (problem) return setError(problem);
    setError(null);
    setUploading(true);
    try {
      const uploaded = await api.admin.media.uploadLogo(file);
      setLogo({ url: URL.createObjectURL(file), publicId: uploaded.publicId });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function save() {
    if (!valid) return setError('Fix the colour codes first.');
    setError(null);
    setSaving(true);
    try {
      const saved = await api.admin.settings.updateLook({
        mainColour: main,
        secondColour: second,
        headlineFont: font,
        logoPublicId: logo?.publicId ?? null,
      });
      queryClient.setQueryData(LOOK_KEY, saved);
      toast('Saved. The public site updates within a minute.', 'success');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold text-brand-white">Look</h2>
        <p className="text-sm">
          Colours, headline font and logo for the public site. Emails, tickets and share cards keep the SNS
          look.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <ColourField
          label="Main colour"
          hint="Headlines, glows and buttons"
          value={main}
          onChange={setMain}
        />
        <ColourField label="Second colour" hint="Links and highlights" value={second} onChange={setSecond} />
      </div>
      <Field label="Headline font">
        <Select value={font} onChange={(e) => setFont(e.target.value as HeadlineFont)}>
          {HEADLINE_FONTS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </Select>
      </Field>

      <div
        style={preview}
        className="rounded-xl border border-brand-border bg-brand-black p-4"
        aria-label="Preview"
      >
        <p className="text-xs uppercase tracking-[0.3em] text-brand-pink-bright">Preview</p>
        <p className="mt-1 -rotate-1 font-display text-4xl text-brand-white">
          Sugar <span className="text-brand-blue">&amp;</span>{' '}
          <span className="text-brand-pink">Secrets</span>
        </p>
        <p className="mt-2 text-sm">
          The site makes the shades a little lighter or deeper where needed so text stays readable.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-brand-white">Logo</p>
        {logo ? (
          <div className="flex items-center gap-3">
            <Image
              src={logo.url}
              alt="Current logo"
              width={120}
              height={48}
              unoptimized
              className="h-12 w-auto max-w-32 object-contain"
            />
            <Button size="sm" variant="ghost" onClick={() => setLogo(null)}>
              Use the SNS wordmark
            </Button>
          </div>
        ) : (
          <p className="text-sm">The SNS wordmark is in use.</p>
        )}
        <label className="flex flex-col gap-1 text-sm">
          <span>Upload a logo (PNG with a see-through background works best, up to 5 MB)</span>
          <input
            ref={fileInput}
            type="file"
            accept={LOGO_TYPES.join(',')}
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void uploadLogo(file);
            }}
            className="text-sm file:mr-3 file:rounded-full file:border-0 file:bg-brand-surface-raised file:px-4 file:py-2 file:text-brand-white"
          />
        </label>
        {uploading ? (
          <p role="status" className="text-sm">
            Uploading…
          </p>
        ) : null}
      </div>

      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        <Button disabled={saving || uploading} onClick={() => void save()}>
          {saving ? 'Saving…' : 'Save look'}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setMain(defaultColour('pink'));
            setSecond(defaultColour('blue'));
            setFont('knewave');
          }}
        >
          Back to the SNS colours
        </Button>
      </div>
    </Card>
  );
}

// ── Sponsors ──

const SPONSORS_KEY = ['admin', 'sponsors'] as const;

export function SponsorsSection() {
  const query = useQuery({ queryKey: SPONSORS_KEY, queryFn: api.admin.settings.getSponsors });
  if (query.isPending) return null;
  if (query.isError) return <Alert tone="danger">{errorMessage(query.error)}</Alert>;
  return <SponsorsForm sponsors={query.data} />;
}

function SponsorsForm({ sponsors }: { sponsors: Sponsor[] }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const asInput = (s: Sponsor): SponsorInput => ({
    id: s.id,
    name: s.name,
    url: s.url,
    logoPublicId: s.logo.publicId,
  });

  async function saveList(list: SponsorInput[], done: string) {
    setBusy(true);
    setError(null);
    try {
      queryClient.setQueryData(SPONSORS_KEY, await api.admin.settings.updateSponsors(list));
      toast(done, 'success');
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedUrl = url.trim();
    if (trimmedName.length < 2) return setError('Enter the sponsor’s name.');
    if (trimmedUrl && !/^https:\/\/[^\s]+$/i.test(trimmedUrl))
      return setError('Links must start with https://');
    if (!file) return setError('Choose the sponsor’s logo.');
    const problem = checkLogo(file);
    if (problem) return setError(problem);
    setBusy(true);
    setError(null);
    try {
      const uploaded = await api.admin.media.uploadLogo(file);
      const ok = await saveList(
        [
          ...sponsors.map(asInput),
          { name: trimmedName, url: trimmedUrl || null, logoPublicId: uploaded.publicId },
        ],
        `${trimmedName} added`,
      );
      if (ok) {
        setName('');
        setUrl('');
        setFile(null);
        if (fileInput.current) fileInput.current.value = '';
      }
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold text-brand-white">Sponsors</h2>
        <p className="text-sm">Their logos show at the bottom of the home page, up to 12.</p>
      </div>
      {sponsors.length === 0 ? <p className="text-sm">No sponsors yet.</p> : null}
      <ul className="flex flex-col gap-2">
        {sponsors.map((sponsor, index) => (
          <li key={sponsor.id} className="flex items-center gap-3 rounded-xl border border-brand-border p-3">
            <Image
              src={sponsor.logo.url}
              alt=""
              width={80}
              height={32}
              unoptimized
              className="h-8 w-20 shrink-0 object-contain"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-brand-white">{sponsor.name}</p>
              {sponsor.url ? <p className="truncate text-xs">{sponsor.url}</p> : null}
            </div>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy || index === 0}
              aria-label={`Move ${sponsor.name} up`}
              onClick={() => {
                const list = sponsors.map(asInput);
                [list[index - 1], list[index]] = [list[index]!, list[index - 1]!];
                void saveList(list, 'Order saved');
              }}
            >
              ↑
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={busy}
              onClick={() => {
                if (!window.confirm(`Remove ${sponsor.name}?`)) return;
                void saveList(
                  sponsors.filter((s) => s.id !== sponsor.id).map(asInput),
                  `${sponsor.name} removed`,
                );
              }}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
      {sponsors.length < 12 ? (
        <form noValidate onSubmit={(e) => void add(e)} className="flex flex-col gap-3">
          <h3 className="font-semibold text-brand-white">Add a sponsor</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name">
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
            </Field>
            <Field label="Website (optional)" hint="https:// only">
              <Input
                type="url"
                inputMode="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                maxLength={300}
              />
            </Field>
          </div>
          <label className="flex flex-col gap-1 text-sm">
            <span>Logo (PNG, WebP or JPG, up to 5 MB)</span>
            <input
              ref={fileInput}
              type="file"
              accept={LOGO_TYPES.join(',')}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="text-sm file:mr-3 file:rounded-full file:border-0 file:bg-brand-surface-raised file:px-4 file:py-2 file:text-brand-white"
            />
          </label>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Button type="submit" variant="outline" className="self-start" disabled={busy}>
            {busy ? 'Saving…' : 'Add sponsor'}
          </Button>
        </form>
      ) : error ? (
        <Alert tone="danger">{error}</Alert>
      ) : null}
    </Card>
  );
}

// ── Fees ──

export function FeesSection({ canChange }: { canChange: boolean }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const query = useQuery({ queryKey: ['admin', 'fees'], queryFn: api.admin.settings.getFees });
  const [busy, setBusy] = useState(false);

  async function change(feeBearer: 'BUYER' | 'HOST') {
    setBusy(true);
    try {
      queryClient.setQueryData(['admin', 'fees'], await api.admin.settings.updateFees({ feeBearer }));
      toast('Saved. New orders use this straight away.', 'success');
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setBusy(false);
    }
  }

  if (query.isPending) return null;
  if (query.isError) return <Alert tone="danger">{errorMessage(query.error)}</Alert>;
  const current = query.data.feeBearer;
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-xl font-bold text-brand-white">Paystack fees</h2>
      <p className="text-sm">
        Who pays Paystack’s fee on each order, for every party. Only the Owner can change it.
      </p>
      <fieldset disabled={!canChange || busy} className="flex flex-col gap-2">
        <legend className="sr-only">Who pays the fee</legend>
        {(
          [
            ['BUYER', 'Guests pay it', 'Added to the total at checkout, shown before they pay.'],
            ['HOST', 'SNS absorbs it', 'Guests pay the ticket price only; the fee comes out of your payout.'],
          ] as const
        ).map(([value, label, note]) => (
          <label key={value} className="flex items-start gap-3 rounded-xl border border-brand-border p-3">
            <input
              type="radio"
              name="feeBearer"
              className="mt-1 size-4 accent-brand-pink"
              checked={current === value}
              onChange={() => void change(value)}
            />
            <span>
              <span className="block font-semibold text-brand-white">{label}</span>
              <span className="text-sm">{note}</span>
            </span>
          </label>
        ))}
      </fieldset>
    </Card>
  );
}

// ── Connected services ──

function Status({ ok, yes = 'Set up', no = 'Not set up' }: { ok: boolean; yes?: string; no?: string }) {
  return <Badge tone={ok ? 'success' : 'warning'}>{ok ? yes : no}</Badge>;
}

const TEMPLATE_NAMES: Record<keyof IntegrationStatus['messaging']['templates'], string> = {
  ticket: 'Ticket',
  otp: 'Sign-in code',
  alert: 'Host alert',
  waitlist: 'Waitlist',
  reminder: 'Reminder',
  thanks: 'Thank you',
  earlyAccess: 'Early access',
  photos: 'Your photos',
};

export function IntegrationsSection() {
  const query = useQuery({ queryKey: ['admin', 'integrations'], queryFn: api.admin.settings.integrations });
  if (query.isPending) return null;
  if (query.isError) return <Alert tone="danger">{errorMessage(query.error)}</Alert>;
  const s = query.data;
  const rows: [string, React.ReactNode][] = [
    [
      'Paystack (card and bank payments)',
      s.payments.paystack ? (
        <Badge tone={s.payments.mode === 'live' ? 'success' : 'warning'}>
          {s.payments.mode === 'live' ? 'Live' : 'Test mode'}
        </Badge>
      ) : (
        <Status ok={false} />
      ),
    ],
    [
      'Paystack webhook address check',
      <Status key="ip" ok={s.payments.webhookIpAllowlist} yes="On" no="Off" />,
    ],
    [
      'WhatsApp messages',
      s.messaging.provider === 'console' ? (
        <Badge tone="warning">Practice mode (not sent)</Badge>
      ) : (
        <Status ok={s.messaging.whatsapp} />
      ),
    ],
    ['WhatsApp delivery receipts', <Status key="wh" ok={s.messaging.whatsappWebhook} />],
    ['Email (Resend)', <Status key="em" ok={s.messaging.email} />],
    ['Email bounce reports', <Status key="emw" ok={s.messaging.emailWebhook} />],
    ['SMS backup (Termii)', <Status key="sms" ok={s.messaging.sms} />],
    ['Photo and flyer storage (Cloudinary)', <Status key="cl" ok={s.media.cloudinary} />],
    ['Bot check (Cloudflare Turnstile)', <Status key="ts" ok={s.security.turnstile} yes="On" no="Off" />],
    ['Error alerts (Sentry)', <Status key="se" ok={s.security.sentry} />],
    ['Background jobs (Redis)', <Status key="re" ok={s.security.redis} />],
    ['Ticket signing key', <Status key="tk" ok={s.security.ticketSigningKey} />],
  ];
  const templates = Object.entries(s.messaging.templates) as [keyof typeof TEMPLATE_NAMES, boolean][];
  return (
    <Card className="flex flex-col gap-3">
      <div>
        <h2 className="text-xl font-bold text-brand-white">Connected services</h2>
        <p className="text-sm">
          Keys live on the server and are never shown here. To change one, update the server settings (see the
          deployment guide).
        </p>
      </div>
      <dl className="flex flex-col divide-y divide-brand-border text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3 py-2">
            <dt>{label}</dt>
            <dd className="shrink-0">{value}</dd>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3 py-2">
          <dt>Host alerts go to</dt>
          <dd className="shrink-0 tabular-nums text-brand-white">
            {s.security.hostAlertsTo ?? 'Nobody yet'}
          </dd>
        </div>
      </dl>
      <div>
        <h3 className="text-sm font-semibold text-brand-white">
          WhatsApp message templates approved by Meta
        </h3>
        <ul className="mt-2 flex flex-wrap gap-2">
          {templates.map(([key, ok]) => (
            <li key={key}>
              <Badge tone={ok ? 'success' : 'neutral'}>
                {TEMPLATE_NAMES[key]}
                <span className="sr-only">{ok ? ': set up' : ': not set up'}</span>
                {ok ? ' ✓' : ''}
              </Badge>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

/** Where the other settings live (they belong to their own screens). */
export function OtherSettings() {
  const links = [
    { href: '/admin/broadcasts', label: 'Message templates and broadcasts' },
    { href: '/admin/loyalty', label: 'Loyalty rules and tier names' },
    { href: '/admin/referrals', label: 'Referral rewards and flags' },
    { href: '/admin/promo-codes', label: 'Promo and access codes' },
  ];
  return (
    <Card className="flex flex-col gap-2">
      <h2 className="text-xl font-bold text-brand-white">Elsewhere</h2>
      <ul className="flex flex-col gap-1 text-sm">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-brand-blue hover:text-brand-white">
              {l.label} →
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
