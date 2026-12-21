import type { Metadata } from 'next';
import { Editions } from '@/components/admin/analytics/editions';

export const metadata: Metadata = { title: 'Compare editions' };

export default async function EditionsPage(props: { searchParams: Promise<{ series?: string | string[] }> }) {
  const { series } = await props.searchParams;
  const seriesId = typeof series === 'string' && /^[0-9a-f-]{36}$/i.test(series) ? series : '';
  return <Editions initialSeriesId={seriesId} />;
}
