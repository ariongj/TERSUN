import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, Download, FileText, Loader2, Mail, Share2 } from 'lucide-react';
import { Modal } from '@/components/ui/Overlay';
import { Button } from '@/components/ui/Button';
import { defineDict, useDict, useLang } from '@/i18n';
import { useDb } from '@/store/db';
import { useSettings } from '@/store/hooks';
import { date, money } from '@/lib/format';
import type { Quote } from '@/lib/types';
import { quoteTotals } from './model';
import { quotePdf, quotePdfName } from './quotePdf';

const T = defineDict({
  de: {
    title: 'Angebot {number} an den Kunden',
    making: 'PDF wird erstellt …',
    failed: 'Das PDF konnte nicht erstellt werden.',
    to: 'An',
    noEmail: 'Keine E-Mail-Adresse — teilen Sie das PDF per WhatsApp / Nachricht oder übergeben Sie es ausgedruckt.',
    share: 'Senden / Teilen',
    shareHint: 'Öffnet das Teilen-Menü des Geräts: Mail, WhatsApp, Nachrichten … mit dem PDF im Anhang.',
    email: 'E-Mail öffnen',
    emailHint: 'Das PDF wird geladen; hängen Sie es an die E-Mail an.',
    download: 'PDF herunterladen',
    handed: 'Übergeben — als gesendet markieren',
    subject: 'Ihr Angebot {number} — {company}',
    body: 'Guten Tag {name},\n\nanbei erhalten Sie unser Angebot {number} über {total}, gültig bis {valid}.\n\nBei Fragen sind wir gerne für Sie da.\n\nFreundliche Grüße\n{advisor}\n{company} · {phone}',
    sent: 'Angebot {number} als gesendet markiert',
    language: 'Sprache des Angebots',
  },
  sq: {
    title: 'Oferta {number} për klientin',
    making: 'Po krijohet PDF-ja …',
    failed: 'PDF-ja nuk u krijua dot.',
    to: 'Për',
    noEmail: 'Pa adresë email-i — ndajeni PDF-në me WhatsApp / mesazh ose jepjani të printuar.',
    share: 'Dërgo / Ndaj',
    shareHint: 'Hap menynë e ndarjes së pajisjes: Mail, WhatsApp, Mesazhe … me PDF-në bashkëngjitur.',
    email: 'Hap email-in',
    emailHint: 'PDF-ja shkarkohet; bashkëngjiteni te email-i.',
    download: 'Shkarko PDF',
    handed: 'Dorëzuar — shëno si të dërguar',
    subject: 'Oferta juaj {number} — {company}',
    body: 'Përshëndetje {name},\n\nbashkëngjitur gjeni ofertën tonë {number} në vlerë {total}, e vlefshme deri më {valid}.\n\nJemi në dispozicion për çdo pyetje.\n\nMe respekt,\n{advisor}\n{company} · {phone}',
    sent: 'Oferta {number} u shënua si e dërguar',
    language: 'Gjuha e ofertës',
  },
  en: {
    title: 'Quote {number} to the client',
    making: 'Making the PDF …',
    failed: 'The PDF could not be made.',
    to: 'To',
    noEmail: 'No e-mail address — share the PDF by WhatsApp / message or hand it over printed.',
    share: 'Send / Share',
    shareHint: 'Opens the device’s share menu: Mail, WhatsApp, Messages … with the PDF attached.',
    email: 'Open e-mail',
    emailHint: 'The PDF is downloaded; attach it to the e-mail.',
    download: 'Download PDF',
    handed: 'Handed over — mark as sent',
    subject: 'Your quote {number} — {company}',
    body: 'Hello {name},\n\nplease find attached our quote {number} for {total}, valid until {valid}.\n\nWe are happy to answer any questions.\n\nKind regards,\n{advisor}\n{company} · {phone}',
    sent: 'Quote {number} marked as sent',
    language: 'Language of the quote',
  },
});

const LANGS = [
  ['sq', 'Shqip'],
  ['de', 'Deutsch'],
  ['en', 'English'],
] as const;

/**
 * Sending an offer on the spot: the PDF is made on the device, then shared (iPad / phone: Mail, WhatsApp …),
 * e-mailed (a computer: the PDF is downloaded and the mail program opens) or handed over printed.
 * Any of these marks the offer as sent (`onSent`).
 */
export function SendQuote({ quote, open, onClose, onSent }: { quote: Quote; open: boolean; onClose: () => void; onSent: (channel: string) => void }) {
  const adminLang = useLang('admin');
  const [lang, setLang] = useState<'sq' | 'de' | 'en'>(adminLang);
  const t = useDict(T, 'admin');
  const settings = useSettings();
  const staff = useDb((s) => s.staff);
  const owner = staff.find((m) => m.id === quote.owner);
  const [pdf, setPdf] = useState<{ file: File; url: string } | null>(null);
  const [error, setError] = useState(false);

  // the PDF is made when the dialog opens (and again for another language), so the share button can use it at once:
  // a share sheet must open straight from the tap
  useEffect(() => {
    if (!open) return;
    let alive = true;
    let url = '';
    setPdf(null);
    setError(false);
    quotePdf({ quote, settings, owner, lang })
      .then((blob) => {
        if (!alive) return;
        const file = new File([blob], quotePdfName(quote, lang), { type: 'application/pdf' });
        url = URL.createObjectURL(file);
        setPdf({ file, url });
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [open, quote, settings, owner, lang]);

  const email = quote.customer.email.trim();
  const canShareFiles = useMemo(() => {
    if (!pdf || typeof navigator === 'undefined' || !navigator.canShare) return false;
    try {
      return navigator.canShare({ files: [pdf.file] });
    } catch {
      return false;
    }
  }, [pdf]);
  const vars = {
    number: quote.number,
    company: settings.companyName,
    name: quote.customer.name.split(/\s+/)[0] || quote.customer.name,
    total: money(quoteTotals(quote.lines, settings.vatRate).total, lang),
    valid: date(quote.validUntil, lang, { day: 'numeric', month: 'long', year: 'numeric' }),
    advisor: owner?.name ?? settings.companyName,
    phone: owner?.phone ?? settings.phone,
  };
  const fill = (s: string) => Object.entries(vars).reduce((x, [k, v]) => x.split(`{${k}}`).join(String(v)), s);
  const subject = fill(T[lang].subject);
  const body = fill(T[lang].body);

  const done = (channel: string) => {
    onSent(channel);
    toast.success(t('sent', { number: quote.number }));
    onClose();
  };
  const download = () => {
    if (!pdf) return;
    const a = document.createElement('a');
    a.href = pdf.url;
    a.download = pdf.file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  const share = async () => {
    if (!pdf) return;
    try {
      await navigator.share({ files: [pdf.file], title: subject, text: body });
      done('share');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast.error(t('failed'));
    }
  };
  const mail = () => {
    download();
    window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    done('email');
  };

  return (
    <Modal open={open} onClose={onClose} title={t('title', { number: quote.number })} size="md">
      <div className="space-y-5 overflow-y-auto p-6">
        <div className="flex items-start gap-3 rounded-2xl border border-line bg-canvas/50 p-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-ink ring-1 ring-line">
            {pdf ? <FileText className="h-5 w-5" /> : error ? <FileText className="h-5 w-5 text-red-700" /> : <Loader2 className="h-5 w-5 animate-spin" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-semibold text-ink">{pdf ? pdf.file.name : error ? t('failed') : t('making')}</div>
            <div className="text-[12.5px] text-muted">
              {quote.customer.company || quote.customer.name} · {vars.total}
            </div>
          </div>
          {pdf && (
            <a href={pdf.url} target="_blank" rel="noopener" className="shrink-0 text-[12.5px] font-semibold text-ink-soft underline decoration-ink/20 underline-offset-2 hover:text-ink">
              PDF
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12.5px] font-semibold text-ink-soft">{t('language')}</span>
          {LANGS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setLang(id)}
              aria-pressed={lang === id}
              className={`h-8 rounded-full px-3 text-[12.5px] font-semibold ring-1 transition ${lang === id ? 'bg-ink text-white ring-ink' : 'text-ink-soft ring-line hover:ring-ink/30'}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="text-[13px]">
          <span className="text-muted">{t('to')}: </span>
          {email ? <span className="font-semibold text-ink">{email}</span> : <span className="text-amber-800">{t('noEmail')}</span>}
        </div>

        <div className="grid gap-2.5">
          {canShareFiles && (
            <div>
              <Button size="lg" shape="rounded" className="w-full" icon={<Share2 className="h-4 w-4" />} disabled={!pdf} onClick={share}>
                {t('share')}
              </Button>
              <p className="mt-1.5 text-[12px] text-muted">{t('shareHint')}</p>
            </div>
          )}
          {email && (
            <div>
              <Button variant={canShareFiles ? 'outline' : 'primary'} size="lg" shape="rounded" className="w-full" icon={<Mail className="h-4 w-4" />} disabled={!pdf} onClick={mail}>
                {t('email')}
              </Button>
              <p className="mt-1.5 text-[12px] text-muted">{t('emailHint')}</p>
            </div>
          )}
          <div className="grid gap-2.5">
            <Button variant="outline" size="md" shape="rounded" icon={<Download className="h-4 w-4" />} disabled={!pdf} onClick={download}>
              {t('download')}
            </Button>
            <Button variant="outline" size="md" shape="rounded" icon={<CheckCircle2 className="h-4 w-4" />} onClick={() => done('handed')}>
              {t('handed')}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
