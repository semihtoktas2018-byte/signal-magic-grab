import { useIsAdmin } from "@/hooks/use-is-admin";

type AdminNavLinksProps = {
  className?: string;
};

/** Navigation-only visibility; protected routes and server actions still verify admin access. */
export function AdminNavLinks({ className }: AdminNavLinksProps) {
  const isAdmin = useIsAdmin();
  if (!isAdmin) return null;

  return (
    <>
      <a className={className} href="/branding">Marka ayarları</a>
      <a className={className} href="/admin/users">Kullanıcı yönetimi</a>
    </>
  );
}
