import { LoginFlow } from '@/components/admin/login-flow';
import { safeAdminRedirect } from '@/lib/redirect';

export default async function AdminLoginPage(props: PageProps<'/admin/login'>) {
  const { next } = await props.searchParams;
  return <LoginFlow next={safeAdminRedirect(next)} />;
}
