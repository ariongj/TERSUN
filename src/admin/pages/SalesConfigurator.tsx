import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import Builder3DPage, { type SalesMode } from '@/site/builder3d/Builder3DPage';
import { blankQuote, nextQuoteNumber, seesAllQuotes } from '@/admin/components/contacts/model';
import { defineDict, useDict } from '@/i18n';
import { useDb } from '@/store/db';
import { useUi } from '@/store/ui';
import { useCurrentStaff } from '@/store/hooks';
import type { Quote } from '@/lib/types';
import { uid } from '@/lib/utils';

const T = defineDict({
  de: {
    newOffer: 'Neues Angebot',
    offers: 'Angebote',
    backToOffer: 'Zum Angebot',
    add: 'In das Angebot',
    update: 'Position aktualisieren',
    create: 'Angebot erstellen',
    line: 'Position {n}',
    locked: 'Dieses Angebot ist angenommen und gesperrt.',
    added: 'Konfiguration in Angebot {number} übernommen',
    updated: 'Position in Angebot {number} aktualisiert',
    created: 'Angebot {number} erstellt — tragen Sie jetzt den Kunden ein',
  },
  sq: {
    newOffer: 'Ofertë e re',
    offers: 'Ofertat',
    backToOffer: 'Te oferta',
    add: 'Shto në ofertë',
    update: 'Përditëso linjën',
    create: 'Krijo ofertën',
    line: 'Linja {n}',
    locked: 'Kjo ofertë është pranuar dhe është e mbyllur.',
    added: 'Konfigurimi u shtua në ofertën {number}',
    updated: 'Linja në ofertën {number} u përditësua',
    created: 'Oferta {number} u krijua — plotësoni tani klientin',
  },
  en: {
    newOffer: 'New offer',
    offers: 'Offers',
    backToOffer: 'To the offer',
    add: 'Add to offer',
    update: 'Update line',
    create: 'Create offer',
    line: 'Line {n}',
    locked: 'This offer is accepted and locked.',
    added: 'Configuration added to offer {number}',
    updated: 'Line in offer {number} updated',
    created: 'Offer {number} created — now enter the client',
  },
});

/**
 * The 3D builder for the sales team: `?offer=<id>` adds the configuration to that offer (`&line=<n>` replaces
 * a configured line), without it — or with `offer=new` — a new draft offer is created from it.
 */
export default function SalesConfigurator() {
  const t = useDict(T, 'admin');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const me = useCurrentStaff();
  const role = useUi((s) => s.adminRole);
  const quotes = useDb((s) => s.quotes);
  const offerId = params.get('offer');
  const offer = offerId && offerId !== 'new' ? quotes.find((q) => q.id === offerId && (seesAllQuotes(role) || !q.owner || q.owner === me?.id)) : undefined;
  const asked = Number(params.get('line') ?? NaN);
  const lineIdx = offer && Number.isInteger(asked) && offer.lines[asked]?.config ? asked : null;
  const locked = !!offer && (offer.status === 'accepted' || offer.status === 'converted');

  // the offer opens right after saving: fetch its screens while the agent configures
  useEffect(() => {
    void import('@/admin/layout/AdminLayout');
    void import('@/admin/pages/Quotes');
  }, []);

  const sales: SalesMode = {
    context: offer
      ? [offer.number, offer.customer.company || offer.customer.name, lineIdx != null ? t('line', { n: lineIdx + 1 }) : ''].filter(Boolean).join(' · ')
      : t('newOffer'),
    backTo: offer ? `/admin/kontakti/ponude?id=${offer.id}` : '/admin/kontakti/ponude',
    backLabel: offer ? t('backToOffer') : t('offers'),
    actionLabel: !offer ? t('create') : lineIdx != null ? t('update') : t('add'),
    ...(locked ? { blocked: t('locked') } : {}),
    onSave: (line) => {
      const db = useDb.getState();
      const stored = offer ? db.quotes.find((q) => q.id === offer.id) : undefined;
      if (!stored) {
        const q: Quote = { ...blankQuote(db.quotes, me?.id), id: uid('q'), number: nextQuoteNumber(db.quotes), createdAt: new Date().toISOString(), lines: [{ ...line, qty: 1 }] };
        db.upsert('quotes', q);
        toast.success(t('created', { number: q.number }));
        navigate(`/admin/kontakti/ponude?id=${q.id}`);
        return;
      }
      const lines = lineIdx != null ? stored.lines.map((x, i) => (i === lineIdx ? { ...line, qty: x.qty } : x)) : [...stored.lines, { ...line, qty: 1 }];
      // what the client (or management) saw was the old version: the offer is a draft again
      const reopened = stored.status !== 'draft';
      const next: Quote = { ...stored, lines, version: stored.version + (stored.lines.length || reopened ? 1 : 0), status: 'draft' };
      if (reopened && next.approval?.decision === 'approved') delete next.approval;
      db.upsert('quotes', next);
      toast.success(t(lineIdx != null ? 'updated' : 'added', { number: stored.number }));
      navigate(`/admin/kontakti/ponude?id=${stored.id}`);
    },
  };
  return <Builder3DPage sales={sales} />;
}
