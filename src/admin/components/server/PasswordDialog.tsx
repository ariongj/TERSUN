import { useState } from 'react';
import { toast } from 'sonner';
import { Lock } from 'lucide-react';
import { Modal } from '@/components/ui/Overlay';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { useDict } from '@/i18n';
import { api, ApiError } from '@/lib/sync/api';
import { SRV } from './text';

/** Change your own password (server mode). */
export function PasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useDict(SRV, 'admin');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [err, setErr] = useState<{ current?: string; next?: string; repeat?: string }>({});
  const [busy, setBusy] = useState(false);

  const close = () => {
    setCurrent('');
    setNext('');
    setRepeat('');
    setErr({});
    onClose();
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const v: typeof err = {};
    if (next.length < 8) v.next = t('pwShort');
    else if (next !== repeat) v.repeat = t('pwMismatch');
    setErr(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      await api('/api/password', { body: { current, next } });
      toast.success(t('pwDone'));
      close();
    } catch (error) {
      const code = error instanceof ApiError ? error.code : '';
      if (code === 'wrongPassword') setErr({ current: t('pwWrong') });
      else toast.error(error instanceof ApiError && error.status === 0 ? t('offline') : t('serverError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={close} title={t('pwTitle')} size="sm">
      <form onSubmit={save} className="space-y-4 p-6">
        <Input label={t('pwCurrent')} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} error={err.current} leading={<Lock className="h-4 w-4" />} />
        <Input label={t('pwNew')} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} error={err.next} hint={t('pwHint')} />
        <Input label={t('pwRepeat')} type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} error={err.repeat} />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" shape="rounded" onClick={close}>
            {t('cancel')}
          </Button>
          <Button type="submit" shape="rounded" loading={busy}>
            {t('pwSave')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
