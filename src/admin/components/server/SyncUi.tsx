import { Cloud, CloudOff, Loader2, RefreshCw } from 'lucide-react';
import { LogoMark } from '@/components/brand/Logo';
import { Button } from '@/components/ui/Button';
import { useDict } from '@/i18n';
import { useSync, syncNow } from '@/store/remote';
import { cn } from '@/lib/utils';
import { SRV } from './text';

/** First time on a device: the company data downloads before the CMS shows anything. */
export function SyncLoading() {
  const t = useDict(SRV, 'admin');
  const net = useSync((s) => s.net);
  const failed = net === 'offline' || net === 'error';
  return (
    <div className="grid min-h-screen place-items-center bg-canvas px-6 text-center">
      <div className="max-w-sm">
        <LogoMark className="mx-auto h-10 w-10 text-ink" />
        {failed ? (
          <>
            <p className="mt-6 text-[15px] font-semibold text-ink">{t('loadFailed')}</p>
            <Button className="mt-5" shape="rounded" icon={<RefreshCw className="h-4 w-4" />} onClick={syncNow}>
              {t('retry')}
            </Button>
          </>
        ) : (
          <>
            <Loader2 className="mx-auto mt-6 h-6 w-6 animate-spin text-muted" />
            <p className="mt-4 text-[15px] font-semibold text-ink">{t('loading')}</p>
            <p className="mt-1 text-[13px] text-muted">{t('loadingHint')}</p>
          </>
        )}
      </div>
    </div>
  );
}

/** Top bar: saved / saving / offline with waiting changes. */
export function SyncBadge() {
  const t = useDict(SRV, 'admin');
  const { net, pending, at } = useSync();
  const off = net === 'offline' || net === 'error';
  const label =
    net === 'syncing'
      ? t('syncing')
      : net === 'offline'
        ? pending
          ? t('offlineN', { n: String(pending) })
          : t('offline0')
        : net === 'error'
          ? t('errorN', { n: String(pending) })
          : t('synced');
  const title = at && !off ? `${label} · ${t('syncedAt', { time: new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })}` : label;
  return (
    <button
      type="button"
      onClick={syncNow}
      title={title}
      aria-label={title}
      className={cn(
        'mr-0.5 flex h-8 items-center gap-1.5 rounded-full px-2 text-[11.5px] font-semibold transition-colors',
        off ? 'bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/30 hover:bg-amber-400/25' : 'text-white/60 hover:bg-white/10 hover:text-white/85',
      )}
    >
      {net === 'syncing' ? <Loader2 className="h-4 w-4 animate-spin" /> : off ? <CloudOff className="h-4 w-4" /> : <Cloud className="h-4 w-4" />}
      {off && pending > 0 && <span className="tabular-nums">{pending}</span>}
      <span className={cn('hidden', off && 'xl:inline')}>{label}</span>
    </button>
  );
}
