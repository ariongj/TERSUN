import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Copy, KeyRound, Lock, RefreshCw, UserX } from 'lucide-react';
import { Modal } from '@/components/ui/Overlay';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { confirmDialog } from '@/admin/components/kit';
import { useDict } from '@/i18n';
import { api, ApiError } from '@/lib/sync/api';
import { href } from '@/lib/paths';
import type { Staff } from '@/lib/types';
import { flushSync } from '@/store/remote';
import { SRV } from './text';

/** Who has a password on the server (Settings → Staff, server mode). */
export function useLogins(enabled: boolean) {
  const [logins, setLogins] = useState<Set<string> | null>(null);
  const reload = useCallback(async () => {
    if (!enabled) return;
    try {
      const res = await api<{ logins: { staffId: string }[] }>('/api/team/logins');
      setLogins(new Set(res.logins.map((x) => x.staffId)));
    } catch {
      /* offline: unknown */
    }
  }, [enabled]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { logins, reload };
}

function generate() {
  // readable: no 0/O, 1/l/I
  const abc = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const s = [...bytes].map((b) => abc[b % abc.length]).join('');
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}

/** Give someone a password (or a new one). */
export function AccessModal({ member, open, onClose, onSaved }: { member: Staff | null; open: boolean; onClose: () => void; onSaved: () => void }) {
  const t = useDict(SRV, 'admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setPassword(generate());
      setError('');
    }
  }, [open]);

  if (!member) return null;
  const url = `${window.location.origin}${href('/admin')}`;

  const save = async () => {
    if (password.length < 8) return setError(t('pwShort'));
    if (!member.email?.includes('@')) return setError(t('needEmail'));
    setBusy(true);
    setError('');
    try {
      // the person must be on the server before they get a password
      if (!(await flushSync())) throw new ApiError(0, 'notSaved');
      await api('/api/team/password', { body: { staffId: member.id, password } });
      toast.success(t('accessSaved', { name: member.name }));
      onSaved();
      onClose();
    } catch (err) {
      const code = err instanceof ApiError ? err.code : '';
      setError(
        code === 'emailTaken' ? t('emailTaken') : code === 'noEmail' ? t('needEmail') : code === 'notSaved' || code === 'unknownStaff' ? t('notSaved') : code === 'offline' ? t('offline') : t('serverError'),
      );
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${url}\n${member.email}\n${password}`);
      toast.success(t('copied'));
    } catch {
      /* not allowed: the text stays visible */
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('accessTitle', { name: member.name })} size="sm">
      <div className="space-y-4 p-6">
        <p className="text-[13.5px] leading-relaxed text-ink-soft">{t('accessText', { name: member.name.split(' ')[0], url })}</p>
        {!member.active && <p className="rounded-xl bg-amber-50 p-3 text-[13px] text-amber-900">{t('inactive')}</p>}
        <div className="rounded-xl border border-line bg-canvas/60 p-3 text-[13px]">
          <div className="text-muted">E-mail</div>
          <div className="font-semibold text-ink">{member.email || '—'}</div>
        </div>
        <Input
          label={t('pwNew')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={error}
          leading={<Lock className="h-4 w-4" />}
          autoComplete="off"
          spellCheck={false}
          className="font-mono"
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" shape="rounded" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => setPassword(generate())}>
            {t('generate')}
          </Button>
          <Button type="button" variant="outline" size="sm" shape="rounded" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => void copy()}>
            {t('copy')}
          </Button>
        </div>
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button type="button" variant="outline" shape="rounded" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="button" shape="rounded" loading={busy} icon={<KeyRound className="h-4 w-4" />} onClick={() => void save()}>
            {t('setPassword')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** Remove someone's access (signs them out everywhere). */
export async function revokeAccess(member: Staff, t: (k: 'revokeConfirm' | 'accessRevoked' | 'revoke' | 'offline' | 'serverError', v?: Record<string, string>) => string) {
  const ok = await confirmDialog({ text: t('revokeConfirm', { name: member.name }), confirmLabel: t('revoke'), danger: true });
  if (!ok) return false;
  try {
    await api('/api/team/revoke', { body: { staffId: member.id } });
    toast.success(t('accessRevoked'));
    return true;
  } catch (err) {
    toast.error(err instanceof ApiError && err.status === 0 ? t('offline') : t('serverError'));
    return false;
  }
}

export const RevokeIcon = UserX;
