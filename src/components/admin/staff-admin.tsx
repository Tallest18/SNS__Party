'use client';

/**
 * Staff accounts (Owner only). Invite someone, change their role, switch an account off, or sign
 * them out of every device. Every change asks for a fresh 2FA code (step-up) and is in the activity
 * log. The Owner account can't be changed here, and the invite link is shown once.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StepUpCancelled, useStepUp } from '@/components/admin/step-up';
import { Button, ExternalButtonLink } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { ROLE_NAMES } from '@/lib/analytics';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { whatsappLink } from '@/lib/phone';
import { formatLagosDateTime } from '@/lib/utils';
import { staffInviteForm, type StaffInviteFormValues } from '@/lib/validators';
import type { Role, StaffInvite, StaffMember } from '@/types/api';

const STAFF_KEY = ['admin', 'staff'] as const;

const ROLE_HINTS: Record<Exclude<Role, 'OWNER'>, string> = {
  ADMIN: 'Runs parties, orders, refunds and messages. Cannot manage staff or fees.',
  DOOR_STAFF: 'Scans tickets, only at the parties they are put on.',
  PROMOTER: 'Sees their own links and sales. Nothing else.',
};

export function StaffAdmin() {
  const query = useQuery({ queryKey: STAFF_KEY, queryFn: api.admin.staff.list });
  const [invite, setInvite] = useState<{ result: StaffInvite; phone?: string } | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl text-brand-white">Staff</h1>
        <p className="text-sm">Everyone who can sign in to the admin. Changes ask for your 2FA code.</p>
      </div>

      {invite ? (
        <InviteLink invite={invite.result} phone={invite.phone} onDone={() => setInvite(null)} />
      ) : null}
      <InviteForm onInvited={(result, phone) => setInvite({ result, phone })} />

      {query.isPending ? <p role="status">Loading…</p> : null}
      {query.isError ? <Alert tone="danger">{errorMessage(query.error)}</Alert> : null}
      {query.data ? (
        <ul className="flex flex-col gap-3">
          {query.data.map((member) => (
            <li key={member.id}>
              <StaffRow member={member} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function InviteForm({ onInvited }: { onInvited: (invite: StaffInvite, phone?: string) => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { run, prompt } = useStepUp();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<StaffInviteFormValues, unknown, ReturnType<typeof staffInviteForm.parse>>({
    resolver: zodResolver(staffInviteForm),
    defaultValues: { name: '', email: '', role: 'DOOR_STAFF', phone: '' },
  });
  const { errors, isSubmitting } = form.formState;
  const role = useWatch({ control: form.control, name: 'role' });

  return (
    <Card>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit(async (values) => {
          setError(null);
          try {
            const result = await run(() => api.admin.staff.invite(values));
            toast(`${values.name} is invited`, 'success');
            onInvited(result, values.phone);
            form.reset();
            await queryClient.invalidateQueries({ queryKey: STAFF_KEY });
          } catch (failure) {
            if (!(failure instanceof StepUpCancelled)) setError(errorMessage(failure));
          }
        })}
      >
        <h2 className="text-lg font-semibold text-brand-white">Invite someone</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" error={errors.name?.message}>
            <Input autoComplete="off" {...form.register('name')} />
          </Field>
          <Field label="Email" error={errors.email?.message}>
            <Input type="email" autoComplete="off" inputMode="email" {...form.register('email')} />
          </Field>
          <Field label="Role" hint={ROLE_HINTS[role]} error={errors.role?.message}>
            <Select {...form.register('role')}>
              <option value="DOOR_STAFF">Door staff</option>
              <option value="PROMOTER">Promoter</option>
              <option value="ADMIN">Admin</option>
            </Select>
          </Field>
          <Field
            label="WhatsApp number (optional)"
            hint="To send them the invite"
            error={errors.phone?.message}
          >
            <Input type="tel" inputMode="tel" autoComplete="off" {...form.register('phone')} />
          </Field>
        </div>
        {prompt}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <Button type="submit" className="self-start" disabled={isSubmitting}>
          {isSubmitting ? 'Inviting…' : 'Send invite'}
        </Button>
      </form>
    </Card>
  );
}

function InviteLink({ invite, phone, onDone }: { invite: StaffInvite; phone?: string; onDone: () => void }) {
  const toast = useToast();
  const message = `Hi ${invite.staff.name}, you're invited to the SNS team. Set your password here (the link works once, until ${formatLagosDateTime(invite.inviteExpiresAt)}): ${invite.inviteUrl}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(invite.inviteUrl);
      toast('Link copied', 'success');
    } catch {
      toast('Copy didn’t work. Press and hold the link to copy it.', 'danger');
    }
  }

  return (
    <Card className="flex flex-col gap-3 border-brand-success/60">
      <h2 className="text-lg font-semibold text-brand-white">Send {invite.staff.name} their invite</h2>
      <p className="text-sm">
        This link is shown only now. It works once and runs out {formatLagosDateTime(invite.inviteExpiresAt)}.
      </p>
      <p className="break-all rounded-lg bg-brand-surface-raised px-3 py-2 font-mono text-xs text-brand-white">
        {invite.inviteUrl}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => void copy()}>
          Copy link
        </Button>
        <ExternalButtonLink
          size="sm"
          variant="whatsapp"
          href={phone ? whatsappLink(phone, message) : `https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Send on WhatsApp
        </ExternalButtonLink>
        <Button size="sm" variant="ghost" onClick={onDone}>
          Done
        </Button>
      </div>
    </Card>
  );
}

function StaffRow({ member }: { member: StaffMember }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { run, prompt } = useStepUp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editable = member.role !== 'OWNER';

  async function act(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError(null);
    try {
      await run(action);
      toast(done, 'success');
      await queryClient.invalidateQueries({ queryKey: STAFF_KEY });
    } catch (failure) {
      if (!(failure instanceof StepUpCancelled)) setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-brand-white">{member.name}</p>
          <p className="break-all text-sm">{member.email}</p>
          {member.phone ? <p className="text-sm tabular-nums">{member.phone}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={member.role === 'OWNER' ? 'pink' : 'neutral'}>{ROLE_NAMES[member.role]}</Badge>
          <Badge
            tone={member.status === 'ACTIVE' ? 'success' : member.status === 'INVITED' ? 'warning' : 'danger'}
          >
            {member.status === 'ACTIVE' ? 'Active' : member.status === 'INVITED' ? 'Invited' : 'Switched off'}
          </Badge>
          {member.status === 'ACTIVE' && !member.twoFactorEnabled ? (
            <Badge tone="warning">No 2FA yet</Badge>
          ) : null}
        </div>
      </div>
      <p className="text-xs">
        {member.lastLoginAt
          ? `Last signed in ${formatLagosDateTime(member.lastLoginAt)}`
          : 'Has not signed in yet'}
        {member.lockedUntil && new Date(member.lockedUntil) > new Date()
          ? ` · locked after wrong passwords until ${formatLagosDateTime(member.lockedUntil)}`
          : ''}
      </p>

      {editable ? (
        <>
          {prompt}
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-sm">
              <span>Role</span>
              <Select
                value={member.role}
                disabled={busy}
                onChange={(e) => {
                  const role = e.target.value as Exclude<Role, 'OWNER'>;
                  void act(
                    () => api.admin.staff.update(member.id, { role }),
                    `${member.name} is now ${ROLE_NAMES[role]}`,
                  );
                }}
              >
                <option value="ADMIN">Admin</option>
                <option value="DOOR_STAFF">Door staff</option>
                <option value="PROMOTER">Promoter</option>
              </Select>
            </label>
            {member.status === 'DISABLED' ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void act(
                    () => api.admin.staff.update(member.id, { status: 'ACTIVE' }),
                    `${member.name} can sign in again`,
                  )
                }
              >
                Switch back on
              </Button>
            ) : member.status === 'ACTIVE' ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => api.admin.staff.revokeSessions(member.id),
                      `${member.name} was signed out everywhere`,
                    )
                  }
                >
                  Sign out everywhere
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm(`Switch off ${member.name}'s account? They are signed out at once.`))
                      return;
                    void act(
                      () => api.admin.staff.update(member.id, { status: 'DISABLED' }),
                      `${member.name} is switched off`,
                    );
                  }}
                >
                  Switch off
                </Button>
              </>
            ) : null}
          </div>
        </>
      ) : (
        <p className="text-xs">The Owner account can’t be changed or switched off here.</p>
      )}
    </Card>
  );
}
