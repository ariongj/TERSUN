import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Banknote, ChevronDown, CreditCard, Info, Landmark, Lock, ShieldCheck, ShoppingBag, Sparkles, Store, Truck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input, RadioCard, Select, Switch, Textarea } from '@/components/ui/Field';
import { Accent } from '@/components/ui/misc';
import { defineDict, useDict, useL, useLang } from '@/i18n';
import { common } from '@/i18n/common';
import { sendOrder } from '@/store/webApi';
import { SERVER_MODE } from '@/lib/sync/api';
import { useUi } from '@/store/ui';
import { useCart, useSettings } from '@/store/hooks';
import { allCities, zoneForCity } from '@/lib/pricing';
import { money } from '@/lib/format';
import type { Customer, DeliveryMethod, Lang, PaymentMethod } from '@/lib/types';
import { cn } from '@/lib/utils';
import { usePageTitle } from '@/site/layout/SiteLayout';
import { CheckoutSteps, CompactLine, CouponBox, TotalsRows, TrustNotes, useItemsLabel, useTotalsView } from '@/site/components/checkout/parts';
import { PaymentSim } from '@/site/components/checkout/PaymentSim';
import { ck } from '@/site/components/checkout/dict';

const T = defineDict({
  de: {
    pageTitle: 'Kasse',
    title: 'Bestellung *abschließen*',
    subtitle: 'Nur noch wenige Angaben — Sie erhalten sofort eine Bestätigung, und ein Berater ruft Sie innerhalb von 2 Stunden an.',
    backToCart: 'Zurück zum Warenkorb',
    secure: 'Sicherer Checkout',
    s1: 'Kontakt & Adresse',
    s1d: 'An diese Angaben senden wir die Bestätigung und stimmen die Lieferung mit Ihnen ab.',
    s2: 'Lieferart',
    s2d: 'Wir liefern und montieren in Kosovo, Europa und den USA.',
    s3: 'Zahlungsart',
    s3d: 'Bezahlen Sie, wie es Ihnen passt — ohne versteckte Kosten.',
    demoFill: 'Mit Demodaten ausfüllen',
    firstName: 'Vorname',
    lastName: 'Nachname',
    phone: 'Telefon',
    phoneHint: 'Wir rufen Sie zur Bestätigung der Bestellung an.',
    email: 'E-Mail',
    emailHint: 'Hierhin senden wir Ihre Bestellbestätigung.',
    emailPh: 'name@beispiel.de',
    city: 'Ort',
    chooseCity: 'Ort auswählen',
    address: 'Adresse',
    addressPh: 'Straße und Hausnummer, Etage, Wohnung',
    addressOptional: 'Optional bei Abholung im Showroom.',
    asCompany: 'Ich kaufe als Firma',
    asCompanyHint: 'Die Rechnung wird auf Ihre Firma ausgestellt, mit Steuernummer.',
    company: 'Firmenname',
    pib: 'Steuernummer / USt-IdNr.',
    pibPh: 'z. B. DE123456789',
    note: 'Anmerkung',
    optional: 'optional',
    notePh: 'Z. B. Etage, Gegensprechanlage oder die beste Zeit für einen Anruf…',
    err_required: 'Pflichtfeld',
    err_phone: 'Bitte geben Sie eine gültige Telefonnummer ein',
    err_email: 'Bitte geben Sie eine gültige E-Mail-Adresse ein',
    err_city: 'Bitte wählen Sie einen Ort',
    err_pib: 'Bitte geben Sie eine gültige Steuernummer ein',
    err_terms: 'Bitte akzeptieren Sie die Verkaufsbedingungen',
    fixErrors: 'Bitte prüfen Sie die markierten Felder',
    deliveryDays: 'Lieferung in {days} Werktagen',
    deliveryChooseCity: 'Wählen Sie einen Ort für den genauen Preis und die Lieferzeit',
    freeThreshold: 'Kostenlos bei Bestellungen über {amount}',
    freeInstallation: 'Kostenlos bei gebuchter Montage',
    pickupNote: 'Für die Montage benötigen wir eine Adresse — bitte tragen Sie sie bei den Kontaktdaten ein.',
    codDesc: 'Sie zahlen beim Kurier oder im Showroom — bar oder mit Karte.',
    bankDesc: 'Die Zahlungsdaten (Bank, Kontonummer und Verwendungszweck) erhalten Sie mit der Bestellbestätigung.',
    cardDesc: 'Visa, Mastercard oder Maestro — auf der sicheren Seite der Bank.',
    cardPanelTitle: 'Kartendaten geben Sie nur bei der Bank ein',
    cardPanelText: 'Nach der Bestätigung öffnet sich die sichere Seite der Bank (3-D Secure). TERSUN sieht oder speichert Ihre Kartendaten zu keinem Zeitpunkt.',
    termsPre: 'Ich akzeptiere die ',
    termsLink: 'Verkaufsbedingungen',
    termsDesc: 'Wir verwenden Ihre Daten ausschließlich zur Bearbeitung, Lieferung und Montage Ihrer Bestellung.',
    placeOrder: 'Bestellung bestätigen',
    orderFailed: 'Die Bestellung konnte nicht gesendet werden — bitte prüfen Sie die Verbindung und versuchen Sie es erneut.',
    payNow: '{amount} bezahlen',
    afterNote: 'Die Bestellbestätigung senden wir Ihnen sofort per E-Mail.',
    yourOrder: 'Ihre Bestellung',
    edit: 'Bearbeiten',
    showSummary: 'Bestellübersicht anzeigen',
    hideSummary: 'Bestellübersicht ausblenden',
  },
  sq: {
    pageTitle: 'Pagesa',
    title: 'Përfundimi i *blerjes*',
    subtitle: 'Edhe pak të dhëna — konfirmimin e merrni menjëherë, ndërsa këshilltari ju telefonon brenda 2 orëve.',
    backToCart: 'Kthehu te shporta',
    secure: 'Blerje e sigurt',
    s1: 'Kontakti dhe adresa',
    s1d: 'Në këto të dhëna dërgojmë konfirmimin dhe caktojmë dërgesën.',
    s2: 'Mënyra e marrjes',
    s2d: 'Dërgojmë dhe montojmë në Kosovë, Evropë dhe SHBA.',
    s3: 'Mënyra e pagesës',
    s3d: 'Paguani si ju përshtatet — pa kosto të fshehura.',
    demoFill: 'Plotëso me të dhëna demo',
    firstName: 'Emri',
    lastName: 'Mbiemri',
    phone: 'Telefoni',
    phoneHint: 'Ju telefonojmë për konfirmimin e porosisë.',
    email: 'E-mail',
    emailHint: 'Këtu vjen konfirmimi i porosisë.',
    emailPh: 'emri@shembull.com',
    city: 'Qyteti',
    chooseCity: 'Zgjidhni qytetin',
    address: 'Adresa',
    addressPh: 'Rruga dhe numri, kati, banesa',
    addressOptional: 'Opsionale për marrje në sallon.',
    asCompany: 'Blej si kompani',
    asCompanyHint: 'Fatura lëshohet në emër të kompanisë, me numrin tatimor.',
    company: 'Emri i kompanisë',
    pib: 'Numri tatimor (NUI)',
    pibPh: 'p.sh. 811234567',
    note: 'Shënim',
    optional: 'opsionale',
    notePh: 'P.sh. kati, interfoni ose koha më e mirë për t’ju telefonuar…',
    err_required: 'Fushë e detyrueshme',
    err_phone: 'Shkruani një numër telefoni të saktë',
    err_email: 'Shkruani një adresë e-maili të saktë',
    err_city: 'Zgjidhni qytetin',
    err_pib: 'Shkruani një numër tatimor të vlefshëm',
    err_terms: 'Duhet të pranoni kushtet e blerjes',
    fixErrors: 'Kontrolloni fushat e shënuara',
    deliveryDays: 'Dorëzim për {days} ditë pune',
    deliveryChooseCity: 'Zgjidhni qytetin për çmimin dhe afatin e saktë',
    freeThreshold: 'Falas për porosi mbi {amount}',
    freeInstallation: 'Falas me montimin e porositur',
    pickupNote: 'Për montimin na duhet adresa — shkruajeni te të dhënat e kontaktit.',
    codDesc: 'Paguani korrierit ose në sallon — me para në dorë ose me kartelë.',
    bankDesc: 'Të dhënat për pagesë (banka, llogaria dhe referenca) i merrni bashkë me konfirmimin e porosisë.',
    cardDesc: 'Visa, Mastercard ose Maestro — në faqen e mbrojtur të bankës.',
    cardPanelTitle: 'Të dhënat e kartelës i shkruani vetëm te banka',
    cardPanelText: 'Pas konfirmimit hapet faqja e mbrojtur e bankës (3-D Secure). TERSUN nuk i sheh dhe nuk i ruan kurrë të dhënat e kartelës suaj.',
    termsPre: 'Pranoj ',
    termsLink: 'kushtet e blerjes',
    termsDesc: 'Të dhënat tuaja i përdorim vetëm për përpunimin e porosisë, dërgesën dhe montimin.',
    placeOrder: 'Konfirmo porosinë',
    orderFailed: 'Porosia nuk u dërgua — kontrolloni lidhjen dhe provoni përsëri.',
    payNow: 'Paguaj {amount}',
    afterNote: 'Konfirmimin e porosisë e dërgojmë menjëherë në e-mailin tuaj.',
    yourOrder: 'Porosia juaj',
    edit: 'Ndrysho',
    showSummary: 'Shfaq përmbledhjen e porosisë',
    hideSummary: 'Fshih përmbledhjen e porosisë',
  },
  en: {
    pageTitle: 'Checkout',
    title: 'Complete your *order*',
    subtitle: 'Just a few details — you get a confirmation right away and an advisor calls you within 2 hours.',
    backToCart: 'Back to cart',
    secure: 'Secure checkout',
    s1: 'Contact & address',
    s1d: 'We send the confirmation here and arrange delivery with you.',
    s2: 'Delivery method',
    s2d: 'We deliver and install across Kosovo, Europe and the USA.',
    s3: 'Payment method',
    s3d: 'Pay the way that suits you — no hidden costs.',
    demoFill: 'Fill with demo details',
    firstName: 'First name',
    lastName: 'Last name',
    phone: 'Phone',
    phoneHint: 'We’ll call you to confirm the order.',
    email: 'E-mail',
    emailHint: 'Your order confirmation goes here.',
    emailPh: 'name@example.com',
    city: 'City',
    chooseCity: 'Choose a city',
    address: 'Address',
    addressPh: 'Street and number, floor, apartment',
    addressOptional: 'Optional for showroom pickup.',
    asCompany: 'Buying as a company',
    asCompanyHint: 'Invoice issued to your company, with tax ID.',
    company: 'Company name',
    pib: 'Tax ID / VAT no.',
    pibPh: 'e.g. DE123456789',
    note: 'Note',
    optional: 'optional',
    notePh: 'E.g. floor, intercom or the best time to call…',
    err_required: 'Required',
    err_phone: 'Enter a valid phone number',
    err_email: 'Enter a valid e-mail address',
    err_city: 'Choose a city',
    err_pib: 'Enter a valid tax ID',
    err_terms: 'Please accept the terms of sale',
    fixErrors: 'Please check the highlighted fields',
    deliveryDays: 'Delivered in {days} working days',
    deliveryChooseCity: 'Choose a city for the exact price and delivery time',
    freeThreshold: 'Free on orders over {amount}',
    freeInstallation: 'Free with installation booked',
    pickupNote: 'We need an address for the installation — please add it under contact details.',
    codDesc: 'Pay the courier or at the showroom — cash or card.',
    bankDesc: 'Bank details (bank, account number and reference) come with your order confirmation.',
    cardDesc: 'Visa, Mastercard or Maestro — on the bank’s secure page.',
    cardPanelTitle: 'Card details are entered only at the bank',
    cardPanelText: 'After you confirm, the bank’s secure page (3-D Secure) opens. TERSUN never sees or stores your card details.',
    termsPre: 'I accept the ',
    termsLink: 'terms of sale',
    termsDesc: 'We use your details only to process, deliver and install your order.',
    placeOrder: 'Place order',
    orderFailed: 'The order could not be sent — check your connection and try again.',
    payNow: 'Pay {amount}',
    afterNote: 'We e-mail your order confirmation right away.',
    yourOrder: 'Your order',
    edit: 'Edit',
    showSummary: 'Show order summary',
    hideSummary: 'Hide order summary',
  },
});

/* ------------------------------------------------------------------ */
/* Form model                                                          */
/* ------------------------------------------------------------------ */
interface FormState {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  isCompany: boolean;
  company: string;
  pib: string;
  note: string;
}
type TextKey = Exclude<keyof FormState, 'isCompany'>;
type FieldKey = 'firstName' | 'lastName' | 'phone' | 'email' | 'city' | 'address' | 'company' | 'pib' | 'terms';
const FIELD_ORDER: FieldKey[] = ['firstName', 'lastName', 'phone', 'email', 'city', 'address', 'company', 'pib', 'terms'];
const CONTACT_FIELDS: FieldKey[] = FIELD_ORDER.filter((k) => k !== 'terms');

const EMPTY: FormState = { firstName: '', lastName: '', phone: '', email: '', city: '', address: '', isCompany: false, company: '', pib: '', note: '' };

const DEMO: Record<Lang, Omit<FormState, 'isCompany' | 'company' | 'pib' | 'note'>> = {
  de: { firstName: 'Lukas', lastName: 'Becker', phone: '+49 151 2345 6780', email: 'lukas.becker@example.com', city: 'München', address: 'Isartalstraße 24' },
  sq: { firstName: 'Arben', lastName: 'Krasniqi', phone: '+383 44 412 337', email: 'arben.krasniqi@example.com', city: 'Prishtina', address: 'Rr. Nëna Terezë 12' },
  en: { firstName: 'Emma', lastName: 'Carter', phone: '+43 660 555 0148', email: 'emma.carter@example.com', city: 'Wien', address: 'Mariahilfer Straße 88' },
};

const DRAFT_KEY = 'tersun-checkout-draft';
interface Draft {
  form: FormState;
  delivery: DeliveryMethod;
  payment: PaymentMethod;
}
function loadDraft(): Partial<Draft> {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Partial<Draft>) : {};
  } catch {
    return {};
  }
}
function saveDraft(d: Draft | null) {
  try {
    if (d) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    else sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    /* storage unavailable — draft is a convenience only */
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */
function Section({ n, title, desc, action, children }: { n: number; title: string; desc?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-line sm:p-7">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="flex items-start gap-3.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-[13px] font-bold text-paper">{n}</span>
          <div className="min-w-0 pt-0.5">
            <h2 className="text-[18px] font-bold leading-tight text-ink">{title}</h2>
            {desc && <p className="mt-1 text-[13.5px] leading-snug text-muted">{desc}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function CardBrands() {
  return (
    <div className="flex items-center gap-1.5" aria-hidden>
      <span className="grid h-7 place-items-center rounded-md bg-white px-2 text-[12px] font-black italic tracking-tight text-[#1a1f71] ring-1 ring-line">VISA</span>
      <span className="flex h-7 items-center rounded-md bg-white px-2 ring-1 ring-line">
        <span className="h-4 w-4 rounded-full bg-[#eb001b]" />
        <span className="-ml-1.5 h-4 w-4 rounded-full bg-[#f79e1b]/90" />
      </span>
      <span className="flex h-7 items-center rounded-md bg-white px-2 ring-1 ring-line">
        <span className="h-4 w-4 rounded-full bg-[#0099df]" />
        <span className="-ml-1.5 h-4 w-4 rounded-full bg-[#eb001b]/90" />
      </span>
    </div>
  );
}

const reveal = {
  initial: { height: 0, opacity: 0 },
  animate: { height: 'auto', opacity: 1 },
  exit: { height: 0, opacity: 0 },
  transition: { duration: 0.32, ease: [0.16, 1, 0.3, 1] as const },
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function Checkout() {
  const t = useDict(T);
  const tk = useDict(ck);
  const tc = useDict(common);
  const l = useL();
  const lang = useLang();
  const items = useItemsLabel();
  const navigate = useNavigate();
  const settings = useSettings();
  const cart = useUi((s) => s.cart);
  const codes = useUi((s) => s.codes);
  const clearCart = useUi((s) => s.clearCart);
  usePageTitle(t('pageTitle'));

  const cities = useMemo(() => allCities(settings), [settings]);
  const methods = useMemo(() => {
    const m = (['cod', 'bank', 'card'] as const).filter((k) => settings.payments[k]);
    return m.length ? m : (['cod'] as PaymentMethod[]);
  }, [settings.payments]);

  const [draft] = useState(loadDraft);
  const [form, setForm] = useState<FormState>(() => ({ ...EMPTY, ...draft.form }));
  const [delivery, setDelivery] = useState<DeliveryMethod>(draft.delivery ?? 'delivery');
  const [payment, setPayment] = useState<PaymentMethod>(() => (draft.payment && methods.includes(draft.payment) ? draft.payment : methods[0]));
  const [terms, setTerms] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'processing' | 'approved'>('idle');
  const [summaryOpen, setSummaryOpen] = useState(false);
  const placed = useRef(false);
  const timers = useRef<number[]>([]);

  const city = form.city || undefined;
  const who = useMemo(() => ({ email: form.email, phone: form.phone }), [form.email, form.phone]);
  const totals = useCart({ delivery, city, customer: who });
  const homeTotals = useCart({ delivery: 'delivery', city, customer: who });
  const view = useTotalsView(totals, { showEstimateHint: true });
  const zone = zoneForCity(settings, form.city);

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);
  useEffect(() => {
    if (!placed.current) saveDraft({ form, delivery, payment });
  }, [form, delivery, payment]);
  // keep the chosen method valid if the CMS switches one off
  useEffect(() => {
    if (!methods.includes(payment)) setPayment(methods[0]);
  }, [methods, payment]);

  const addressRequired = delivery === 'delivery' || totals.hasInstallation;

  const errors = useMemo(() => {
    const e: Partial<Record<FieldKey, string>> = {};
    if (!form.firstName.trim()) e.firstName = t('err_required');
    if (!form.lastName.trim()) e.lastName = t('err_required');
    if (!form.phone.trim()) e.phone = t('err_required');
    else if (form.phone.replace(/\D/g, '').length < 8) e.phone = t('err_phone');
    if (!form.email.trim()) e.email = t('err_required');
    else if (!EMAIL_RE.test(form.email.trim())) e.email = t('err_email');
    // a showroom pickup needs no delivery city (a shopper from anywhere can collect)
    if (!form.city && addressRequired) e.city = t('err_city');
    if (addressRequired && !form.address.trim()) e.address = t('err_required');
    if (form.isCompany) {
      if (!form.company.trim()) e.company = t('err_required');
      if (!/^[A-Z0-9-]{5,15}$/i.test(form.pib.replace(/[\s.]/g, ''))) e.pib = form.pib.trim() ? t('err_pib') : t('err_required');
    }
    if (!terms) e.terms = t('err_terms');
    return e;
  }, [form, terms, addressRequired, t]);

  const err = (k: FieldKey) => (submitted || touched[k] ? errors[k] : undefined);
  const touch = (k: FieldKey) => () => setTouched((s) => (s[k] ? s : { ...s, [k]: true }));
  const set = (k: TextKey) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const contactDone = CONTACT_FIELDS.every((k) => !errors[k]);
  const step = phase === 'approved' ? 3 : contactDone ? 2 : 1;

  const fillDemo = () => {
    const d = DEMO[lang];
    setForm((f) => ({ ...f, ...d, city: cities.includes(d.city) ? d.city : (cities[0] ?? '') }));
    setTouched({});
  };

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const finish = async () => {
    const customer: Customer = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      city: form.city,
      address: form.address.trim(),
      ...(form.isCompany ? { company: form.company.trim(), pib: form.pib.replace(/\s/g, '') } : {}),
      ...(form.note.trim() ? { note: form.note.trim() } : {}),
    };
    try {
      const order = await sendOrder({ customer, items: cart, delivery, payment, codes, lang });
      placed.current = true;
      saveDraft(null);
      clearCart();
      navigate('/order/' + order.id);
    } catch {
      setPhase('idle');
      setBusy(false);
      toast.error(t('orderFailed'));
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setSubmitted(true);
    const first = FIELD_ORDER.find((k) => errors[k]);
    if (first) {
      const el = document.getElementById('f-' + first);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      later(() => el?.focus({ preventScroll: true }), 450);
      toast.error(t('fixErrors'));
      return;
    }
    setBusy(true);
    if (payment === 'card' && !SERVER_MODE) {
      setPhase('processing');
      later(() => setPhase('approved'), 1800);
      later(() => void finish(), 2900);
    } else {
      later(() => void finish(), 750);
    }
  };

  if (!totals.lines.length) {
    return placed.current ? <div className="min-h-[60vh]" /> : <Navigate to="/cart" replace />;
  }

  /* ---------- delivery card copy ---------- */
  const fees = settings.shippingZones.map((z) => z.fee);
  const minFee = fees.length ? Math.min(...fees) : 0;
  const maxFee = fees.length ? Math.max(...fees) : 0;
  const homeFree = homeTotals.freeShippingReason;
  const homeAside =
    homeFree || (zone && zone.fee === 0) ? (
      <span className="text-emerald-700">{tk('free')}</span>
    ) : zone ? (
      <span className="tabular-nums">{money(zone.fee, lang)}</span>
    ) : (
      // city not chosen yet: the range across zones (free in Kosovo … the farthest zone)
      <span className="tabular-nums">{minFee === maxFee ? money(minFee, lang, { decimals: false }) : tk('deliveryRange', { min: money(minFee, lang, { decimals: false }), max: money(maxFee, lang, { decimals: false }) })}</span>
    );
  const homeDesc = [
    homeFree === 'installation'
      ? t('freeInstallation')
      : homeFree === 'threshold'
        ? t('freeThreshold', { amount: money(homeTotals.freeShippingThreshold ?? settings.freeShippingThreshold, lang, { decimals: false }) })
        : homeFree === 'code'
          ? tk('free_code', { code: homeTotals.applied.find((a) => a.kind === 'shipping')?.code ?? '' })
          : null,
    zone ? t('deliveryDays', { days: zone.days }) : !homeFree ? t('deliveryChooseCity') : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const payIcon = { cod: Banknote, bank: Landmark, card: CreditCard } as const;
  const payDesc = { cod: t('codDesc'), bank: t('bankDesc'), card: t('cardDesc') } as const;
  const submitLabel = payment === 'card' ? t('payNow', { amount: money(totals.total, lang) }) : t('placeOrder');

  const summaryLines = (
    <div className="divide-y divide-line">
      {totals.lines.map((line) => (
        <CompactLine key={line.item.key} line={line} />
      ))}
    </div>
  );

  return (
    <div className="pb-4">
      {/* Checkout bar */}
      <div className="border-b border-line bg-white/55">
        <div className="container-x flex h-[60px] items-center justify-between gap-4">
          <Link to="/cart" className="group hidden items-center gap-2 text-[13.5px] font-semibold text-ink-soft hover:text-ink md:inline-flex">
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
            {t('backToCart')}
          </Link>
          <CheckoutSteps current={step} className="mx-auto md:mx-0" />
          <span className="hidden items-center gap-1.5 text-[13px] font-semibold text-emerald-700 md:inline-flex">
            <Lock className="h-3.5 w-3.5" />
            {t('secure')}
          </span>
        </div>
      </div>

      <div className="container-x pt-8 sm:pt-12">
        <div className="max-w-2xl">
          <h1 className="display text-[38px] leading-[1.04] text-ink sm:text-[52px]">
            <Accent text={t('title')} />
          </h1>
          <p className="mt-3 text-[15.5px] leading-relaxed text-muted">{t('subtitle')}</p>
        </div>

        {/* Mobile summary toggle */}
        <div className="mt-6 overflow-hidden rounded-2xl bg-white ring-1 ring-line lg:hidden">
          <button type="button" onClick={() => setSummaryOpen((o) => !o)} className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left" aria-expanded={summaryOpen}>
            <span className="flex min-w-0 items-center gap-2.5 text-[13.5px] font-semibold text-ink">
              <ShoppingBag className="h-4 w-4 shrink-0 text-brand-600" />
              <span className="truncate">{summaryOpen ? t('hideSummary') : t('showSummary')}</span>
              <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted transition-transform duration-300', summaryOpen && 'rotate-180')} />
            </span>
            <span className="shrink-0 text-[15px] font-bold tabular-nums text-ink">{money(totals.total, lang)}</span>
          </button>
          <AnimatePresence initial={false}>
            {summaryOpen && (
              <motion.div {...reveal} className="overflow-hidden">
                <div className="border-t border-line px-4">{summaryLines}</div>
                <div className="border-t border-line bg-paper/60 px-4 py-4">
                  <CouponBox totals={totals} collapsible />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="mt-6 grid items-start gap-8 sm:mt-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_430px] xl:gap-14">
          <form id="checkout-form" noValidate onSubmit={onSubmit} className="min-w-0">
            <fieldset disabled={busy} className="space-y-5">
              {/* 1 — Contact & address */}
              <Section
                n={1}
                title={t('s1')}
                desc={t('s1d')}
                action={
                  <button type="button" onClick={fillDemo} className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-ink/20 px-3 py-1.5 text-[12px] font-semibold text-muted transition-colors hover:border-ink/40 hover:text-ink">
                    <Sparkles className="h-3.5 w-3.5" />
                    {t('demoFill')}
                  </button>
                }
              >
                <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
                  <Input id="f-firstName" label={t('firstName')} required autoComplete="given-name" value={form.firstName} onChange={set('firstName')} onBlur={touch('firstName')} error={err('firstName')} />
                  <Input id="f-lastName" label={t('lastName')} required autoComplete="family-name" value={form.lastName} onChange={set('lastName')} onBlur={touch('lastName')} error={err('lastName')} />
                  <Input
                    id="f-phone"
                    type="tel"
                    inputMode="tel"
                    label={t('phone')}
                    required
                    autoComplete="tel"
                    placeholder="+383 4_ ___ ___"
                    hint={t('phoneHint')}
                    value={form.phone}
                    onChange={set('phone')}
                    onBlur={touch('phone')}
                    error={err('phone')}
                  />
                  <Input
                    id="f-email"
                    type="email"
                    inputMode="email"
                    label={t('email')}
                    required
                    autoComplete="email"
                    placeholder={t('emailPh')}
                    hint={t('emailHint')}
                    value={form.email}
                    onChange={set('email')}
                    onBlur={touch('email')}
                    error={err('email')}
                  />
                  <Select id="f-city" label={t('city')} required={addressRequired} autoComplete="address-level2" value={form.city} onChange={set('city')} onBlur={touch('city')} error={err('city')}>
                    <option value="">{t('chooseCity')}</option>
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                  <Input
                    id="f-address"
                    label={
                      <>
                        {t('address')}
                        {!addressRequired && <span className="ml-1 font-medium text-muted">({t('optional')})</span>}
                      </>
                    }
                    required={addressRequired}
                    autoComplete="street-address"
                    placeholder={t('addressPh')}
                    hint={!addressRequired ? t('addressOptional') : undefined}
                    value={form.address}
                    onChange={set('address')}
                    onBlur={touch('address')}
                    error={err('address')}
                  />
                </div>

                <div className={cn('mt-6 rounded-2xl p-4 transition-colors', form.isCompany ? 'bg-sand/60' : 'bg-paper')}>
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-ink">{t('asCompany')}</div>
                      <div className="text-[12.5px] text-muted">{t('asCompanyHint')}</div>
                    </div>
                    <Switch checked={form.isCompany} onChange={(v) => setForm((f) => ({ ...f, isCompany: v }))} />
                  </div>
                  <AnimatePresence initial={false}>
                    {form.isCompany && (
                      <motion.div {...reveal} className="overflow-hidden">
                        <div className="grid gap-x-4 gap-y-5 pt-4 sm:grid-cols-[minmax(0,1fr)_200px]">
                          <Input id="f-company" label={t('company')} required autoComplete="organization" value={form.company} onChange={set('company')} onBlur={touch('company')} error={err('company')} />
                          <Input id="f-pib" label={t('pib')} required maxLength={20} placeholder={t('pibPh')} value={form.pib} onChange={set('pib')} onBlur={touch('pib')} error={err('pib')} />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <Textarea
                  wrapClassName="mt-5"
                  rows={3}
                  label={
                    <>
                      {t('note')} <span className="font-medium text-muted">({t('optional')})</span>
                    </>
                  }
                  placeholder={t('notePh')}
                  value={form.note}
                  onChange={set('note')}
                />
              </Section>

              {/* 2 — Delivery */}
              <Section n={2} title={t('s2')} desc={t('s2d')}>
                <div className="grid gap-3">
                  <RadioCard
                    checked={delivery === 'delivery'}
                    onSelect={() => setDelivery('delivery')}
                    icon={<Truck className="h-5 w-5" />}
                    title={tc('delivery_delivery')}
                    description={homeDesc}
                    aside={homeAside}
                  />
                  <RadioCard
                    checked={delivery === 'pickup'}
                    onSelect={() => setDelivery('pickup')}
                    icon={<Store className="h-5 w-5" />}
                    title={tc('delivery_pickup')}
                    description={`${settings.pickupAddress} · ${l(settings.hours)}`}
                    aside={<span className="text-emerald-700">{tk('free')}</span>}
                  />
                </div>
                <AnimatePresence initial={false}>
                  {delivery === 'pickup' && totals.hasInstallation && (
                    <motion.div {...reveal} className="overflow-hidden">
                      <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3.5 py-3 text-[13px] leading-snug text-amber-900 ring-1 ring-inset ring-amber-600/15">
                        <Info className="mt-0.5 h-4 w-4 shrink-0" />
                        {t('pickupNote')}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Section>

              {/* 3 — Payment */}
              <Section n={3} title={t('s3')} desc={t('s3d')}>
                <div className="grid gap-3">
                  {methods.map((m) => {
                    const Icon = payIcon[m];
                    return <RadioCard key={m} checked={payment === m} onSelect={() => setPayment(m)} icon={<Icon className="h-5 w-5" />} title={tc(`pay_${m}`)} description={payDesc[m]} />;
                  })}
                </div>
                <AnimatePresence initial={false}>
                  {payment === 'card' && (
                    <motion.div {...reveal} className="overflow-hidden">
                      <div className="mt-3 flex gap-3.5 rounded-2xl bg-paper p-4 ring-1 ring-inset ring-line sm:p-5">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-emerald-600 ring-1 ring-line">
                          <ShieldCheck className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-ink">{t('cardPanelTitle')}</p>
                          <p className="mt-1 text-[13px] leading-relaxed text-muted">{t('cardPanelText')}</p>
                          <div className="mt-3 flex flex-wrap items-center gap-3">
                            <CardBrands />
                            <span className="inline-flex items-center gap-1 text-[11.5px] font-bold uppercase tracking-[0.12em] text-muted">
                              <Lock className="h-3 w-3" /> 3-D Secure
                            </span>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Section>

              {/* Confirm */}
              <section className="rounded-3xl bg-white p-5 ring-1 ring-line sm:p-7">
                <div className="lg:hidden">
                  <TotalsRows v={view} big />
                  <div className="my-5 h-px bg-line" />
                </div>
                <div
                  id="f-terms"
                  tabIndex={-1}
                  className={cn('rounded-2xl p-4 outline-none ring-1 ring-inset transition-colors', err('terms') ? 'bg-red-50/70 ring-red-300' : 'bg-paper ring-line')}
                >
                  <Checkbox
                    checked={terms}
                    onChange={(v) => {
                      setTerms(v);
                      setTouched((s) => ({ ...s, terms: true }));
                    }}
                    label={
                      <>
                        {t('termsPre')}
                        <Link to="/page/uslovi-kupovine" target="_blank" className="text-brand-700 underline decoration-brand-700/30 underline-offset-[3px] hover:decoration-brand-700">
                          {t('termsLink')}
                        </Link>
                      </>
                    }
                    description={t('termsDesc')}
                  />
                  {err('terms') && <p className="mt-2 pl-8 text-xs font-medium text-red-600">{err('terms')}</p>}
                </div>
                <Button type="submit" size="lg" className="mt-5 w-full" loading={busy} iconRight={busy ? undefined : <ArrowRight className="h-4 w-4" />}>
                  {submitLabel}
                </Button>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[12px] text-muted">
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  {t('afterNote')}
                </p>
              </section>
            </fieldset>
          </form>

          {/* Sticky summary (desktop) */}
          <aside className="hidden lg:sticky lg:top-[100px] lg:block">
            <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-line">
              <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
                <h2 className="text-[15px] font-bold text-ink">
                  {t('yourOrder')} <span className="font-medium text-muted">· {items(totals.count)}</span>
                </h2>
                <Link to="/cart" className="text-[13px] font-semibold text-brand-700 hover:underline">
                  {t('edit')}
                </Link>
              </div>
              <div className="no-scrollbar max-h-[264px] overflow-y-auto px-6">{summaryLines}</div>
              <div className="border-t border-line bg-paper/60 px-6 py-5">
                <CouponBox totals={totals} collapsible />
                <div className="my-5 h-px bg-line" />
                <TotalsRows v={view} big />
                <Button type="submit" form="checkout-form" size="lg" className="mt-5 w-full" loading={busy} iconRight={busy ? undefined : <ArrowRight className="h-4 w-4" />}>
                  {submitLabel}
                </Button>
              </div>
            </div>
            <TrustNotes compact className="mt-5 px-2" />
          </aside>
        </div>
      </div>

      <PaymentSim phase={phase} amount={totals.total} merchant={settings.legalName} />
    </div>
  );
}
