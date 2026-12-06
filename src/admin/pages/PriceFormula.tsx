import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Box, Info, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, PageHeader, SaveBar, confirmDialog } from '@/admin/components/kit';
import { adm } from '@/admin/i18n';
import { same, useUnsavedGuard } from '@/admin/components/editorial/hooks';
import { defineDict, useDict, useL, useLang } from '@/i18n';
import { useDb } from '@/store/db';
import { useSettings } from '@/store/hooks';
import { DEFAULT_PRICE_FORMULA, resolveFormula, type PriceFormula as Formula, type Surcharge, type SystemPriceRule } from '@/lib/priceFormula';
import { SYSTEMS, type SystemDef } from '@/site/builder3d/systems';
import { priceOf, referenceConfig } from '@/site/builder3d/pricing';
import { money } from '@/lib/format';
import { cn } from '@/lib/utils';

const T = defineDict({
  de: {
    desc: 'Nach dieser Formel rechnen der 3D-Konfigurator der Website (als Richtpreis) und der Konfigurator des Verkaufsteams (exakt, mit Kalkulation).',
    how: 'Preis = Grundbetrag + Fläche × Satz + Zuschläge der gewählten Optionen + LED — mindestens der Mindestpreis — zuzüglich Montage. Alle Beträge in Euro inkl. MwSt.',
    general: 'Allgemein',
    installPct: 'Montage',
    installHint: 'in % des Materialpreises',
    maxDiscount: 'Rabattgrenze für Berater',
    maxDiscountHint: 'Angebote mit höherem Rabatt brauchen die Freigabe des Managements',
    approval: 'Freigabe der Angebote von Beratern',
    approvalHint: 'Innerhalb der Grenze senden Berater ihr Angebot direkt vor Ort; das Management sieht jedes Angebot.',
    approval_overLimit: 'Nur über der Rabattgrenze',
    approval_always: 'Immer',
    fixed: 'Grundbetrag',
    perM2: 'pro m²',
    min: 'Mindestpreis',
    ledFixed: 'LED: Grundbetrag',
    ledPerM: 'LED: pro lfd. m',
    options: 'Zuschläge nach Option',
    optionsHint: 'Leer = kein Zuschlag. Ein negativer Betrag ist ein Abzug.',
    col_option: 'Option',
    col_fixed: 'Fest €',
    col_m2: '€ / m²',
    col_pct: '%',
    example: 'Beispiel',
    exampleSub: '{size} · {area} m²',
    open3d: 'Im Konfigurator öffnen',
    reset: 'Standardwerte',
    resetTitle: 'Formel auf die Standardwerte zurücksetzen?',
    resetText: 'Alle Sätze und Zuschläge werden durch die Ausgangswerte ersetzt. Gespeichert wird erst mit „Speichern“.',
    saved: 'Preisformel gespeichert — Website und Verkaufskonfigurator rechnen ab sofort damit',
    panels: 'Sondersystem mit {n} Glasflügeln',
    awning: 'Aufdachmarkise',
  },
  sq: {
    desc: 'Me këtë formulë llogarisin konfiguratori 3D i faqes (si çmim orientues) dhe konfiguratori i ekipit të shitjes (saktë, me kalkulim).',
    how: 'Çmimi = shuma bazë + sipërfaqja × tarifa + shtesat e opsioneve të zgjedhura + LED — të paktën çmimi minimal — plus montimi. Të gjitha shumat në euro, me TVSH.',
    general: 'Të përgjithshme',
    installPct: 'Montimi',
    installHint: 'në % të çmimit të materialit',
    maxDiscount: 'Kufiri i zbritjes për agjentët',
    maxDiscountHint: 'Ofertat me zbritje më të madhe kërkojnë miratimin e menaxhmentit',
    approval: 'Miratimi i ofertave të agjentëve',
    approvalHint: 'Brenda kufirit agjentët e dërgojnë ofertën direkt në vend; menaxhmenti e sheh çdo ofertë.',
    approval_overLimit: 'Vetëm mbi kufirin e zbritjes',
    approval_always: 'Gjithmonë',
    fixed: 'Shuma bazë',
    perM2: 'për m²',
    min: 'Çmimi minimal',
    ledFixed: 'LED: shuma bazë',
    ledPerM: 'LED: për metër',
    options: 'Shtesat sipas opsionit',
    optionsHint: 'Bosh = pa shtesë. Një shumë negative është zbritje.',
    col_option: 'Opsioni',
    col_fixed: 'Fikse €',
    col_m2: '€ / m²',
    col_pct: '%',
    example: 'Shembull',
    exampleSub: '{size} · {area} m²',
    open3d: 'Hap në konfigurator',
    reset: 'Vlerat fillestare',
    resetTitle: 'Të kthehet formula në vlerat fillestare?',
    resetText: 'Të gjitha tarifat dhe shtesat zëvendësohen me vlerat fillestare. Ruhen vetëm me „Ruaj“.',
    saved: 'Formula e çmimit u ruajt — faqja dhe konfiguratori i shitjes llogarisin me të',
    panels: 'Sistem special me {n} xhama',
    awning: 'Tendë mbi xham',
  },
  en: {
    desc: 'The website’s 3D configurator (as a guide price) and the sales team’s configurator (exact, itemised) both calculate with this formula.',
    how: 'Price = base amount + area × rate + surcharges of the chosen options + LED — at least the minimum price — plus installation. All amounts in euro, VAT included.',
    general: 'General',
    installPct: 'Installation',
    installHint: 'as % of the material price',
    maxDiscount: 'Discount limit for agents',
    maxDiscountHint: 'Quotes with a larger discount need management’s approval',
    approval: 'Approval of agents’ quotes',
    approvalHint: 'Within the limit agents send their quote on the spot; management sees every quote.',
    approval_overLimit: 'Only above the discount limit',
    approval_always: 'Always',
    fixed: 'Base amount',
    perM2: 'per m²',
    min: 'Minimum price',
    ledFixed: 'LED: base amount',
    ledPerM: 'LED: per running metre',
    options: 'Surcharges by option',
    optionsHint: 'Empty = no surcharge. A negative amount is a deduction.',
    col_option: 'Option',
    col_fixed: 'Fixed €',
    col_m2: '€ / m²',
    col_pct: '%',
    example: 'Example',
    exampleSub: '{size} · {area} m²',
    open3d: 'Open in the configurator',
    reset: 'Defaults',
    resetTitle: 'Reset the formula to its defaults?',
    resetText: 'All rates and surcharges are replaced by the starting values. Nothing is stored until you save.',
    saved: 'Price formula saved — the website and the sales configurator calculate with it from now on',
    panels: 'Special system with {n} panels',
    awning: 'Over-glass awning',
  },
});

/** The options of a system a surcharge can hang on: every choice of every field, plus the ones the builder derives. */
function optionKeys(s: SystemDef, l: (v: SystemDef['name']) => string, t: (k: 'panels' | 'awning', v?: { n: number }) => string) {
  const out: { key: string; label: string }[] = [];
  for (const f of s.fields) {
    if (f.kind !== 'choice') continue;
    for (const c of f.choices) out.push({ key: `${f.key}:${c.id}`, label: `${l(f.label)}: ${l(c.label)}` });
  }
  if (s.id === 'guillotine') for (const n of [3, 4]) out.push({ key: `panels:${n}`, label: t('panels', { n }) });
  if (s.id === 'glassroof') out.push({ key: 'awning:on', label: t('awning') });
  return out;
}

/** Price formula (Sales → Price formula): the rates per system that the website and the sales team calculate with. */
export default function PriceFormula() {
  const t = useDict(T, 'admin');
  const ta = useDict(adm, 'admin');
  const l = useL('admin');
  const lang = useLang('admin');
  const settings = useSettings();
  const stored = useMemo(() => resolveFormula(settings.priceFormula), [settings.priceFormula]);
  const [draft, setDraft] = useState<Formula>(() => structuredClone(stored));
  const dirty = !same(draft, stored);
  useUnsavedGuard(dirty);

  const setRule = (id: string, p: Partial<SystemPriceRule>) => setDraft((d) => ({ ...d, systems: { ...d.systems, [id]: { ...d.systems[id], ...p } } }));
  const setOption = (id: string, key: string, field: keyof Surcharge, v: number | undefined) =>
    setDraft((d) => {
      const rule = d.systems[id];
      const next: Surcharge = { ...rule.options[key], [field]: v };
      if (v === undefined) delete next[field];
      const options = { ...rule.options, [key]: next };
      return { ...d, systems: { ...d.systems, [id]: { ...rule, options } } };
    });

  const save = () => {
    useDb.getState().updateSettings({ priceFormula: draft });
    toast.success(t('saved'));
  };
  const reset = async () => {
    const ok = await confirmDialog({ title: t('resetTitle'), text: t('resetText'), confirmLabel: t('reset'), danger: false });
    if (ok) setDraft(structuredClone(DEFAULT_PRICE_FORMULA));
  };

  return (
    <div className="animate-fade-in pb-24">
      <PageHeader
        breadcrumbs={[ta('nav_sales'), ta('nav_formula')]}
        title={ta('nav_formula')}
        description={t('desc')}
        actions={
          <Button variant="outline" shape="rounded" size="sm" icon={<RotateCcw className="h-4 w-4" />} onClick={reset}>
            {t('reset')}
          </Button>
        }
      />

      <p className="mb-4 flex items-start gap-2 rounded-xl border border-line bg-white px-4 py-3 text-[13px] leading-relaxed text-ink-soft">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" /> {t('how')}
      </p>

      <div className="space-y-4">
        <Card title={t('general')}>
          <div className="grid gap-4 sm:grid-cols-3">
            <Num label={t('installPct')} hint={t('installHint')} suffix="%" value={draft.installPct} onChange={(v) => setDraft((d) => ({ ...d, installPct: v ?? 0 }))} />
            <Num label={t('maxDiscount')} hint={t('maxDiscountHint')} suffix="%" value={draft.maxDiscountPct} onChange={(v) => setDraft((d) => ({ ...d, maxDiscountPct: v ?? 0 }))} />
            <label className="block">
              <span className="mb-1 block text-[12.5px] font-semibold text-ink-soft">{t('approval')}</span>
              <select
                value={draft.agentApproval}
                onChange={(e) => setDraft((d) => ({ ...d, agentApproval: e.target.value === 'always' ? 'always' : 'overLimit' }))}
                className="h-10 w-full rounded-lg border border-line bg-white px-3 text-[14px] text-ink outline-none transition-colors focus:border-ink/40 focus:ring-4 focus:ring-ink/5"
              >
                <option value="overLimit">{t('approval_overLimit')}</option>
                <option value="always">{t('approval_always')}</option>
              </select>
              <span className="mt-1 block text-[12px] text-muted">{t('approvalHint')}</span>
            </label>
          </div>
        </Card>

        {SYSTEMS.map((s) => {
          const rule = draft.systems[s.id];
          if (!rule) return null;
          const ref = referenceConfig(s);
          const ex = priceOf(draft, s, ref);
          const hasLed = s.fields.some((f) => f.key === 'led');
          const opts = optionKeys(s, l, t);
          const size = [ref.w, s.dims.d ? ref.d : ref.h].join(' × ') + ' cm';
          return (
            <Card
              key={s.id}
              title={l(s.name)}
              actions={
                <div className="text-right">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">{t('example')}</div>
                  <div className="text-[17px] font-bold leading-tight tabular-nums text-ink">{money(ex.total, lang, { decimals: false })}</div>
                  <div className="text-[11.5px] text-muted">{t('exampleSub', { size, area: (Math.round(ex.areaM2 * 10) / 10).toString().replace('.', ',') })}</div>
                </div>
              }
            >
              <div className="grid gap-4 sm:grid-cols-3">
                <Num label={t('fixed')} suffix="€" value={rule.fixed} onChange={(v) => setRule(s.id, { fixed: v ?? 0 })} />
                <Num label={t('perM2')} suffix="€" value={rule.perM2} onChange={(v) => setRule(s.id, { perM2: v ?? 0 })} />
                <Num label={t('min')} suffix="€" value={rule.min} onChange={(v) => setRule(s.id, { min: v ?? 0 })} />
                {hasLed && (
                  <>
                    <Num label={t('ledFixed')} suffix="€" value={rule.ledFixed} onChange={(v) => setRule(s.id, { ledFixed: v ?? 0 })} />
                    <Num label={t('ledPerM')} suffix="€" value={rule.ledPerM} onChange={(v) => setRule(s.id, { ledPerM: v ?? 0 })} />
                  </>
                )}
              </div>

              {opts.length > 0 && (
                <div className="mt-5">
                  <div className="text-[13px] font-semibold text-ink">{t('options')}</div>
                  <p className="mb-2 text-[12px] text-muted">{t('optionsHint')}</p>
                  <div className="overflow-hidden rounded-lg border border-line">
                    <div className="grid grid-cols-[minmax(0,1fr)_repeat(3,72px)] gap-2 border-b border-line bg-canvas/60 px-3 py-2 text-[12px] font-semibold text-muted sm:grid-cols-[minmax(0,1fr)_repeat(3,96px)]">
                      <span>{t('col_option')}</span>
                      <span className="text-right">{t('col_fixed')}</span>
                      <span className="text-right">{t('col_m2')}</span>
                      <span className="text-right">{t('col_pct')}</span>
                    </div>
                    <ul className="divide-y divide-line/70">
                      {opts.map((o) => {
                        const sur = rule.options[o.key] ?? {};
                        return (
                          <li key={o.key} className="grid grid-cols-[minmax(0,1fr)_repeat(3,72px)] items-center gap-2 px-3 py-1.5 sm:grid-cols-[minmax(0,1fr)_repeat(3,96px)]">
                            <span className="min-w-0 truncate text-[13px] text-ink" title={o.label}>
                              {o.label}
                            </span>
                            <Cell label={`${o.label} — ${t('col_fixed')}`} value={sur.fixed} onChange={(v) => setOption(s.id, o.key, 'fixed', v)} />
                            <Cell label={`${o.label} — ${t('col_m2')}`} value={sur.perM2} onChange={(v) => setOption(s.id, o.key, 'perM2', v)} />
                            <Cell label={`${o.label} — ${t('col_pct')}`} value={sur.pct} onChange={(v) => setOption(s.id, o.key, 'pct', v)} />
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              )}

              <Link to={`/admin/shitje/konfigurator?system=${s.id}`} className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-soft underline decoration-ink/20 underline-offset-2 hover:text-ink">
                <Box className="h-3.5 w-3.5" /> {t('open3d')}
              </Link>
            </Card>
          );
        })}
      </div>

      <SaveBar dirty={dirty} onSave={save} onDiscard={() => setDraft(structuredClone(stored))} />
    </div>
  );
}

const parse = (raw: string) => {
  const n = Number(raw.replace(',', '.'));
  return raw.trim() === '' || !Number.isFinite(n) ? undefined : n;
};

function Num({ label, hint, suffix, value, onChange }: { label: string; hint?: string; suffix?: string; value: number; onChange: (v: number | undefined) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12.5px] font-semibold text-ink-soft">{label}</span>
      <span className="relative block">
        <input
          type="number"
          inputMode="decimal"
          step="any"
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => onChange(parse(e.target.value))}
          className={cn('h-10 w-full rounded-lg border border-line bg-white pl-3 text-[14px] tabular-nums text-ink outline-none transition-colors focus:border-ink/40 focus:ring-4 focus:ring-ink/5', suffix ? 'pr-9' : 'pr-3')}
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12.5px] text-muted">{suffix}</span>}
      </span>
      {hint && <span className="mt-1 block text-[12px] text-muted">{hint}</span>}
    </label>
  );
}

function Cell({ label, value, onChange }: { label: string; value: number | undefined; onChange: (v: number | undefined) => void }) {
  return (
    <input
      type="number"
      inputMode="decimal"
      step="any"
      aria-label={label}
      value={value ?? ''}
      placeholder="—"
      onChange={(e) => onChange(parse(e.target.value))}
      className="h-8 w-full rounded-md border border-line bg-white px-2 text-right text-[13px] tabular-nums text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-ink/40 focus:ring-4 focus:ring-ink/5"
    />
  );
}
