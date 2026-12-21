'use client';

import { useRouter } from 'next/navigation';
import { EventForm } from '@/components/admin/event-form';

export default function NewEventPage() {
  const router = useRouter();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-4xl text-brand-white">New event</h1>
      <p>It starts as a draft: add ticket types and a flyer, then publish it.</p>
      <EventForm onSaved={(event) => router.push(`/admin/events/${event.id}`)} />
    </div>
  );
}
