import type { Metadata } from 'next';
import { FeedbackAdmin } from '@/components/admin/feedback-admin';

export const metadata: Metadata = { title: 'Feedback' };

export default function FeedbackPage() {
  return <FeedbackAdmin />;
}
