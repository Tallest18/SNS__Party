import { AcceptInvite } from '@/components/admin/accept-invite';

export default async function AcceptInvitePage(props: PageProps<'/admin/invite/[token]'>) {
  const { token } = await props.params;
  return <AcceptInvite token={token} />;
}
