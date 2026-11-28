'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { logoutAdminAction, verifyAdminSessionAction, type AdminProfile } from '@/lib/admin-actions';

type AdminSession = { admin: AdminProfile; signOut: () => Promise<void> };
const AdminSessionContext = createContext<AdminSession | null>(null);

export function useAdminSession() {
  const session = useContext(AdminSessionContext);
  if (!session) throw new Error('useAdminSession must be rendered inside AdminAuthGate');
  return session;
}

// Local UI preview only: `next dev` skips the login gate; production builds still enforce it.
const DEV_ADMIN: AdminProfile | null = process.env.NODE_ENV === 'development' ? { admin_id: 'local-dev', username: 'local-dev' } : null;
// Leave a little before the token does, so no request is sent with a dead token.
const EXPIRY_MARGIN_MS = 5_000;
// Also catches a session ended elsewhere, such as a revoked account.
const RECHECK_MS = 2 * 60_000;

export default function AdminAuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminProfile | null>(DEV_ADMIN);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);

  // A session that ends while the console is open goes back to the login page, which says why.
  const expire = useCallback(async () => {
    setAdmin(null);
    await logoutAdminAction().catch(() => undefined);
    router.replace('/admin/login/?expired=1');
  }, [router]);

  useEffect(() => {
    if (DEV_ADMIN) return;
    let mounted = true;
    verifyAdminSessionAction().then((result) => {
      if (!mounted) return;
      if (!result.ok) return router.replace('/admin/login/');
      setAdmin(result.data);
      setExpiresAt(result.data.expires_at_ms);
    }).catch(() => { if (mounted) router.replace('/admin/login/'); });
    return () => { mounted = false; };
  }, [router]);

  useEffect(() => {
    if (DEV_ADMIN || !admin) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (expiresAt !== null) timers.push(setTimeout(() => void expire(), Math.max(0, expiresAt - Date.now() - EXPIRY_MARGIN_MS)));

    // Timers stop while a laptop sleeps, so check again when the tab comes back, and now and then.
    async function recheck() {
      if (document.visibilityState !== 'visible') return;
      if (expiresAt !== null && Date.now() >= expiresAt - EXPIRY_MARGIN_MS) return void expire();
      const result = await verifyAdminSessionAction().catch(() => null);
      // Only an ended session signs out; an unreachable API is left alone.
      if (result && !result.ok && result.expired) void expire();
    }
    const onVisible = () => void recheck();
    document.addEventListener('visibilitychange', onVisible);
    const interval = setInterval(onVisible, RECHECK_MS);
    return () => {
      timers.forEach(clearTimeout);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [admin, expiresAt, expire]);

  const value = useMemo<AdminSession | null>(() => {
    if (!admin) return null;
    return {
      admin,
      async signOut() {
        await logoutAdminAction();
        setAdmin(null);
        router.replace('/admin/login/');
      },
    };
  }, [admin, router]);

  // The check takes a moment: show the console's empty background instead of a loading card.
  if (!value) return <div data-home data-admin aria-busy="true" className="h-dvh bg-background"><span role="status" className="sr-only">Đang kiểm tra phiên quản trị…</span></div>;
  return <AdminSessionContext.Provider value={value}>{children}</AdminSessionContext.Provider>;
}
