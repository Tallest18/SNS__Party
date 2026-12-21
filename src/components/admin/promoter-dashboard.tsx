'use client';

/**
 * A promoter's own dashboard (/admin/promoter): their invite links, clicks, sales, ticket money and
 * commission. The API only ever returns the signed-in promoter's own figures (`promoter:self`).
 */
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button, ExternalButtonLink } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { commissionText } from '@/lib/growth';
import { formatLagosDate, formatLagosDateTime, formatNaira } from '@/lib/utils';

export function PromoterDashboard() {
  const dashboard = useQuery({ queryKey: ['promoter', 'me'], queryFn: api.promoter.me });
  if (dashboard.isPending) return <p role="status">Loading…</p>;
  if (dashboard.isError) return <Alert tone="danger">{errorMessage(dashboard.error)}</Alert>;
  const data = dashboard.data;
  const { totals } = data;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-4xl text-brand-white">{data.promoter.displayName}</h1>
        <p className="text-sm">
          Your code <span className="font-mono text-brand-white">{data.referralCode}</span> ·{' '}
          {commissionText(data.promoter.commissionBps)}
          {data.promoter.isActive ? null : (
            <Badge tone="warning" className="ml-2">
              Paused by SNS
            </Badge>
          )}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-sm">Link clicks</p>
          <p className="text-2xl font-bold text-brand-white">{data.clicks}</p>
        </Card>
        <Card>
          <p className="text-sm">Orders · tickets</p>
          <p className="text-2xl font-bold text-brand-white">
            {totals.orders} · {totals.tickets}
          </p>
        </Card>
        <Card>
          <p className="text-sm">Ticket money you brought in</p>
          <p className="text-2xl font-bold text-brand-pink-bright">{formatNaira(totals.revenueKobo)}</p>
        </Card>
        <Card>
          <p className="text-sm">Commission owed</p>
          <p className="text-2xl font-bold text-brand-success">{formatNaira(totals.commissionOwedKobo)}</p>
          <p className="text-xs">+ {formatNaira(totals.commissionPendingKobo)} pending</p>
        </Card>
      </div>
      <p className="text-sm">
        Commission is <em>pending</em> until your guests are scanned in at the door, then it&apos;s{' '}
        <em>owed</em>. Sales through your link or your promo codes both count.
      </p>

      <section aria-labelledby="links-heading" className="flex flex-col gap-3">
        <h2 id="links-heading" className="text-2xl font-bold text-brand-white">
          Your links
        </h2>
        {data.links.length === 0 ? <Card>No parties on sale right now.</Card> : null}
        <ul className="flex flex-col gap-2">
          {data.links.map((link) => (
            <li key={link.slug}>
              <PromoterLink title={link.title} url={link.url} />
            </li>
          ))}
        </ul>
      </section>

      {data.promoCodes.length > 0 ? (
        <section aria-labelledby="codes-heading" className="flex flex-col gap-3">
          <h2 id="codes-heading" className="text-2xl font-bold text-brand-white">
            Your promo codes
          </h2>
          <ul className="flex flex-wrap gap-2">
            {data.promoCodes.map((code) => (
              <li key={code.id}>
                <Card className="p-3 text-sm">
                  <span className="font-mono font-bold text-brand-white">{code.code}</span> · {code.usedCount}
                  {code.maxUses === null ? '' : ` of ${code.maxUses}`} used
                  {code.expiresAt ? ` · until ${formatLagosDateTime(code.expiresAt)}` : ''}
                  {code.isActive ? null : <Badge className="ml-2">Off</Badge>}
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="by-party-heading" className="flex flex-col gap-3">
        <h2 id="by-party-heading" className="text-2xl font-bold text-brand-white">
          By party
        </h2>
        {data.events.length === 0 ? <Card>No sales yet. Share your link to get started.</Card> : null}
        <ul className="flex flex-col gap-2">
          {data.events.map((row) => (
            <li key={row.event.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <span>
                  <span className="font-semibold text-brand-white">{row.event.title}</span> ·{' '}
                  {formatLagosDate(row.event.startsAt)}
                </span>
                <span>
                  {row.orders} orders · {row.tickets} tickets · {row.checkedInOrders} at the door ·{' '}
                  {formatNaira(row.revenueKobo)} · owed{' '}
                  <span className="font-bold text-brand-success">{formatNaira(row.commissionOwedKobo)}</span>
                  {row.commissionPendingKobo > 0
                    ? ` (+${formatNaira(row.commissionPendingKobo)} pending)`
                    : ''}
                </span>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function PromoterLink({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Copy your link:', url);
    }
  }
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="min-w-0">
        <p className="font-semibold text-brand-white">{title}</p>
        <p className="truncate font-mono text-sm">{url}</p>
      </div>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => void copy()}>
          {copied ? 'Copied ✓' : 'Copy link'}
        </Button>
        <ExternalButtonLink
          size="sm"
          variant="whatsapp"
          href={`https://wa.me/?text=${encodeURIComponent(`${title}: get your ticket here ${url}`)}`}
        >
          WhatsApp
        </ExternalButtonLink>
      </div>
    </Card>
  );
}
