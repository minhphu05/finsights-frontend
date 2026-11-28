'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Plus, RotateCw, X } from 'lucide-react';
import { createAdminAccountAction, listAdminAccountsAction, type AdminRecord } from '@/lib/admin-actions';
import { useAdminSession } from '@/components/admin-auth';
import { Skeleton } from '@/components/skeleton';
import { Badge, button, buttonSolid, control } from '@/components/admin/ui';

function localDate(value: string) {
  if (!value) return 'chưa đăng nhập';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

const label = 'mb-2 block text-xs text-foreground/70';
const note = 'm-0 text-xs leading-5 text-foreground/65';

export default function AdminManagementDialog({ onClose }: { onClose: () => void }) {
  const { admin } = useAdminSession();
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setListError('');
    try {
      const result = await listAdminAccountsAction();
      if (!result.ok) throw new Error(result.message);
      setAdmins(result.data);
    } catch (reason) {
      setListError(reason instanceof Error ? reason.message : 'Không tải được danh sách admin.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');
    const normalized = username.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(normalized)) {
      setError('Tên đăng nhập dài 3–64 ký tự; dùng chữ thường, số, dấu chấm, gạch dưới hoặc gạch ngang.');
      return;
    }
    if (password.length < 16 || new TextEncoder().encode(password).length > 72) {
      setError('Mật khẩu phải dài từ 16 đến 72 byte.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await createAdminAccountAction(normalized, password);
      if (!result.ok) throw new Error(result.message);
      setUsername('');
      setPassword('');
      setSuccess(`Đã tạo tài khoản ${normalized}. Hãy chuyển mật khẩu ban đầu cho người dùng qua kênh riêng.`);
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không tạo được tài khoản admin.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-foreground/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="admin-management-title" className="flex max-h-[90dvh] w-full max-w-[720px] flex-col rounded-xs border border-foreground/20 bg-background text-foreground shadow-[0_28px_64px_-20px_rgb(46_28_19/0.45)]">
        <header className="flex items-start justify-between gap-4 border-b border-foreground/15 px-6 pt-6 pb-5">
          <div className="min-w-0">
            <h2 id="admin-management-title" className="m-0 font-editorial text-[22px] leading-tight font-normal tracking-[-0.02em]">Quản lý quản trị viên</h2>
            <p className="mt-1.5 mb-0 text-xs text-foreground/65">Đang đăng nhập: <strong className="font-medium text-foreground">{admin.username}</strong></p>
          </div>
          <button type="button" aria-label="Đóng" onClick={onClose} className="-mt-1 -mr-2 grid size-9 shrink-0 place-items-center rounded-xs text-foreground/65 transition-colors hover:bg-foreground/10 hover:text-foreground"><X size={18} strokeWidth={1.5} /></button>
        </header>

        <div className="min-h-0 overflow-y-auto px-6 pb-6 supports-[-moz-appearance:none]:[scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-foreground/25 [&::-webkit-scrollbar-thumb:hover]:bg-foreground/40 [&::-webkit-scrollbar-track]:bg-transparent" data-lenis-prevent>
          <section aria-labelledby="admin-list-title" className="pt-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="admin-list-title" className="m-0 text-[15px] font-medium">Tài khoản admin{!loading && !listError && <span className="ml-2 text-xs font-normal text-foreground/60 tabular-nums">{admins.length}</span>}</h3>
                <p className={`${note} mt-1`}>Thông tin mật khẩu không được hiển thị trong danh sách.</p>
              </div>
              <button type="button" className={`${button} h-8 px-3`} onClick={() => { void refresh(); }} disabled={loading}><RotateCw size={13} strokeWidth={1.5} className={loading ? 'animate-spin motion-reduce:animate-none' : ''} />Tải lại</button>
            </div>

            <ul className="mt-4 mb-0 list-none border-y border-foreground/15 p-0" aria-busy={loading}>
              {loading && Array.from({ length: 2 }, (_, row) => (
                <li key={row} aria-hidden="true" className="flex items-center justify-between gap-4 border-b border-foreground/10 py-3.5 last:border-b-0">
                  <div className="flex-1"><Skeleton className="h-3.5 w-32" /><Skeleton className="mt-2 h-3 w-64 max-w-full" /></div>
                  <Skeleton className="h-5 w-24" />
                </li>
              ))}
              {loading && <li className="sr-only" role="status">Đang tải danh sách admin…</li>}
              {!loading && listError && <li role="alert" className="py-4 text-xs text-red-800 dark:text-red-300">{listError}</li>}
              {!loading && !listError && admins.length === 0 && <li className="py-4 text-xs text-foreground/65">Chưa có tài khoản admin.</li>}
              {!loading && !listError && admins.map((item) => (
                <li key={item.admin_id} className="flex items-center justify-between gap-4 border-b border-foreground/10 py-3.5 last:border-b-0">
                  <div className="min-w-0">
                    <p className="m-0 flex flex-wrap items-center gap-2 text-[13px] font-medium"><span className="truncate">{item.username}</span>{item.username === admin.username && <Badge tone="warn">Bạn</Badge>}</p>
                    <p className="mt-1 mb-0 text-xs text-foreground/65 tabular-nums">Tạo bởi {item.created_by || 'Bootstrap'} · Đăng nhập gần nhất {localDate(item.last_login_at)}</p>
                  </div>
                  <Badge tone={item.is_active ? 'good' : 'bad'}>{item.is_active ? 'Đang hoạt động' : 'Đã khóa'}</Badge>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="admin-create-title" className="mt-8">
            <h3 id="admin-create-title" className="m-0 text-[15px] font-medium">Tạo admin mới</h3>
            <p className={`${note} mt-1 max-w-[62ch]`}>Mật khẩu được băm trong backend. Chỉ chia sẻ mật khẩu ban đầu với người nhận qua kênh riêng.</p>
            <form onSubmit={(event) => { void submit(event); }} className="mt-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block"><span className={label}>Tên đăng nhập</span><input required minLength={3} maxLength={64} autoComplete="off" spellCheck={false} value={username} onChange={(event) => setUsername(event.target.value)} className={`${control} h-10 w-full text-[13px]`} placeholder="admin.second" /></label>
                <label className="block"><span className={label}>Mật khẩu ban đầu</span><input required type="password" minLength={16} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className={`${control} h-10 w-full text-[13px]`} placeholder="Ít nhất 16 ký tự" /><small className="mt-1.5 block text-[11px] text-foreground/60">Khuyến nghị tạo ngẫu nhiên, tối đa 72 byte.</small></label>
              </div>
              {error && <p role="alert" className="mt-4 mb-0 rounded-xs border border-red-800/30 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-300/30 dark:text-red-300">{error}</p>}
              {success && <p role="status" className="mt-4 mb-0 rounded-xs border border-emerald-800/30 px-3 py-2 text-xs leading-5 text-emerald-800 dark:border-emerald-300/30 dark:text-emerald-300">{success}</p>}
              <div className="mt-5 flex justify-end">
                <button type="submit" disabled={submitting} className={`${buttonSolid} h-10 px-4`}><Plus size={14} strokeWidth={1.75} />{submitting ? 'Đang tạo…' : 'Tạo tài khoản admin'}</button>
              </div>
            </form>
          </section>
        </div>
      </section>
    </div>
  );
}
