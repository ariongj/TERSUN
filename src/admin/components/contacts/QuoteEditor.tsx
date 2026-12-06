import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ArrowUpRight, Box, CheckCircle2, CornerUpLeft, FileText, Hourglass, Lock, PackagePlus, Plus, Printer, RotateCcw, Send, ShieldCheck, ShoppingBag, Trash2, Undo2, X, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/misc';
import { Card, PageHeader, SaveBar, Thumb, confirmDialog } from '@/admin/components/kit';
import { L10nInput } from '@/admin/components/L10nInput';
import { adm } from '@/admin/i18n';
import { defineDict, lt, useDict, useL, useLang } from '@/i18n';
import { useDb } from '@/store/db';
import { useUi } from '@/store/ui';
import { resolveFormula } from '@/lib/priceFormula';
import { href } from '@/lib/paths';
import { useCan, useCurrentStaff, useSettings } from '@/store/hooks';
import { basePrice } from '@/lib/pricing';
import { date, dateTime, money, unitLabel } from '@/lib/format';
import type { Quote } from '@/lib/types';
import { cn, round2, uid } from '@/lib/utils';
import { same, useFollowStored, useUnsavedGuard } from '@/admin/components/editorial/hooks';
import { cx } from './i18n';
import { CInput, CSelect, Chip } from './fields';
import { QuoteStatusPill, StaffAvatar, useNoPermText } from './atoms';
import { ProductPicker } from './ProductPicker';
import { SendQuote } from './SendQuote';
import { DEFAULT_TERMS, daysLeft, draftFromQuote, isoDayFromNow, lineDiscount, maxDiscount, nextQuoteNumber, quoteOwners, quoteState, quoteTotals, seesAllQuotes } from './model';

const T = defineDict({
  de: {
    newTitle: 'Neues Angebot',
    lines: 'Positionen',
    col_item: 'Produkt / Beschreibung',
    col_qty: 'Menge',
    col_price: 'Preis / Einh.',
    col_total: 'Gesamt',
    custom: 'Freie Position',
    fromCatalog: 'Aus dem Katalog',
    addCustom: 'Freie Position',
    linesEmpty: 'Fügen Sie Produkte aus dem Katalog oder eine freie Position hinzu (Montage, Demontage, Transport…).',
    itemPh: 'Positionsbeschreibung',
    subtotal: 'Gesamt ohne MwSt.',
    vat: 'MwSt. {rate}% (enthalten)',
    total: 'Gesamt',
    terms: 'Konditionen',
    termsHint: 'Lieferzeit, Anzahlung, Garantie — wird dem Kunden mit dem Angebot angezeigt.',
    customer: 'Kunde',
    name: 'Ansprechpartner',
    company: 'Firma',
    email: 'E-Mail',
    phone: 'Telefon',
    fromInquiry: 'Aus Anfrage: {name}',
    validity: 'Gültigkeit & Version',
    validUntil: 'Gültig bis',
    plus14: '+14 Tage',
    plus30: '+30 Tage',
    daysLeft: 'Läuft ab in {n} T.',
    lastDay: 'Läuft heute ab',
    expired: 'Gültigkeit abgelaufen',
    version: 'Version',
    versionHint: 'Jede gespeicherte Änderung erzeugt eine neue Version.',
    owner: 'Verantwortlich',
    history: 'Verlauf',
    historyEmpty: 'Der Verlauf füllt sich, sobald Sie das Angebot speichern.',
    h_create: 'Erstellt',
    h_update: 'Bearbeitet',
    h_send: 'An den Kunden gesendet',
    h_status: 'Status',
    h_convert: 'In Bestellung umgewandelt',
    h_delete: 'Gelöscht',
    send: 'Senden',
    resend: 'Erneut senden',
    accept: 'Angenommen',
    decline: 'Abgelehnt',
    convert: 'In Bestellung umwandeln',
    reopen: 'Zur Bearbeitung öffnen',
    openDraft: 'Entwurf {number} öffnen',
    saveFirst: 'Speichern Sie zuerst Ihre Änderungen',
    needAccepted: 'Markieren Sie das Angebot zuerst als angenommen',
    sendTitle: 'Angebot {number} senden?',
    sendText: 'Version {v} geht an {email} mit PDF und Annahme-Link.',
    sentToast: 'Angebot {number} v{v} an {email} gesendet',
    noEmail: 'Fügen Sie vor dem Senden die E-Mail-Adresse des Kunden hinzu',
    acceptedToast: 'Angebot angenommen — Sie können es jetzt in eine Bestellung umwandeln',
    declinedToast: 'Angebot als abgelehnt markiert',
    convertTitle: 'In Bestellung umwandeln?',
    convertText: 'Es wird der Bestellentwurf {draft} mit den Positionen und vereinbarten Preisen des Angebots ({total}) erstellt. Das Angebot wird gesperrt.',
    convertedToast: 'Bestellentwurf {number} erstellt',
    draftNote: 'Aus Angebot {number} (v{v}), angenommen am {date}.',
    reopenedToast: 'Angebot als Version {v} wieder geöffnet',
    savedNew: 'Angebot {number} erstellt',
    saved: 'Als Version {v} gespeichert',
    savedResend: 'Als Version {v} gespeichert — senden Sie es erneut an den Kunden',
    savedSame: 'Änderungen gespeichert',
    errName: 'Geben Sie den Ansprechpartner ein',
    errLines: 'Fügen Sie mindestens eine Position mit Menge hinzu',
    errEmail: 'E-Mail-Adresse ist ungültig',
    locked: 'Ein angenommenes oder umgewandeltes Angebot ist gesperrt. Öffnen Sie es für Änderungen als neue Version.',
    readOnly: 'Nur Ansicht — Sie haben keine Berechtigung, Angebote zu bearbeiten.',
    delete: 'Angebot löschen',
    deleteTitle: 'Angebot {number} löschen?',
    deleteText: 'Der Angebotsentwurf wird dauerhaft entfernt.',
    deleted: 'Angebot gelöscht',
    notFound: 'Angebot nicht gefunden',
    notFoundText: 'Es wurde möglicherweise gelöscht. Kehren Sie zur Liste der Angebote zurück.',
    back: 'Zurück zu den Angeboten',
    submit: 'Zur Freigabe einreichen',
    submitTitle: 'Angebot {number} zur Freigabe einreichen?',
    submitText: 'Das Management prüft Konfiguration und Preis. Nach der Freigabe können Sie das Angebot an den Kunden senden.',
    noteLabel: 'Notiz für das Management (optional)',
    submittedToast: 'Zur Freigabe eingereicht',
    withdraw: 'Zurückziehen',
    withdrawnToast: 'Angebot zurückgezogen — wieder ein Entwurf',
    approve: 'Freigeben',
    approveTitle: 'Angebot {number} freigeben?',
    approveText: 'Wert {total}. Danach kann das Angebot an den Kunden gesendet werden.',
    approveNote: 'Notiz für den Berater (optional)',
    approvedToast: 'Angebot freigegeben',
    returnBtn: 'Zurückgeben',
    returnTitle: 'Angebot {number} zurückgeben?',
    returnText: 'Der Berater sieht Ihre Notiz und passt das Angebot an.',
    returnNote: 'Was soll geändert werden?',
    returnedToast: 'Angebot an den Berater zurückgegeben',
    b_pending: 'Wartet auf Freigabe durch das Management',
    b_pendingBy: 'Eingereicht von {name}',
    b_approved: 'Freigegeben von {name} am {date} — kann an den Kunden gesendet werden.',
    b_returned: 'Zurückgegeben von {name} am {date}',
    b_discount: 'Rabatt von {n} % auf den Formelpreis — über der Grenze von {max} % für Berater.',
    needApproval: 'Dieses Angebot braucht die Freigabe des Managements, bevor es an den Kunden geht.',
    directOk: 'Preis innerhalb der Grenze ({max} % Rabatt) — Sie können das Angebot direkt an den Kunden senden.',
    savedResubmit: 'Als Version {v} gespeichert — reichen Sie es erneut zur Freigabe ein',
    configure3d: '3D-Konfigurator',
    open3d: 'In 3D öffnen',
    formulaPrice: 'Formelpreis {price}',
    discountPct: 'Rabatt {n} %',
    details: 'Konfiguration & Kalkulation',
    configuration: 'Konfiguration',
    calculation: 'Kalkulation',
    print: 'Drucken / PDF',
    remove: 'Position entfernen',
  },
  sq: {
    newTitle: 'Ofertë e re',
    lines: 'Linjat',
    col_item: 'Produkti / përshkrimi',
    col_qty: 'Sasia',
    col_price: 'Çmimi / njësi',
    col_total: 'Totali',
    custom: 'Linjë e lirë',
    fromCatalog: 'Nga katalogu',
    addCustom: 'Linjë e lirë',
    linesEmpty: 'Shtoni produkte nga katalogu ose një linjë të lirë (montim, çmontim, transport…).',
    itemPh: 'Përshkrimi i linjës',
    subtotal: 'Totali pa TVSH',
    vat: 'TVSH {rate}% (e përfshirë)',
    total: 'Totali',
    terms: 'Kushtet',
    termsHint: 'Afati i dërgesës, avansi, garancia — i shfaqen klientit bashkë me ofertën.',
    customer: 'Klienti',
    name: 'Personi i kontaktit',
    company: 'Kompania',
    email: 'E-mail',
    phone: 'Telefoni',
    fromInquiry: 'Nga kërkesa: {name}',
    validity: 'Vlefshmëria & versioni',
    validUntil: 'E vlefshme deri',
    plus14: '+14 ditë',
    plus30: '+30 ditë',
    daysLeft: 'Skadon për {n} ditë',
    lastDay: 'Skadon sot',
    expired: 'Vlefshmëria ka skaduar',
    version: 'Versioni',
    versionHint: 'Çdo ndryshim i ruajtur krijon një version të ri.',
    owner: 'Përgjegjësi',
    history: 'Historiku',
    historyEmpty: 'Historiku plotësohet pasi ta ruani ofertën.',
    h_create: 'U krijua',
    h_update: 'U ndryshua',
    h_send: 'U dërgua te klienti',
    h_status: 'Statusi',
    h_convert: 'U konvertua në porosi',
    h_delete: 'U fshi',
    send: 'Dërgo',
    resend: 'Dërgo sërish',
    accept: 'Pranuar',
    decline: 'Refuzuar',
    convert: 'Konverto në porosi',
    reopen: 'Rihap për ndryshime',
    openDraft: 'Hap draftin {number}',
    saveFirst: 'Ruani ndryshimet fillimisht',
    needAccepted: 'Shënojeni ofertën si të pranuar fillimisht',
    sendTitle: 'Të dërgohet oferta {number}?',
    sendText: 'Versioni {v} i dërgohet {email} me PDF dhe lidhje për pranim.',
    sentToast: 'Oferta {number} v{v} u dërgua te {email}',
    noEmail: 'Shtoni e-mailin e klientit para dërgimit',
    acceptedToast: 'Oferta u pranua — tani mund ta konvertoni në porosi',
    declinedToast: 'Oferta u shënua si e refuzuar',
    convertTitle: 'Të konvertohet në porosi?',
    convertText: 'Krijohet draft-porosia {draft} me linjat dhe çmimet e rëna dakord të ofertës ({total}). Oferta kyçet.',
    convertedToast: 'U krijua draft-porosia {number}',
    draftNote: 'Nga oferta {number} (v{v}), e pranuar më {date}.',
    reopenedToast: 'Oferta u rihap si versioni {v}',
    savedNew: 'Oferta {number} u krijua',
    saved: 'U ruajt si versioni {v}',
    savedResend: 'U ruajt si versioni {v} — dërgojeni sërish te klienti',
    savedSame: 'Ndryshimet u ruajtën',
    errName: 'Shkruani personin e kontaktit',
    errLines: 'Shtoni të paktën një linjë me sasi',
    errEmail: 'E-maili nuk është i saktë',
    locked: 'Oferta e pranuar ose e konvertuar është e kyçur. Për ndryshime rihapeni si version të ri.',
    readOnly: 'Vetëm shikim — nuk keni leje për të ndryshuar ofertat.',
    delete: 'Fshij ofertën',
    deleteTitle: 'Të fshihet oferta {number}?',
    deleteText: 'Drafti i ofertës do të hiqet përgjithmonë.',
    deleted: 'Oferta u fshi',
    notFound: 'Oferta nuk u gjet',
    notFoundText: 'Mund të jetë fshirë. Kthehuni te lista e ofertave.',
    back: 'Kthehu te ofertat',
    submit: 'Dërgo për miratim',
    submitTitle: 'Të dërgohet oferta {number} për miratim?',
    submitText: 'Menaxhmenti e shqyrton konfigurimin dhe çmimin. Pas miratimit mund t’ia dërgoni ofertën klientit.',
    noteLabel: 'Shënim për menaxhmentin (opsional)',
    submittedToast: 'U dërgua për miratim',
    withdraw: 'Tërhiqe',
    withdrawnToast: 'Oferta u tërhoq — është përsëri draft',
    approve: 'Mirato',
    approveTitle: 'Të miratohet oferta {number}?',
    approveText: 'Vlera {total}. Pas miratimit oferta mund t’i dërgohet klientit.',
    approveNote: 'Shënim për agjentin (opsional)',
    approvedToast: 'Oferta u miratua',
    returnBtn: 'Ktheje mbrapsht',
    returnTitle: 'Të kthehet oferta {number}?',
    returnText: 'Agjenti e sheh shënimin tuaj dhe e përshtat ofertën.',
    returnNote: 'Çfarë duhet ndryshuar?',
    returnedToast: 'Oferta iu kthye agjentit',
    b_pending: 'Në pritje të miratimit nga menaxhmenti',
    b_pendingBy: 'Dërguar nga {name}',
    b_approved: 'Miratuar nga {name} më {date} — mund t’i dërgohet klientit.',
    b_returned: 'Kthyer nga {name} më {date}',
    b_discount: 'Zbritje {n}% nga çmimi i formulës — mbi kufirin {max}% për agjentët.',
    needApproval: 'Kjo ofertë ka nevojë për miratimin e menaxhmentit para se t’i dërgohet klientit.',
    directOk: 'Çmimi brenda kufirit ({max}% zbritje) — mund ta dërgoni ofertën direkt te klienti.',
    savedResubmit: 'U ruajt si version {v} — dërgojeni përsëri për miratim',
    configure3d: 'Konfiguratori 3D',
    open3d: 'Hap në 3D',
    formulaPrice: 'Çmimi i formulës {price}',
    discountPct: 'Zbritje {n}%',
    details: 'Konfigurimi & kalkulimi',
    configuration: 'Konfigurimi',
    calculation: 'Kalkulimi',
    print: 'Printo / PDF',
    remove: 'Hiq linjën',
  },
  en: {
    newTitle: 'New quote',
    lines: 'Lines',
    col_item: 'Product / description',
    col_qty: 'Qty',
    col_price: 'Unit price',
    col_total: 'Total',
    custom: 'Custom line',
    fromCatalog: 'From catalogue',
    addCustom: 'Custom line',
    linesEmpty: 'Add products from the catalogue or a custom line (fitting, removal, transport…).',
    itemPh: 'Line description',
    subtotal: 'Total excl. VAT',
    vat: 'VAT {rate}% (included)',
    total: 'Total',
    terms: 'Terms',
    termsHint: 'Lead time, deposit, warranty — shown to the customer with the quote.',
    customer: 'Customer',
    name: 'Contact person',
    company: 'Company',
    email: 'E-mail',
    phone: 'Phone',
    fromInquiry: 'From request: {name}',
    validity: 'Validity & version',
    validUntil: 'Valid until',
    plus14: '+14 days',
    plus30: '+30 days',
    daysLeft: 'Expires in {n} d',
    lastDay: 'Expires today',
    expired: 'Validity has expired',
    version: 'Version',
    versionHint: 'Every saved change creates a new version.',
    owner: 'Owner',
    history: 'History',
    historyEmpty: 'History fills in once you save the quote.',
    h_create: 'Created',
    h_update: 'Edited',
    h_send: 'Sent to the customer',
    h_status: 'Status',
    h_convert: 'Converted to an order',
    h_delete: 'Deleted',
    send: 'Send',
    resend: 'Send again',
    accept: 'Accepted',
    decline: 'Declined',
    convert: 'Convert to order',
    reopen: 'Reopen for changes',
    openDraft: 'Open draft {number}',
    saveFirst: 'Save your changes first',
    needAccepted: 'Mark the quote as accepted first',
    sendTitle: 'Send quote {number}?',
    sendText: 'Version {v} goes to {email} with a PDF and an acceptance link.',
    sentToast: 'Quote {number} v{v} sent to {email}',
    noEmail: "Add the customer's e-mail before sending",
    acceptedToast: 'Quote accepted — you can now convert it to an order',
    declinedToast: 'Quote marked as declined',
    convertTitle: 'Convert to an order?',
    convertText: 'Creates draft order {draft} with the lines and agreed prices of the quote ({total}). The quote gets locked.',
    convertedToast: 'Draft order {number} created',
    draftNote: 'From quote {number} (v{v}), accepted on {date}.',
    reopenedToast: 'Quote reopened as version {v}',
    savedNew: 'Quote {number} created',
    saved: 'Saved as version {v}',
    savedResend: 'Saved as version {v} — send it to the customer again',
    savedSame: 'Changes saved',
    errName: 'Enter the contact person',
    errLines: 'Add at least one line with a quantity',
    errEmail: 'E-mail is not valid',
    locked: 'An accepted or converted quote is locked. Reopen it as a new version to change it.',
    readOnly: 'View only — you do not have permission to edit quotes.',
    delete: 'Delete quote',
    deleteTitle: 'Delete quote {number}?',
    deleteText: 'The draft quote will be removed permanently.',
    deleted: 'Quote deleted',
    notFound: 'Quote not found',
    notFoundText: 'It may have been deleted. Go back to the quotes list.',
    back: 'Back to quotes',
    submit: 'Submit for approval',
    submitTitle: 'Submit quote {number} for approval?',
    submitText: 'Management reviews the configuration and the price. Once approved you can send the quote to the client.',
    noteLabel: 'Note for management (optional)',
    submittedToast: 'Submitted for approval',
    withdraw: 'Withdraw',
    withdrawnToast: 'Quote withdrawn — it is a draft again',
    approve: 'Approve',
    approveTitle: 'Approve quote {number}?',
    approveText: 'Value {total}. Once approved the quote can be sent to the client.',
    approveNote: 'Note for the agent (optional)',
    approvedToast: 'Quote approved',
    returnBtn: 'Return',
    returnTitle: 'Return quote {number}?',
    returnText: 'The agent sees your note and adjusts the quote.',
    returnNote: 'What should change?',
    returnedToast: 'Quote returned to the agent',
    b_pending: 'Waiting for management approval',
    b_pendingBy: 'Submitted by {name}',
    b_approved: 'Approved by {name} on {date} — ready to send to the client.',
    b_returned: 'Returned by {name} on {date}',
    b_discount: 'Discount of {n}% on the formula price — above the {max}% limit for agents.',
    needApproval: 'This quote needs management’s approval before it goes to the client.',
    directOk: 'Price within the limit ({max}% discount) — you can send the quote straight to the client.',
    savedResubmit: 'Saved as version {v} — submit it for approval again',
    configure3d: '3D configurator',
    open3d: 'Open in 3D',
    formulaPrice: 'Formula price {price}',
    discountPct: 'Discount {n}%',
    details: 'Configuration & calculation',
    configuration: 'Configuration',
    calculation: 'Calculation',
    print: 'Print / PDF',
    remove: 'Remove line',
  },
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
type Line = Quote['lines'][number];
/** Everything the customer sees — a change here bumps the version (the owner is internal). */
const content = (q: Quote) => JSON.stringify([q.customer, q.lines, q.validUntil, q.terms ?? null]);

/** B2B quote editor (p.43): customer/company, catalogue or custom lines, validity, terms, versioned edits, send/accept/decline/convert. */
export function QuoteEditor({ id, inquiryId }: { id: string; inquiryId?: string | null }) {
  const t = useDict(T, 'admin');
  const tx = useDict(cx, 'admin');
  const ta = useDict(adm, 'admin');
  const l = useL('admin');
  const lang = useLang('admin');
  const navigate = useNavigate();
  const can = useCan();
  const noPerm = useNoPermText();
  const me = useCurrentStaff();
  const role = useUi((s) => s.adminRole);
  const settings = useSettings();
  const quotes = useDb((s) => s.quotes);
  const products = useDb((s) => s.products);
  const staff = useDb((s) => s.staff);
  const inquiries = useDb((s) => s.inquiries);
  const drafts = useDb((s) => s.drafts);
  const audit = useDb((s) => s.audit);

  const isNew = id === 'new';
  // a sales agent works on their own offers; management sees all of them
  const saved = isNew ? undefined : quotes.find((x) => x.id === id && (seesAllQuotes(role) || !x.owner || x.owner === me?.id));
  const inquiry = inquiries.find((x) => x.id === (saved?.inquiryId ?? inquiryId ?? ''));
  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const owners = useMemo(() => quoteOwners(staff), [staff]);

  const buildBlank = (): Quote => {
    const prod = inquiry?.productId ? productById.get(inquiry.productId) : undefined;
    const lastTerms = [...quotes].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.terms;
    return {
      id: '',
      number: nextQuoteNumber(quotes),
      ...(inquiry ? { inquiryId: inquiry.id } : {}),
      customer: { name: inquiry?.name ?? '', company: inquiry?.company ?? '', email: inquiry?.email ?? '', phone: inquiry?.phone ?? '' },
      lines: prod ? [{ productId: prod.id, title: lt(prod.name, lang), qty: 1, price: basePrice(prod) }] : [],
      validUntil: isoDayFromNow(14),
      terms: lastTerms ?? DEFAULT_TERMS,
      version: 1,
      status: 'draft',
      createdAt: '',
      owner: (me && owners.some((m) => m.id === me.id) ? me.id : undefined) ?? (inquiry?.assignee && owners.some((m) => m.id === inquiry.assignee) ? inquiry.assignee : owners[0]?.id),
    };
  };

  // built once per editor mount (the page keys the editor by id)
  const [draft, setDraft] = useState<Quote>(() => (saved ? structuredClone(saved) : buildBlank()));
  const [picker, setPicker] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // the stored quote this draft was copied from (the blank one for a new quote); a change saved elsewhere
  // (another tab) is followed — fields edited here stay
  const [origin, setOrigin] = useState<Quote>(draft);
  useFollowStored(saved, origin, setOrigin, draft, setDraft);
  // ask before leaving with unsaved edits (the editor is opened by ?id=… on the list page)
  const editable = can('quotes', 'edit') && !(saved && (saved.status === 'accepted' || saved.status === 'converted'));
  const unsaved = editable && (saved ? content(draft) !== content(saved) || draft.owner !== saved.owner : isNew && !same(draft, origin));
  const allowNav = useUnsavedGuard(unsaved, { param: 'id' });

  if (!isNew && !saved) {
    return (
      <div className="animate-fade-in">
        <PageHeader back="/admin/kontakti/ponude" breadcrumbs={[ta('nav_sales'), { label: ta('nav_quotes'), to: '/admin/kontakti/ponude' }]} title={t('notFound')} />
        <Card>
          <EmptyState icon={<FileText className="h-6 w-6" />} title={t('notFound')} text={t('notFoundText')} action={<Link to="/admin/kontakti/ponude" className="text-[13px] font-semibold text-ink underline underline-offset-2">{t('back')}</Link>} />
        </Card>
      </div>
    );
  }

  const now = Date.now();
  const state = saved ? quoteState(saved, now) : 'draft';
  const canEdit = can('quotes', 'edit');
  const canSend = can('quotes', 'publish');
  const canConvert = can('quotes', 'publish') && can('drafts', 'edit');
  const lockedByState = !!saved && (saved.status === 'accepted' || saved.status === 'converted');
  const locked = !canEdit || lockedByState;
  const contentDirty = isNew || (!!saved && content(draft) !== content(saved));
  const dirty = isNew || contentDirty || (!!saved && draft.owner !== saved.owner);
  const totals = quoteTotals(draft.lines, settings.vatRate);
  const left = daysLeft(draft.validUntil, now);
  const linkedDraft = saved?.orderId ? drafts.find((d) => d.id === saved.orderId) : undefined;
  // how far a line may go below the price the formula calculated without management looking at it
  const formula = resolveFormula(settings.priceFormula);
  const maxPct = formula.maxDiscountPct;
  const biggest = maxDiscount(draft.lines);
  const overLimit = biggest > maxPct;
  // agents close on the spot with the formula price (or a small discount); above the limit — or always, if management
  // chose so — the offer goes to management first
  const needsApproval = !canSend && (formula.agentApproval === 'always' || overLimit);

  const db = () => useDb.getState();
  const patch = (p: Partial<Quote>) => setDraft((d) => ({ ...d, ...p }));
  const setCustomer = (k: keyof Quote['customer'], v: string) => setDraft((d) => ({ ...d, customer: { ...d.customer, [k]: v } }));
  const setLine = (i: number, p: Partial<Line>) => setDraft((d) => ({ ...d, lines: d.lines.map((x, k) => (k === i ? { ...x, ...p } : x)) }));
  const removeLine = (i: number) => setDraft((d) => ({ ...d, lines: d.lines.filter((_, k) => k !== i) }));

  const validate = () => {
    const err: Record<string, string> = {};
    if (!draft.customer.name.trim()) err.name = t('errName');
    if (draft.customer.email.trim() && !EMAIL_RE.test(draft.customer.email.trim())) err.email = t('errEmail');
    if (!draft.lines.some((x) => x.title.trim() && x.qty > 0)) err.lines = t('errLines');
    setErrors(err);
    return Object.keys(err).length === 0;
  };

  const clean = (q: Quote): Quote => ({
    ...q,
    customer: { name: q.customer.name.trim(), company: q.customer.company.trim(), email: q.customer.email.trim(), phone: q.customer.phone.trim() },
    lines: q.lines.filter((x) => x.title.trim() && x.qty > 0).map((x) => ({ ...x, title: x.title.trim(), qty: round2(x.qty), price: round2(x.price) })),
  });

  const save = () => {
    if (!validate()) return;
    if (isNew) {
      const q: Quote = { ...clean(draft), id: uid('q'), number: nextQuoteNumber(db().quotes), createdAt: new Date().toISOString(), version: 1, status: 'draft' };
      db().upsert('quotes', q);
      if (inquiry && inquiry.status === 'new') {
        db().updateInquiry(inquiry.id, { status: 'contacted', seen: true });
        db().logAudit({ action: 'status', object: 'inquiry', objectId: inquiry.id, detail: 'new → contacted' });
      }
      toast.success(t('savedNew', { number: q.number }));
      allowNav();
      navigate(`/admin/kontakti/ponude?id=${q.id}`, { replace: true });
      return;
    }
    if (!saved) return;
    const bump = contentDirty;
    const resend = bump && saved.status !== 'draft';
    const next: Quote = { ...clean(draft), version: bump ? saved.version + 1 : saved.version, status: resend ? 'draft' : saved.status };
    // what management approved was the old version
    if (resend && next.approval?.decision === 'approved') delete next.approval;
    db().upsert('quotes', next);
    setDraft(structuredClone(next));
    toast.success(bump ? t(resend ? (canSend ? 'savedResend' : 'savedResubmit') : 'saved', { v: next.version }) : t('savedSame'));
  };
  const discard = () => {
    if (isNew) {
      allowNav();
      navigate(inquiry ? `/admin/kontakti?id=${inquiry.id}` : '/admin/kontakti/ponude');
    } else if (saved) {
      setDraft(structuredClone(saved));
      setErrors({});
    }
  };

  /* ---------------- status actions ---------------- */
  const setStatus = (status: Quote['status'], extra: Partial<Quote> = {}) => {
    if (!saved) return null;
    const next = { ...saved, ...extra, status };
    db().upsert('quotes', next);
    setDraft(structuredClone(next));
    return next;
  };
  /** To the client: the PDF is made on the device and shared, e-mailed or handed over (SendQuote). */
  const send = () => {
    if (!saved || !validate()) return;
    const email = saved.customer.email.trim();
    if (email && !EMAIL_RE.test(email)) {
      toast.error(t('errEmail'));
      return;
    }
    setSendOpen(true);
  };
  const sent = (channel: string) => {
    if (!saved) return;
    const at = new Date().toISOString();
    setStatus('sent', { sentAt: at });
    db().logAudit({ action: 'send', object: 'quote', objectId: saved.id, detail: `${saved.number} v${saved.version} ${saved.customer.email.trim() || channel}` });
  };
  /** A dialog with a note field (the note is optional). */
  const askNote = async (title: string, text: string, label: string, confirmLabel: string) => {
    let note = '';
    const ok = await confirmDialog({
      title,
      text: (
        <span className="block">
          {text}
          <textarea rows={3} aria-label={label} placeholder={label} onChange={(e) => (note = e.target.value)} className="mt-3 block w-full rounded-lg border border-line bg-white px-3 py-2 text-[13.5px] text-ink outline-none focus:border-ink/40" />
        </span>
      ),
      confirmLabel,
      danger: false,
    });
    return ok ? note.trim() : null;
  };
  const submit = async () => {
    if (!saved || !validate()) return;
    const note = await askNote(t('submitTitle', { number: saved.number }), t('submitText'), t('noteLabel'), t('submit'));
    if (note == null) return;
    setStatus('pending', { requestNote: note || undefined, approval: undefined });
    db().logAudit({ action: 'status', object: 'quote', objectId: saved.id, detail: `${saved.number}: ${saved.status} → pending` });
    toast.success(t('submittedToast'));
  };
  const withdraw = () => {
    if (!saved) return;
    setStatus('draft');
    db().logAudit({ action: 'status', object: 'quote', objectId: saved.id, detail: `${saved.number}: pending → draft` });
    toast.success(t('withdrawnToast'));
  };
  const approve = async () => {
    if (!saved) return;
    const note = await askNote(t('approveTitle', { number: saved.number }), t('approveText', { total: money(quoteTotals(saved.lines, settings.vatRate).total, lang) }), t('approveNote'), t('approve'));
    if (note == null) return;
    setStatus('approved', { approval: { decision: 'approved', by: me?.id ?? 'admin', at: new Date().toISOString(), ...(note ? { note } : {}) } });
    db().logAudit({ action: 'status', object: 'quote', objectId: saved.id, detail: `${saved.number}: pending → approved` });
    toast.success(t('approvedToast'));
  };
  const giveBack = async () => {
    if (!saved) return;
    const note = await askNote(t('returnTitle', { number: saved.number }), t('returnText'), t('returnNote'), t('returnBtn'));
    if (note == null) return;
    setStatus('draft', { approval: { decision: 'returned', by: me?.id ?? 'admin', at: new Date().toISOString(), ...(note ? { note } : {}) } });
    db().logAudit({ action: 'status', object: 'quote', objectId: saved.id, detail: `${saved.number}: pending → draft` });
    toast.success(t('returnedToast'));
  };
  /** Configure a new line in 3D, or reopen a configured one. A new offer is stored first, so the line has a home. */
  const open3d = (i?: number) => {
    let target = saved?.id;
    if (isNew) {
      const q: Quote = { ...clean(draft), id: uid('q'), number: nextQuoteNumber(db().quotes), createdAt: new Date().toISOString(), version: 1, status: 'draft' };
      db().upsert('quotes', q);
      target = q.id;
    }
    if (!target) return;
    const cfg = i != null ? draft.lines[i]?.config : undefined;
    allowNav();
    navigate(`/admin/shitje/konfigurator?offer=${target}${cfg && i != null ? `&line=${i}&system=${cfg.system}&c=${cfg.code}` : ''}`);
  };
  const accept = () => {
    if (!saved) return;
    setStatus('accepted');
    db().logAudit({ action: 'status', object: 'quote', objectId: saved.id, detail: `${saved.number}: ${saved.status} → accepted` });
    toast.success(t('acceptedToast'));
  };
  const decline = () => {
    if (!saved) return;
    setStatus('declined');
    db().logAudit({ action: 'status', object: 'quote', objectId: saved.id, detail: `${saved.number}: ${saved.status} → declined` });
    toast.success(t('declinedToast'));
  };
  const reopen = () => {
    if (!saved) return;
    const next = setStatus('draft', { version: saved.version + 1 });
    db().logAudit({ action: 'status', object: 'quote', objectId: saved.id, detail: `${saved.number}: ${saved.status} → draft` });
    if (next) toast.success(t('reopenedToast', { v: next.version }));
  };
  const convert = async () => {
    if (!saved) return;
    const totalLabel = money(quoteTotals(saved.lines, settings.vatRate).total, lang);
    const preview = draftFromQuote(saved, { drafts: db().drafts, by: me?.id ?? 'admin', lang, note: '', skuOf: () => undefined });
    const ok = await confirmDialog({ title: t('convertTitle'), text: t('convertText', { draft: preview.number, total: totalLabel }), confirmLabel: t('convert'), danger: false });
    if (!ok) return;
    const d = draftFromQuote(saved, {
      drafts: db().drafts,
      by: me?.id ?? 'admin',
      lang,
      city: inquiry?.city,
      note: t('draftNote', { number: saved.number, v: saved.version, date: date(new Date(), lang) }),
      skuOf: (pid) => productById.get(pid)?.sku,
    });
    db().upsert('drafts', d);
    setStatus('converted', { orderId: d.id });
    db().logAudit({ action: 'convert', object: 'quote', objectId: saved.id, detail: `${saved.number} → ${d.number}` });
    toast.success(t('convertedToast', { number: d.number }));
    allowNav();
    navigate(`/admin/nacrti/${d.id}`);
  };
  const remove = async () => {
    if (!saved) return;
    const ok = await confirmDialog({ title: t('deleteTitle', { number: saved.number }), text: t('deleteText'), confirmLabel: ta('delete'), danger: true });
    if (!ok) return;
    db().remove('quotes', saved.id);
    toast.success(t('deleted'));
    allowNav();
    navigate('/admin/kontakti/ponude', { replace: true });
  };

  /* ---------------- header actions by state ---------------- */
  const gate = (allowed: boolean, extraBlock?: string) => ({ disabled: !allowed || dirty || !!extraBlock, title: !allowed ? noPerm : dirty ? t('saveFirst') : extraBlock });
  const actions: ReactNode = isNew ? null : (
    <>
      {(state === 'sent' || state === 'expired') && (
        <>
          <ActionBtn {...gate(canEdit)} icon={<XCircle className="h-4 w-4" />} onClick={decline}>
            {t('decline')}
          </ActionBtn>
          <ActionBtn {...gate(canEdit)} icon={<Send className="h-4 w-4" />} onClick={send}>
            {t('resend')}
          </ActionBtn>
          <ActionBtn primary {...gate(canEdit)} icon={<CheckCircle2 className="h-4 w-4" />} onClick={accept}>
            {t('accept')}
          </ActionBtn>
        </>
      )}
      {saved && (
        <ActionBtn icon={<Printer className="h-4 w-4" />} onClick={() => window.open(href(`/admin/oferta/${saved.id}`), '_blank', 'noopener')}>
          <span className="max-sm:hidden">{t('print')}</span>
        </ActionBtn>
      )}
      {state === 'draft' &&
        (canSend || (canEdit && !needsApproval) ? (
          <ActionBtn primary {...gate(canEdit)} icon={<Send className="h-4 w-4" />} onClick={send}>
            {t('send')}
          </ActionBtn>
        ) : canEdit ? (
          <ActionBtn primary {...gate(canEdit)} icon={<ShieldCheck className="h-4 w-4" />} onClick={submit}>
            {t('submit')}
          </ActionBtn>
        ) : null)}
      {state === 'pending' &&
        (canSend ? (
          <>
            <ActionBtn {...gate(canSend)} icon={<CornerUpLeft className="h-4 w-4" />} onClick={giveBack}>
              {t('returnBtn')}
            </ActionBtn>
            <ActionBtn primary {...gate(canSend)} icon={<ShieldCheck className="h-4 w-4" />} onClick={approve}>
              {t('approve')}
            </ActionBtn>
          </>
        ) : canEdit ? (
          <ActionBtn {...gate(canEdit)} icon={<Undo2 className="h-4 w-4" />} onClick={withdraw}>
            {t('withdraw')}
          </ActionBtn>
        ) : null)}
      {state === 'approved' && (
        <ActionBtn primary {...gate(canEdit)} icon={<Send className="h-4 w-4" />} onClick={send}>
          {t('send')}
        </ActionBtn>
      )}
      {state === 'declined' && (
        <ActionBtn {...gate(canEdit)} icon={<RotateCcw className="h-4 w-4" />} onClick={reopen}>
          {t('reopen')}
        </ActionBtn>
      )}
      {state === 'accepted' && (
        <>
          <ActionBtn {...gate(canEdit)} icon={<RotateCcw className="h-4 w-4" />} onClick={reopen}>
            {t('reopen')}
          </ActionBtn>
          <ActionBtn primary {...gate(canConvert)} icon={<ShoppingBag className="h-4 w-4" />} onClick={convert}>
            {t('convert')}
          </ActionBtn>
        </>
      )}
      {state === 'converted' && linkedDraft && (
        <Link to={`/admin/nacrti/${linkedDraft.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-4 text-[13px] font-semibold text-white hover:bg-brand-700">
          <ShoppingBag className="h-4 w-4" /> {t('openDraft', { number: linkedDraft.number })}
        </Link>
      )}
    </>
  );

  const history = saved ? audit.filter((a) => a.object === 'quote' && a.objectId === saved.id) : [];
  // an upsert logs "update" next to the explicit send/status/convert entry — keep only the meaningful one
  const shown = history.filter((a) => a.action !== 'update' || !history.some((b) => b !== a && b.action !== 'update' && Math.abs(new Date(b.at).getTime() - new Date(a.at).getTime()) < 3000));
  const staffName = (sid: string) => staff.find((m) => m.id === sid)?.name ?? (sid === 'web' ? 'Web' : sid);
  const hLabel = (action: string) =>
    action === 'create' ? t('h_create') : action === 'send' ? t('h_send') : action === 'convert' ? t('h_convert') : action === 'status' ? t('h_status') : action === 'delete' ? t('h_delete') : t('h_update');
  const statusDetail = (detail?: string) => {
    const m = /→\s*(\w+)$/.exec(detail ?? '');
    const s = m?.[1];
    return s && ['draft', 'pending', 'approved', 'sent', 'accepted', 'declined', 'converted'].includes(s) ? tx(`q_${s as 'draft'}`) : undefined;
  };

  return (
    <div className="animate-fade-in pb-24">
      <PageHeader
        back="/admin/kontakti/ponude"
        breadcrumbs={[ta('nav_sales'), { label: ta('nav_quotes'), to: '/admin/kontakti/ponude' }, isNew ? t('newTitle') : saved!.number]}
        title={isNew ? t('newTitle') : saved!.number}
        badge={
          !isNew && (
            <span className="flex items-center gap-2">
              <QuoteStatusPill state={state} />
              <span className="rounded-full bg-ink/[0.06] px-2.5 py-1 text-[12px] font-semibold tabular-nums text-ink-soft">v{saved!.version}</span>
            </span>
          )
        }
        description={draft.customer.company || draft.customer.name ? [draft.customer.company, draft.customer.name].filter(Boolean).join(' · ') : undefined}
        actions={actions}
      />

      {(lockedByState || !canEdit) && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-line bg-white px-4 py-3 text-[13px] text-ink-soft">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
          {!canEdit ? t('readOnly') : t('locked')}
        </div>
      )}

      {saved && (state === 'pending' || state === 'approved' || (state === 'draft' && (saved.approval?.decision === 'returned' || (canEdit && !canSend)))) && (
        <div className={cn('mb-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-[13px]', state === 'pending' || saved.approval?.decision === 'returned' ? 'border-amber-300/70 bg-amber-50 text-amber-950' : 'border-line bg-white text-ink-soft')}>
          {state === 'pending' ? <Hourglass className="mt-0.5 h-4 w-4 shrink-0" /> : state === 'approved' ? <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> : saved.approval?.decision === 'returned' ? <CornerUpLeft className="mt-0.5 h-4 w-4 shrink-0" /> : <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted" />}
          <div className="min-w-0 space-y-0.5">
            {state === 'pending' && (
              <>
                <div className="font-semibold">
                  {t('b_pending')}
                  {saved.owner && <span className="font-normal"> · {t('b_pendingBy', { name: staffName(saved.owner) })}</span>}
                </div>
                {saved.requestNote && <p className="whitespace-pre-line">„{saved.requestNote}“</p>}
              </>
            )}
            {state === 'approved' && saved.approval && (
              <>
                <div className="font-semibold text-ink">{t('b_approved', { name: staffName(saved.approval.by), date: date(saved.approval.at, lang) })}</div>
                {saved.approval.note && <p className="whitespace-pre-line">„{saved.approval.note}“</p>}
              </>
            )}
            {state === 'draft' && saved.approval?.decision === 'returned' && (
              <>
                <div className="font-semibold">{t('b_returned', { name: staffName(saved.approval.by), date: date(saved.approval.at, lang) })}</div>
                {saved.approval.note && <p className="whitespace-pre-line">„{saved.approval.note}“</p>}
              </>
            )}
            {state === 'draft' && saved.approval?.decision !== 'returned' && <div>{needsApproval ? t('needApproval') : t('directOk', { max: maxPct })}</div>}
            {(state === 'pending' || state === 'draft') && overLimit && <div className="font-semibold">{t('b_discount', { n: biggest, max: maxPct })}</div>}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-5">
        <div className="min-w-0 space-y-4">
          {/* Lines */}
          <Card
            padded={false}
            title={t('lines')}
            actions={
              !locked && (
                <>
                  <span title={!isNew && dirty ? t('saveFirst') : undefined}>
                    <Button variant="primary" shape="rounded" size="xs" icon={<Box className="h-3.5 w-3.5" />} disabled={!isNew && dirty} onClick={() => open3d()}>
                      {t('configure3d')}
                    </Button>
                  </span>
                  <Button variant="outline" shape="rounded" size="xs" icon={<PackagePlus className="h-3.5 w-3.5" />} onClick={() => setPicker(true)}>
                    {t('fromCatalog')}
                  </Button>
                  <Button variant="outline" shape="rounded" size="xs" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setDraft((d) => ({ ...d, lines: [...d.lines, { title: '', qty: 1, price: 0 }] }))}>
                    <span className="max-sm:hidden">{t('addCustom')}</span>
                  </Button>
                </>
              )
            }
          >
            {draft.lines.length === 0 ? (
              <p className={cn('px-5 py-8 text-center text-[13px]', errors.lines ? 'font-semibold text-red-700' : 'text-muted')}>{errors.lines ?? t('linesEmpty')}</p>
            ) : (
              <>
                <div className="hidden grid-cols-[minmax(0,1fr)_92px_120px_110px_32px] gap-3 border-b border-line bg-canvas/60 px-5 py-2 text-[12.5px] font-semibold text-muted md:grid">
                  <span>{t('col_item')}</span>
                  <span className="text-right">{t('col_qty')}</span>
                  <span className="text-right">{t('col_price')}</span>
                  <span className="text-right">{t('col_total')}</span>
                  <span />
                </div>
                <ul className="divide-y divide-line/70">
                  {draft.lines.map((line, i) => {
                    const p = line.productId ? productById.get(line.productId) : undefined;
                    const cfg = line.config;
                    const disc = lineDiscount(line);
                    return (
                      <li key={i} className="grid grid-cols-[minmax(0,1fr)_32px] items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5 md:grid-cols-[minmax(0,1fr)_92px_120px_110px_32px]">
                        <div className="flex min-w-0 items-center gap-3">
                          {cfg?.image ? <Thumb src={cfg.image} className="h-10 w-[54px] rounded-md" /> : p ? <Thumb src={p.images[0]} className="h-10 w-10 rounded-md" /> : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-dashed border-ink/20 text-muted"><FileText className="h-4 w-4" /></span>}
                          <div className="min-w-0 flex-1">
                            {locked ? (
                              <div className="truncate text-[13.5px] font-semibold text-ink">{line.title}</div>
                            ) : (
                              <input
                                value={line.title}
                                onChange={(e) => setLine(i, { title: e.target.value })}
                                placeholder={t('itemPh')}
                                className="h-8 w-full rounded-md border border-transparent bg-transparent px-1.5 text-[13.5px] font-semibold text-ink outline-none transition-colors hover:border-line focus:border-ink/40 focus:bg-white"
                              />
                            )}
                            <div className="truncate px-1.5 text-[12px] text-muted">{p ? <span className="font-mono">{p.sku}</span> : t('custom')}{p && ` · ${unitLabel(p.unit, lang)}`}</div>
                          </div>
                        </div>
                        <button type="button" onClick={() => removeLine(i)} disabled={locked} className="order-2 grid h-8 w-8 place-items-center justify-self-end rounded-md text-muted transition-colors hover:bg-ink/[0.06] hover:text-ink disabled:invisible md:order-none md:col-start-5 md:row-start-1" aria-label={t('remove')} title={t('remove')}>
                          <X className="h-4 w-4" />
                        </button>
                        <div className="order-3 col-span-2 grid grid-cols-3 gap-2 md:order-none md:col-span-3 md:col-start-2 md:row-start-1 md:grid-cols-[92px_120px_110px] md:gap-3">
                          <NumField label={t('col_qty')} value={line.qty} onChange={(v) => setLine(i, { qty: v })} locked={locked} step="1" suffix={p ? unitLabel(p.unit, lang) : undefined} />
                          <NumField label={t('col_price')} value={line.price} onChange={(v) => setLine(i, { price: v })} locked={locked} step="0.01" suffix="€" />
                          <div className="flex flex-col items-end justify-center">
                            <span className="text-[11px] text-muted md:hidden">{t('col_total')}</span>
                            <span className="text-[13.5px] font-semibold tabular-nums text-ink">{money(round2(line.qty * line.price), lang)}</span>
                          </div>
                        </div>
                        {cfg && (
                          <div className="order-last col-span-full md:pl-[66px]">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
                              <span>{t('formulaPrice', { price: money(cfg.listPrice, lang) })}</span>
                              {disc > 0 && <span className={cn('font-semibold', disc > maxPct ? 'text-amber-800' : 'text-ink-soft')}>{t('discountPct', { n: disc })}</span>}
                              {!locked && (
                                <button type="button" onClick={() => open3d(i)} disabled={dirty} title={dirty ? t('saveFirst') : undefined} className="inline-flex items-center gap-1 font-semibold text-ink-soft underline decoration-ink/20 underline-offset-2 hover:text-ink disabled:opacity-50">
                                  <Box className="h-3.5 w-3.5" /> {t('open3d')}
                                </button>
                              )}
                            </div>
                            <details className="group mt-1.5">
                              <summary className="cursor-pointer text-[12px] font-semibold text-ink-soft hover:text-ink">{t('details')}</summary>
                              <div className="mt-2 grid gap-3 rounded-lg bg-canvas/60 p-3 text-[12.5px] sm:grid-cols-2">
                                <dl className="space-y-1">
                                  <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted">{t('configuration')}</div>
                                  {cfg.summary.map(([k, v]) => (
                                    <div key={k} className="flex justify-between gap-3">
                                      <dt className="text-muted">{k}</dt>
                                      <dd className="text-right text-ink">{v}</dd>
                                    </div>
                                  ))}
                                </dl>
                                <dl className="space-y-1">
                                  <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted">{t('calculation')}</div>
                                  {cfg.breakdown.map((b, k) => (
                                    <div key={k} className="flex justify-between gap-3">
                                      <dt className="min-w-0 text-muted">
                                        {b.label}
                                        {b.detail && <span className="ml-1 opacity-70">({b.detail})</span>}
                                      </dt>
                                      <dd className="shrink-0 tabular-nums text-ink">{money(b.amount, lang)}</dd>
                                    </div>
                                  ))}
                                  <div className="flex justify-between gap-3 border-t border-line pt-1 font-semibold text-ink">
                                    <dt>{t('total')}</dt>
                                    <dd className="tabular-nums">{money(cfg.listPrice, lang)}</dd>
                                  </div>
                                </dl>
                              </div>
                            </details>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {errors.lines && <p className="px-5 pb-1 pt-2 text-[12.5px] font-semibold text-red-700">{errors.lines}</p>}
              </>
            )}
            <dl className="space-y-1 border-t border-line bg-canvas/30 px-5 py-3.5 text-[13px]">
              <div className="flex justify-between text-muted">
                <dt>{t('subtotal')}</dt>
                <dd className="tabular-nums">{money(totals.net, lang)}</dd>
              </div>
              <div className="flex justify-between text-muted">
                <dt>{t('vat', { rate: settings.vatRate })}</dt>
                <dd className="tabular-nums">{money(totals.vat, lang)}</dd>
              </div>
              <div className="flex justify-between pt-1 text-[15px] font-bold text-ink">
                <dt>{t('total')}</dt>
                <dd className="tabular-nums">{money(totals.total, lang)}</dd>
              </div>
            </dl>
          </Card>

          {/* Terms */}
          <Card title={t('terms')} description={t('termsHint')}>
            {locked ? (
              <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-ink">{l(draft.terms) || '—'}</p>
            ) : (
              <L10nInput value={draft.terms ?? { de: '', sq: '', en: '' }} onChange={(terms) => patch({ terms })} multiline rows={3} />
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          {/* Customer */}
          <Card title={t('customer')}>
            <div className="space-y-3">
              <CInput label={t('company')} value={draft.customer.company} onChange={(e) => setCustomer('company', e.target.value)} disabled={locked} placeholder="d.o.o." />
              <CInput label={t('name')} required value={draft.customer.name} onChange={(e) => setCustomer('name', e.target.value)} disabled={locked} error={errors.name} />
              <CInput label={t('email')} type="email" value={draft.customer.email} onChange={(e) => setCustomer('email', e.target.value)} disabled={locked} error={errors.email} />
              <CInput label={t('phone')} type="tel" value={draft.customer.phone} onChange={(e) => setCustomer('phone', e.target.value)} disabled={locked} />
              {inquiry && (
                <Link to={`/admin/kontakti?id=${inquiry.id}`} className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-ink-soft underline decoration-ink/20 underline-offset-2 hover:text-ink">
                  {t('fromInquiry', { name: inquiry.name })} <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </Card>

          {/* Validity, version, owner */}
          <Card title={t('validity')}>
            <div className="space-y-3.5">
              <div>
                <CInput label={t('validUntil')} type="date" value={draft.validUntil.slice(0, 10)} onChange={(e) => e.target.value && patch({ validUntil: e.target.value })} disabled={locked} />
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {!locked && (
                    <>
                      <Chip onClick={() => patch({ validUntil: isoDayFromNow(14) })}>{t('plus14')}</Chip>
                      <Chip onClick={() => patch({ validUntil: isoDayFromNow(30) })}>{t('plus30')}</Chip>
                    </>
                  )}
                  <span className={cn('ml-auto text-[12px]', left < 0 ? 'font-semibold text-amber-800' : 'text-muted')}>{left < 0 ? t('expired') : left === 0 ? t('lastDay') : t('daysLeft', { n: left })}</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg bg-canvas/60 px-3 py-2.5">
                <div>
                  <div className="text-[12.5px] font-semibold text-ink-soft">{t('version')}</div>
                  <div className="text-[11.5px] text-muted">{t('versionHint')}</div>
                </div>
                <span className="text-[18px] font-bold tabular-nums text-ink">
                  v{isNew ? 1 : contentDirty && saved ? saved.version + 1 : draft.version}
                </span>
              </div>
              <CSelect label={t('owner')} value={draft.owner ?? ''} onChange={(e) => patch({ owner: e.target.value || undefined })} disabled={!canEdit || !canSend || saved?.status === 'converted'}>
                {owners.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </CSelect>
            </div>
          </Card>

          {/* History */}
          {!isNew && (
            <Card title={t('history')}>
              {shown.length === 0 ? (
                <p className="text-[13px] text-muted">{t('historyEmpty')}</p>
              ) : (
                <ol className="space-y-3">
                  {shown.slice(0, 8).map((a) => (
                    <li key={a.id} className="flex gap-2.5">
                      <StaffAvatar name={staffName(a.actor)} size="xs" className="mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-ink">
                          {hLabel(a.action)}
                          {a.action === 'status' && statusDetail(a.detail) && `: ${statusDetail(a.detail)}`}
                          {a.action === 'send' && a.detail && <span className="text-muted"> · {a.detail.split(' ').pop()}</span>}
                          {a.action === 'convert' && a.detail && <span className="text-muted"> · {a.detail.split('→').pop()?.trim()}</span>}
                        </div>
                        <div className="text-[12px] text-muted">
                          {dateTime(a.at, lang)} · {staffName(a.actor)}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          )}

          {!isNew && saved?.status === 'draft' && can('quotes', 'delete') && (
            <button type="button" onClick={remove} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-semibold text-red-700 transition-colors hover:bg-red-50">
              <Trash2 className="h-3.5 w-3.5" /> {t('delete')}
            </button>
          )}
        </div>
      </div>

      <SaveBar dirty={dirty} onSave={save} onDiscard={discard} />
      {saved && <SendQuote quote={saved} open={sendOpen} onClose={() => setSendOpen(false)} onSent={sent} />}
      <ProductPicker
        open={picker}
        onClose={() => setPicker(false)}
        onPick={(p) => {
          setDraft((d) => ({ ...d, lines: [...d.lines, { productId: p.id, title: l(p.name), qty: 1, price: basePrice(p) }] }));
          setErrors((e) => ({ ...e, lines: '' }));
          setPicker(false);
        }}
      />
    </div>
  );
}

function ActionBtn({ primary, disabled, title, icon, onClick, children }: { primary?: boolean; disabled?: boolean; title?: string; icon: ReactNode; onClick: () => void; children: ReactNode }) {
  return (
    <span title={title}>
      <Button variant={primary ? 'primary' : 'outline'} shape="rounded" size="sm" icon={icon} disabled={disabled} onClick={onClick}>
        {children}
      </Button>
    </span>
  );
}

function NumField({ label, value, onChange, locked, step, suffix }: { label: string; value: number; onChange: (v: number) => void; locked: boolean; step: string; suffix?: string }) {
  return (
    <label className="flex min-w-0 flex-col items-end">
      <span className="text-[11px] text-muted md:hidden">{label}</span>
      {locked ? (
        <span className="text-[13.5px] tabular-nums text-ink">
          {value} {suffix}
        </span>
      ) : (
        <span className="relative w-full">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step={step}
            value={Number.isFinite(value) ? value : 0}
            onChange={(e) => onChange(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
            aria-label={label}
            className={cn('h-8 w-full rounded-md border border-line bg-white pl-2 text-right text-[13.5px] tabular-nums text-ink outline-none transition-colors focus:border-ink/40 focus:ring-4 focus:ring-ink/5', suffix ? 'pr-8' : 'pr-2')}
          />
          {suffix && <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11.5px] text-muted">{suffix}</span>}
        </span>
      )}
    </label>
  );
}
