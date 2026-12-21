import type { Metadata } from 'next';
import { ContactDetail } from '@/components/admin/audience/contact-detail';

export const metadata: Metadata = { title: 'Contact' };

export default async function ContactPage(props: PageProps<'/admin/audience/[id]'>) {
  const { id } = await props.params;
  return <ContactDetail id={id} />;
}
