'use client';

/**
 * Door team for one party. Door staff can only scan the parties they're on; removing someone takes
 * effect on their next scan. Every change is in the audit log.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { formatLagosTime } from '@/lib/utils';

export function DoorTeam({ eventId, editable }: { eventId: string; editable: boolean }) {
  const queryClient = useQueryClient();
  const key = ['admin', 'event', eventId, 'staff'];
  const staff = useQuery({ queryKey: key, queryFn: () => api.admin.events.staff.list(eventId) });
  const [choice, setChoice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      queryClient.setQueryData(key, await action());
      setChoice('');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  const available = staff.data?.available ?? [];
  const selected = choice || available[0]?.userId || '';

  return (
    <section aria-labelledby="door-team-heading" className="flex flex-col gap-4">
      <h2 id="door-team-heading" className="text-2xl font-bold text-brand-white">
        Door team
      </h2>
      <Card className="flex flex-col gap-4">
        <p className="text-sm">
          Only door staff on this list can scan tickets for this party (you and admins can scan any party).
          They open <span className="font-mono text-brand-white">/scan</span> on their phone and sign in.
        </p>
        {staff.isPending ? <p role="status">Loading…</p> : null}
        {staff.isError ? <Alert tone="danger">{errorMessage(staff.error)}</Alert> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {staff.data ? (
          staff.data.assigned.length === 0 ? (
            <p>No door staff assigned yet.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-brand-border">
              {staff.data.assigned.map((member) => (
                <li key={member.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="flex flex-col">
                    <span className="font-semibold text-brand-white">
                      {member.name} {member.active ? null : <Badge tone="danger">Disabled</Badge>}
                    </span>
                    <span className="text-xs">
                      {member.email} · {member.scans} scan{member.scans === 1 ? '' : 's'}
                      {member.lastScanAt ? ` · last ${formatLagosTime(member.lastScanAt)}` : ''}
                    </span>
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={busy}
                    onClick={() => change(() => api.admin.events.staff.unassign(eventId, member.userId))}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )
        ) : null}
        {editable && staff.data ? (
          available.length > 0 ? (
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex min-w-56 flex-1 flex-col gap-1.5 text-sm">
                <span className="font-semibold text-brand-white">Add door staff</span>
                <Select value={selected} onChange={(e) => setChoice(e.target.value)}>
                  {available.map((person) => (
                    <option key={person.userId} value={person.userId}>
                      {person.name} ({person.email})
                    </option>
                  ))}
                </Select>
              </label>
              <Button
                disabled={busy || !selected}
                onClick={() => change(() => api.admin.events.staff.assign(eventId, selected))}
              >
                Add to door team
              </Button>
            </div>
          ) : (
            <p className="text-xs">
              Every door staff account is already on this party. New door staff are invited from Settings.
            </p>
          )
        ) : null}
      </Card>
    </section>
  );
}
