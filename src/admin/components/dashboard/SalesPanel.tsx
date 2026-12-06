import { useMemo } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Box, FilePlus2 } from 'lucide-react';
import { defineDict, useDict, useLang } from '@/i18n';
import { useDb } from '@/store/db';
import { useUi } from '@/store/ui';
import { useCan, useCurrentStaff, useSettings } from '@/store/hooks';
import { moneyCompact } from '@/lib/format';
import { cn } from '@/lib/utils';
import { quoteState, quoteTotals, seesAllQuotes, type QuoteState } from '@/admin/components/contacts/model';
import { useNow } from './useNow';

const D = defineDict({
  de: {
    mine: 'Meine Angebote',
    team: 'Angebote des Teams',
    new3d: 'Neues Angebot in 3D',
    new3dSub: 'Beim Kunden konfigurieren, Preis zeigen und das Angebot direkt senden',
    blank: 'Freies Angebot',
    s_draft: 'In Arbeit',
    s_pending: 'Zur Freigabe',
    s_approved: 'Freigegeben',
    s_sent: 'Beim Kunden',
    s_won: 'Gewonnen (30 T.)',
    all: 'Alle Angebote',
  },
  sq: {
    mine: 'Ofertat e mia',
    team: 'Ofertat e ekipit',
    new3d: 'Ofertë e re në 3D',
    new3dSub: 'Konfiguroni te klienti, tregoni çmimin dhe dërgojeni ofertën në vend',
    blank: 'Ofertë e lirë',
    s_draft: 'Në punë',
    s_pending: 'Për miratim',
    s_approved: 'Të miratuara',
    s_sent: 'Te klienti',
    s_won: 'Fituar (30 ditë)',
    all: 'Të gjitha ofertat',
  },
  en: {
    mine: 'My quotes',
    team: 'Team quotes',
    new3d: 'New quote in 3D',
    new3dSub: 'Configure at the client’s, show the price and send the quote on the spot',
    blank: 'Blank quote',
    s_draft: 'In progress',
    s_pending: 'For approval',
    s_approved: 'Approved',
    s_sent: 'With the client',
    s_won: 'Won (30 days)',
    all: 'All quotes',
  },
});

const DAY = 86400000;

/** The sales corner of the dashboard: start an offer in 3D (big enough for a finger on a tablet) and where offers stand. */
export function SalesPanel({ className }: { className?: string }) {
  const t = useDict(D, 'admin');
  const lang = useLang('admin');
  const can = useCan();
  const role = useUi((s) => s.adminRole);
  const me = useCurrentStaff();
  const now = useNow();
  const settings = useSettings();
  const quotes = useDb((s) => s.quotes);
  const everyone = seesAllQuotes(role);

  const stats = useMemo(() => {
    const list = everyone ? quotes : quotes.filter((q) => !q.owner || q.owner === me?.id);
    const by = (states: QuoteState[]) => list.filter((q) => states.includes(quoteState(q, now)));
    const sum = (l: typeof list) => l.reduce((s, q) => s + quoteTotals(q.lines, settings.vatRate).total, 0);
    const won = list.filter((q) => (q.status === 'accepted' || q.status === 'converted') && now - new Date(q.sentAt ?? q.createdAt).getTime() < 30 * DAY);
    return [
      { key: 's_draft', l: by(['draft']) },
      { key: 's_pending', l: by(['pending']), warn: true },
      { key: 's_approved', l: by(['approved']) },
      { key: 's_sent', l: by(['sent', 'expired']) },
      { key: 's_won', l: won },
    ].map((x) => ({ ...x, n: x.l.length, value: sum(x.l) })) as { key: 's_draft' | 's_pending' | 's_approved' | 's_sent' | 's_won'; n: number; value: number; warn?: boolean }[];
  }, [quotes, everyone, me, now, settings.vatRate]);

  if (!can('quotes', 'edit')) return null;
  return (
    <section className={cn('grid gap-3 sm:gap-4', className)}>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
        <Link
          to="/admin/shitje/konfigurator"
          className="group relative flex min-h-[132px] items-center gap-4 overflow-hidden rounded-2xl bg-ink px-5 py-5 text-white shadow-[0_18px_40px_-24px_rgb(0_0_0/0.6)] transition active:scale-[0.99] sm:px-6"
        >
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15">
            <Box className="h-7 w-7" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[19px] font-bold leading-tight">{t('new3d')}</span>
            <span className="mt-1 block text-[13px] leading-snug text-white/65">{t('new3dSub')}</span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" />
        </Link>
        <Link
          to="/admin/kontakti/ponude?id=new"
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl sm:flex-col border border-line/80 bg-white px-5 text-[14px] font-semibold text-ink transition hover:border-ink/25 active:scale-[0.99]"
        >
          <FilePlus2 className="h-4 w-4" /> {t('blank')}
        </Link>
      </div>
      <div className="rounded-2xl border border-line/80 bg-white p-4 shadow-[0_1px_2px_rgb(0_0_0/0.04)] sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[14.5px] font-semibold text-ink">{everyone ? t('team') : t('mine')}</h2>
          <Link to="/admin/kontakti/ponude" className="text-[12.5px] font-semibold text-ink-soft underline decoration-ink/20 underline-offset-2 hover:text-ink">
            {t('all')}
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {stats.map((x) => (
            <Link
              key={x.key}
              to="/admin/kontakti/ponude"
              className={cn('rounded-xl px-3 py-3 ring-1 transition hover:ring-ink/25', x.warn && x.n > 0 ? 'bg-amber-50 ring-amber-300/70' : 'bg-canvas/60 ring-line/70')}
            >
              <div className="truncate text-[12px] font-medium text-muted">{t(x.key)}</div>
              <div className="mt-0.5 text-[22px] font-bold leading-tight tabular-nums text-ink">{x.n}</div>
              <div className="truncate text-[12px] tabular-nums text-ink-soft">{moneyCompact(x.value, lang)}</div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
