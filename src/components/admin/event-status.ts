import type { EventStatus } from '@/types/api';

export const STATUS_LABEL: Record<EventStatus, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  SOLD_OUT: 'Sold out',
  PAST: 'Past',
  CANCELLED: 'Cancelled',
};

export const STATUS_TONE: Record<EventStatus, 'pink' | 'blue' | 'neutral' | 'danger'> = {
  DRAFT: 'neutral',
  PUBLISHED: 'pink',
  SOLD_OUT: 'blue',
  PAST: 'neutral',
  CANCELLED: 'danger',
};

/** Same rules as the API (backend events.service.ts TRANSITIONS); the API has the final say. */
export const STATUS_ACTIONS: Record<EventStatus, { to: EventStatus; label: string; confirm?: string }[]> = {
  DRAFT: [
    { to: 'PUBLISHED', label: 'Publish', confirm: 'Publish this event? It will be visible on the website.' },
    { to: 'CANCELLED', label: 'Cancel event', confirm: 'Cancel this event? This cannot be undone.' },
  ],
  PUBLISHED: [
    { to: 'SOLD_OUT', label: 'Mark sold out' },
    { to: 'DRAFT', label: 'Unpublish', confirm: 'Hide this event from the website?' },
    { to: 'PAST', label: 'Mark as past' },
    { to: 'CANCELLED', label: 'Cancel event', confirm: 'Cancel this event? This cannot be undone.' },
  ],
  SOLD_OUT: [
    { to: 'PUBLISHED', label: 'Reopen sales' },
    { to: 'PAST', label: 'Mark as past' },
    { to: 'CANCELLED', label: 'Cancel event', confirm: 'Cancel this event? This cannot be undone.' },
  ],
  PAST: [{ to: 'PUBLISHED', label: 'Republish' }],
  CANCELLED: [],
};
