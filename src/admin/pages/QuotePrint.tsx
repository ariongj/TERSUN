import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, FileX2, Printer } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { LangSwitcher } from '@/components/LangSwitcher';
import { Button, ButtonLink } from '@/components/ui/Button';
import { quoteTotals, seesAllQuotes } from '@/admin/components/contacts/model';
import { defineDict, useDict, useL, useLang } from '@/i18n';
import { useDb } from '@/store/db';
import { useUi } from '@/store/ui';
import { useCurrentStaff, useSettings } from '@/store/hooks';
import { date, money } from '@/lib/format';
import { round2 } from '@/lib/utils';

const T = defineDict({
  de: {
    doc: 'Angebot',
    docNo: 'Nr. {n}',
    back: 'Zurück zum Angebot',
    print: 'Drucken / PDF',
    preview: 'Druckvorschau',
    client: 'Kunde',
    issued: 'Datum',
    valid: 'Gültig bis',
    version: 'Version',
    advisor: 'Ihr Berater',
    pos: 'Pos.',
    item: 'Beschreibung',
    qty: 'Menge',
    price: 'Preis',
    total: 'Gesamt',
    net: 'Gesamt ohne MwSt.',
    vat: 'MwSt. {rate} % (enthalten)',
    grand: 'Gesamtbetrag',
    terms: 'Konditionen',
    draft: 'Entwurf — noch nicht freigegeben',
    signClient: 'Kunde',
    signCompany: 'Für {name}',
    tel: 'Tel.',
    notFound: 'Angebot nicht gefunden',
    notFoundText: 'Es wurde möglicherweise gelöscht.',
    toOffers: 'Zu den Angeboten',
    note: 'Die Darstellung ist eine 3D-Vorschau; Maße werden beim Aufmaß vor Ort bestätigt.',
  },
  sq: {
    doc: 'Ofertë',
    docNo: 'Nr. {n}',
    back: 'Kthehu te oferta',
    print: 'Printo / PDF',
    preview: 'Pamja për printim',
    client: 'Klienti',
    issued: 'Data',
    valid: 'E vlefshme deri',
    version: 'Versioni',
    advisor: 'Këshilltari juaj',
    pos: 'Nr.',
    item: 'Përshkrimi',
    qty: 'Sasia',
    price: 'Çmimi',
    total: 'Totali',
    net: 'Totali pa TVSH',
    vat: 'TVSH {rate}% (e përfshirë)',
    grand: 'Shuma totale',
    terms: 'Kushtet',
    draft: 'Draft — ende e pamiratuar',
    signClient: 'Klienti',
    signCompany: 'Për {name}',
    tel: 'Tel.',
    notFound: 'Oferta nuk u gjet',
    notFoundText: 'Mund të jetë fshirë.',
    toOffers: 'Te ofertat',
    note: 'Pamja është parapamje 3D; dimensionet konfirmohen me matjen në vend.',
  },
  en: {
    doc: 'Quote',
    docNo: 'No. {n}',
    back: 'Back to the quote',
    print: 'Print / PDF',
    preview: 'Print preview',
    client: 'Client',
    issued: 'Date',
    valid: 'Valid until',
    version: 'Version',
    advisor: 'Your advisor',
    pos: 'No.',
    item: 'Description',
    qty: 'Qty',
    price: 'Price',
    total: 'Total',
    net: 'Total excl. VAT',
    vat: 'VAT {rate}% (included)',
    grand: 'Total amount',
    terms: 'Terms',
    draft: 'Draft — not approved yet',
    signClient: 'Client',
    signCompany: 'For {name}',
    tel: 'Tel.',
    notFound: 'Quote not found',
    notFoundText: 'It may have been deleted.',
    toOffers: 'To the quotes',
    note: 'The picture is a 3D preview; sizes are confirmed by the on-site survey.',
  },
});

/** Page-level print rules: A4, no browser margins (the sheet carries its own), keep colours. */
const PRINT_CSS = `
@page { size: A4; margin: 0; }
@media print {
  html, body { background: #fff !important; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

/** The offer as the client gets it on paper or as a PDF: configured lines with their picture and configuration. */
export default function QuotePrint() {
  const { id } = useParams();
  const t = useDict(T, 'admin');
  const l = useL('admin');
  const lang = useLang('admin');
  const s = useSettings();
  const me = useCurrentStaff();
  const role = useUi((x) => x.adminRole);
  const quote = useDb((x) => x.quotes.find((q) => q.id === id));
  const staff = useDb((x) => x.staff);
  const q = quote && (seesAllQuotes(role) || !quote.owner || quote.owner === me?.id) ? quote : undefined;
  const owner = q?.owner ? staff.find((m) => m.id === q.owner) : undefined;

  useEffect(() => {
    const prev = document.title;
    document.title = q ? `${q.number} — ${s.companyName}` : s.companyName;
    return () => {
      document.title = prev;
    };
  }, [q, s.companyName]);

  const totals = q ? quoteTotals(q.lines, s.vatRate) : null;
  const unreleased = !!q && (q.status === 'draft' || q.status === 'pending');

  return (
    <div className="min-h-screen bg-canvas pb-16 print:min-h-0! print:bg-white print:p-0!">
      <style>{PRINT_CSS}</style>
      <div className="no-print sticky top-0 z-20 border-b border-line/80 bg-canvas/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[calc(210mm+2rem)] items-center gap-2 px-4">
          {q && (
            <Link to={`/admin/kontakti/ponude?id=${q.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold text-ink-soft hover:bg-ink/[0.05] hover:text-ink">
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">{t('back')}</span>
            </Link>
          )}
          {q && (
            <span className="ml-1 hidden truncate text-[13px] text-muted md:inline">
              {t('preview')} · <span className="font-semibold text-ink">{q.number}</span>
            </span>
          )}
          <div className="ml-auto flex items-center gap-1.5">
            <LangSwitcher scope="admin" compact />
            {q && (
              <Button size="sm" shape="rounded" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
                {t('print')}
              </Button>
            )}
          </div>
        </div>
      </div>

      {q && totals ? (
        <div className="px-3 pt-6 sm:px-4 sm:pt-10 print:p-0!">
          <article className="print-sheet relative mx-auto w-full max-w-[210mm] bg-white px-5 py-7 text-[12px] leading-normal text-ink shadow-[0_1px_2px_rgb(28_26_23/0.06),0_24px_60px_-28px_rgb(28_26_23/0.35)] ring-1 ring-line/70 sm:min-h-[297mm] sm:px-[14mm] sm:py-[12mm] print:min-h-0! print:ring-0!">
            <div aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-brand-600" />
            {unreleased && <p className="mb-4 rounded-md border border-amber-400 bg-amber-50 px-3 py-1.5 text-center text-[11px] font-bold uppercase tracking-[0.12em] text-amber-900">{t('draft')}</p>}

            <header className="grid grid-cols-1 gap-6 sm:grid-cols-[1fr_auto] sm:gap-10">
              <div>
                <Logo tagline className="h-10" />
                <div className="mt-3 space-y-px text-[11.5px] text-ink-soft">
                  <p className="text-[13px] font-extrabold text-ink">{s.legalName || s.companyName}</p>
                  <p>{[s.address, s.city].filter(Boolean).join(', ')}</p>
                  <p>
                    {t('tel')} {s.phone} · {s.email}
                  </p>
                </div>
              </div>
              <div className="sm:text-right">
                <h1 className="display text-[26px] leading-tight text-ink sm:text-[30px]">{t('doc')}</h1>
                <p className="mt-0.5 text-[15px] font-extrabold tracking-wide text-brand-700">{t('docNo', { n: q.number })}</p>
                <dl className="mt-4 grid grid-cols-[auto_auto] justify-start gap-x-4 gap-y-0.5 text-[11.5px] sm:justify-end">
                  <dt className="text-muted">{t('issued')}</dt>
                  <dd className="font-semibold sm:text-right">{date(q.createdAt || new Date(), lang)}</dd>
                  <dt className="text-muted">{t('valid')}</dt>
                  <dd className="font-semibold sm:text-right">{date(q.validUntil, lang)}</dd>
                  <dt className="text-muted">{t('version')}</dt>
                  <dd className="font-semibold sm:text-right">v{q.version}</dd>
                </dl>
              </div>
            </header>

            <section className="mt-7 grid gap-6 border-y border-line py-4 sm:grid-cols-2">
              <div>
                <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted">{t('client')}</div>
                <p className="mt-1 text-[13.5px] font-bold text-ink">{q.customer.company || q.customer.name || '—'}</p>
                {q.customer.company && <p>{q.customer.name}</p>}
                <p className="text-ink-soft">{[q.customer.phone, q.customer.email].filter(Boolean).join(' · ')}</p>
              </div>
              {owner && (
                <div className="sm:text-right">
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted">{t('advisor')}</div>
                  <p className="mt-1 text-[13.5px] font-bold text-ink">{owner.name}</p>
                  <p className="text-ink-soft">{[owner.phone, owner.email].filter(Boolean).join(' · ')}</p>
                </div>
              )}
            </section>

            <section className="mt-5">
              <div className="grid grid-cols-[28px_minmax(0,1fr)_52px_84px_92px] gap-3 border-b-2 border-ink pb-1.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted">
                <span>{t('pos')}</span>
                <span>{t('item')}</span>
                <span className="text-right">{t('qty')}</span>
                <span className="text-right">{t('price')}</span>
                <span className="text-right">{t('total')}</span>
              </div>
              {q.lines.map((line, i) => (
                <div key={i} className="break-inside-avoid border-b border-line py-3">
                  <div className="grid grid-cols-[28px_minmax(0,1fr)_52px_84px_92px] gap-3 text-[12.5px]">
                    <span className="tabular-nums text-muted">{i + 1}</span>
                    <span className="font-bold text-ink">{line.title}</span>
                    <span className="text-right tabular-nums">{line.qty}</span>
                    <span className="text-right tabular-nums">{money(line.price, lang)}</span>
                    <span className="text-right font-bold tabular-nums">{money(round2(line.qty * line.price), lang)}</span>
                  </div>
                  {line.config && (
                    <div className="mt-2.5 grid gap-4 pl-[40px] sm:grid-cols-[200px_minmax(0,1fr)]">
                      {line.config.image && <img src={line.config.image} alt="" className="aspect-[4/3] w-full rounded-md object-cover ring-1 ring-line" />}
                      <dl className="grid content-start gap-x-4 gap-y-0.5 text-[11.5px] sm:grid-cols-2">
                        {line.config.summary.map(([k, v]) => (
                          <div key={k} className="flex justify-between gap-3 border-b border-line/60 py-0.5">
                            <dt className="text-muted">{k}</dt>
                            <dd className="text-right font-semibold text-ink">{v}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}
                </div>
              ))}
            </section>

            <section className="mt-4 flex justify-end break-inside-avoid">
              <dl className="w-full max-w-[300px] space-y-1 text-[12.5px]">
                <div className="flex justify-between text-ink-soft">
                  <dt>{t('net')}</dt>
                  <dd className="tabular-nums">{money(totals.net, lang)}</dd>
                </div>
                <div className="flex justify-between text-ink-soft">
                  <dt>{t('vat', { rate: s.vatRate })}</dt>
                  <dd className="tabular-nums">{money(totals.vat, lang)}</dd>
                </div>
                <div className="flex justify-between border-t-2 border-ink pt-1.5 text-[15px] font-extrabold text-ink">
                  <dt>{t('grand')}</dt>
                  <dd className="tabular-nums">{money(totals.total, lang)}</dd>
                </div>
              </dl>
            </section>

            {l(q.terms) && (
              <section className="mt-7 break-inside-avoid">
                <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted">{t('terms')}</div>
                <p className="mt-1 whitespace-pre-line text-[12px] leading-relaxed text-ink-soft">{l(q.terms)}</p>
                {q.lines.some((x) => x.config) && <p className="mt-1.5 text-[11px] text-muted">{t('note')}</p>}
              </section>
            )}

            <section className="mt-14 grid grid-cols-2 gap-10 break-inside-avoid text-[11.5px] text-muted">
              <div className="border-t border-ink/40 pt-1.5">{t('signClient')}</div>
              <div className="border-t border-ink/40 pt-1.5 text-right">{t('signCompany', { name: s.companyName })}</div>
            </section>
          </article>
        </div>
      ) : (
        <div className="mx-auto mt-16 max-w-md px-4 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-sand text-ink-soft">
            <FileX2 className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-ink">{t('notFound')}</h1>
          <p className="mt-1.5 text-sm text-muted">{t('notFoundText')}</p>
          <ButtonLink to="/admin/kontakti/ponude" variant="dark" size="sm" shape="rounded" className="mt-6">
            {t('toOffers')}
          </ButtonLink>
        </div>
      )}
    </div>
  );
}
