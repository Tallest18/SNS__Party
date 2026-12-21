'use client';

import { useParams } from 'next/navigation';
import { EventReport } from '@/components/admin/analytics/event-report';

export default function EventAnalyticsPage() {
  const { id } = useParams<{ id: string }>();
  return <EventReport eventId={id} />;
}
