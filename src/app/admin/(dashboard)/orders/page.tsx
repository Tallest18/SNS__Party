'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from '@/lib/orders';
import { formatLagosDateTime, formatNaira } from '@/lib/utils';
import type { AdminOrderQuery, OrderStatus } from '@/types/api';

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <OrdersList />
    </Suspense>
  );
}

function OrdersList() {
  const params = useSearchParams();
  const eventId = params.get('eventId') ?? undefined;
  // ?q= opens the list already searched (e.g. a flagged referral's order reference).
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [q, setQ] = useState<string | undefined>();
  const [status, setStatus] = useState<OrderStatus | ''>('');
  const [comp, setComp] = useState<'' | 'true' | 'false'>('');

  // Search as you type, but not on every key press.
  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim().length >= 2 ? search.trim() : undefined), 350);
    return () => clearTimeout(timer);
  }, [search]);

  const query: AdminOrderQuery = {
    ...(eventId ? { eventId } : {}),
    ...(status ? { status } : {}),
    ...(comp ? { comp } : {}),
    ...(q ? { q } : {}),
  };
  const orders = useInfiniteQuery({
    queryKey: ['admin', 'orders', query],
    queryFn: ({ pageParam }) =>
      api.admin.orders.list({ ...query, ...(pageParam ? { cursor: pageParam } : {}) }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const rows = orders.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl text-brand-white">Orders</h1>
        <p className="text-sm">
          Phone numbers are partly hidden. There is no “mark as paid” button: payments are confirmed by
          Paystack.
        </p>
        {eventId ? (
          <p className="mt-1 text-sm">
            Showing one event ·{' '}
            <Link href="/admin/orders" className="text-brand-blue hover:underline">
              show all
            </Link>
          </p>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <Field label="Search" hint="Order reference, phone number, name or ticket code">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="SNS-… / 0803… / Ada"
          />
        </Field>
        <Field label="Status">
          <Select value={status} onChange={(e) => setStatus(e.target.value as OrderStatus | '')}>
            <option value="">All</option>
            {(Object.keys(ORDER_STATUS_LABEL) as OrderStatus[]).map((s) => (
              <option key={s} value={s}>
                {ORDER_STATUS_LABEL[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Type">
          <Select value={comp} onChange={(e) => setComp(e.target.value as '' | 'true' | 'false')}>
            <option value="">All orders</option>
            <option value="false">Paid by guests</option>
            <option value="true">Free (comp)</option>
          </Select>
        </Field>
      </div>

      {orders.isPending ? (
        <p role="status">Loading orders…</p>
      ) : orders.isError ? (
        <Alert tone="danger">{errorMessage(orders.error)}</Alert>
      ) : rows.length === 0 ? (
        <Card>No orders match.</Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((order) => (
            <li key={order.id}>
              <Link href={`/admin/orders/${order.id}`} className="block rounded-2xl focus-visible:outline-2">
                <Card className="flex flex-wrap items-center justify-between gap-3 p-4 hover:border-brand-pink">
                  <div className="min-w-0">
                    <p className="font-semibold text-brand-white">
                      {order.buyerName}{' '}
                      <span className="font-normal text-brand-grey">{order.buyerPhone}</span>
                    </p>
                    <p className="text-sm">
                      <span className="font-mono">{order.reference}</span> · {order.event.title} ·{' '}
                      {formatLagosDateTime(order.createdAt)}
                    </p>
                    {order.flaggedReason ? (
                      <p className="text-sm text-brand-danger">{order.flaggedReason}</p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-3">
                    {order.isComp ? <Badge>Comp</Badge> : null}
                    <Badge tone={ORDER_STATUS_TONE[order.status]}>{ORDER_STATUS_LABEL[order.status]}</Badge>
                    <span className="text-right font-bold text-brand-white tabular-nums">
                      {formatNaira(order.totalKobo)}
                      <span className="block text-xs font-normal text-brand-grey">
                        {order.ticketCount} ticket{order.ticketCount === 1 ? '' : 's'}
                      </span>
                    </span>
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {orders.hasNextPage ? (
        <Button
          variant="outline"
          className="self-center"
          onClick={() => void orders.fetchNextPage()}
          disabled={orders.isFetchingNextPage}
        >
          {orders.isFetchingNextPage ? 'Loading…' : 'Load more'}
        </Button>
      ) : null}
    </div>
  );
}
