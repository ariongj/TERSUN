import type { L10n } from '@/lib/types';

const T = (de: string, sq: string, en: string): L10n => ({ de, sq, en });

/** The questions of the FAQ block (homepage, services, contact). Every answer states what the catalogue and the terms say. */
export const FAQ_ITEMS: { q: L10n; a: L10n }[] = [
  {
    q: T('Wie lange dauert es bis zur Montage?', 'Sa zgjat deri te montimi?', 'How long until installation?'),
    a: T(
      'In der Regel 3–6 Wochen nach dem Aufmaß. Die Fertigung dauert 3–5 Wochen, die Montage vor Ort 1–3 Tage.',
      'Zakonisht 3–6 javë pas matjes. Prodhimi zgjat 3–5 javë, kurse montimi në vend 1–3 ditë.',
      'Usually 3–6 weeks after the survey. Manufacturing takes 3–5 weeks and installation on site 1–3 days.',
    ),
  },
  {
    q: T('Was kostet ein System?', 'Sa kushton një sistem?', 'What does a system cost?'),
    a: T(
      'Jedes System wird nach Maß gefertigt, deshalb steht im Shop ein Ab-Preis. Im 3D-Builder sehen Sie den Richtpreis für Ihre Maße; das genaue Angebot erhalten Sie innerhalb von 48 Stunden.',
      'Çdo sistem prodhohet me masë, prandaj në dyqan shihni çmimin fillestar. Në 3D Builder shihni çmimin orientues për masat tuaja, kurse ofertën e saktë e merrni brenda 48 orëve.',
      'Every system is made to measure, so the shop shows a starting price. The 3D Builder shows the guide price for your size, and you get the exact quote within 48 hours.',
    ),
  },
  {
    q: T('Kostet das Aufmaß etwas?', 'A paguhet matja?', 'Does the survey cost anything?'),
    a: T(
      'Nein. Wir kommen zu Ihnen, messen die Terrasse aus und beraten Sie – kostenlos und unverbindlich.',
      'Jo. Vijmë te ju, e masim tarracën dhe ju këshillojmë – falas dhe pa detyrim.',
      'No. We come to you, measure the terrace and advise you – free and without obligation.',
    ),
  },
  {
    q: T('Ist die bioklimatische Pergola wasserdicht?', 'A është pergola bioklimatike e papërshkueshme nga uji?', 'Is the bioclimatic pergola watertight?'),
    a: T(
      'Ja, wenn die Lamellen geschlossen sind. Das Wasser läuft von den Lamellen in die Seitenrinnen und verdeckt durch die Pfosten nach unten.',
      'Po, kur fletat janë të mbyllura. Uji kalon nga fletat te ulluqet anësore dhe zbret i fshehur përmes shtyllave.',
      'Yes, when the louvres are closed. The water runs from the louvres into the side gutters and down out of sight through the posts.',
    ),
  },
  {
    q: T('Welche Garantie bekomme ich?', 'Çfarë garancie marr?', 'What warranty do I get?'),
    a: T(
      '5 Jahre auf bioklimatische Pergolen und auf Sattler-Tuch, 2 Jahre auf Glasdächer, Glaswände und Elektronik.',
      '5 vite për pergolat bioklimatike dhe për shtofin Sattler, 2 vite për mbulojat e xhamit, muret e xhamit dhe elektronikën.',
      '5 years on bioclimatic pergolas and Sattler fabric, 2 years on glass roofs, glass walls and electronics.',
    ),
  },
  {
    q: T('Wie bezahle ich?', 'Si paguhet?', 'How do I pay?'),
    a: T(
      'Systeme: 40 % Anzahlung bei Auftrag, 60 % nach der Montage. Zubehör aus dem Shop bezahlen Sie mit Karte, per Überweisung oder bei Lieferung.',
      'Sistemet: 40 % paradhënie me porosinë dhe 60 % pas montimit. Aksesorët nga dyqani i paguani me kartelë, me transfertë ose në dorëzim.',
      'Systems: 40% deposit on order and 60% after installation. Accessories from the shop can be paid by card, bank transfer or on delivery.',
    ),
  },
  {
    q: T('Montieren Sie auch in Deutschland und den USA?', 'A montoni edhe në Gjermani dhe SHBA?', 'Do you install in Germany and the USA?'),
    a: T(
      'Ja – mit eigenen Teams in Europa und Partnern in den USA.',
      'Po – me ekipe tona në Evropë dhe partnerë në SHBA.',
      'Yes – with our own crews in Europe and partners in the USA.',
    ),
  },
  {
    q: T('Welche Farben gibt es?', 'Cilat ngjyra ka?', 'Which colours are available?'),
    a: T(
      'Anthrazit RAL 7016 ist Standard. Jede andere RAL-Farbe fertigen wir auf Anfrage.',
      'Antraciti RAL 7016 është standard. Çdo ngjyrë tjetër RAL e prodhojmë sipas kërkesës.',
      'Anthracite RAL 7016 is standard. We make any other RAL colour on request.',
    ),
  },
  {
    q: T('Kann ich später etwas ergänzen?', 'A mund të shtoj diçka më vonë?', 'Can I add something later?'),
    a: T(
      'Ja. Ein ZIP-Screen passt an Glasdach, Pergola und Bioclimatic, eine Markise über das Glasdach, und das LED-Set lässt sich an allen TERSUN-Dächern nachrüsten.',
      'Po. Perdja Zip montohet në mbulojë xhami, në pergolë dhe në Bioclimatic, tenda vendoset mbi xham, kurse seti LED shtohet në të gjitha çatitë TERSUN.',
      'Yes. A ZIP screen fits a glass roof, a pergola and a Bioclimatic, an awning goes over the glass roof, and the LED kit can be added to every TERSUN roof.',
    ),
  },
  {
    q: T('Wie pflege ich das System?', 'Si mirëmbahet sistemi?', 'How do I look after the system?'),
    a: T(
      'Laub aus den Rinnen nehmen, Schienen sauber halten und Glas und Profile mit einem milden Mittel abwischen. Auf Wunsch übernehmen wir die Wartung.',
      'Hiqni gjethet nga ulluqet, mbani shinat të pastra dhe fshini xhamin e profilet me një mjet të butë. Sipas dëshirës, mirëmbajtjen e bëjmë ne.',
      'Clear leaves from the gutters, keep the rails clean and wipe glass and profiles with a mild cleaner. If you like, we take care of maintenance.',
    ),
  },
];

/** The information pages, by page id. */
export const INFO_PAGES: Record<string, L10n> = {
  'pg-delivery': T(
    `Bei Systemen kommen wir zu Ihnen und kümmern uns um alles. Zubehör aus dem Shop schicken wir direkt nach Hause.

## So läuft es bei Systemen
1. **Aufmaß:** Wir messen vor Ort, kostenlos und unverbindlich.
2. **Angebot:** Sie erhalten es innerhalb von 48 Stunden, mit Maßen und Preis.
3. **Fertigung:** 3–5 Wochen, nach Maß und in Ihrer Farbe.
4. **Montage:** 1–3 Tage, durch unsere eigenen Teams.

## Wo wir montieren
Mit eigenen Teams in Kosovo, Albanien, Nordmazedonien und der EU. In den USA arbeiten wir mit Partnern.

## Damit der Montagetag gut läuft
- Räumen Sie die Terrasse frei
- Sorgen Sie für einen Stromanschluss in der Nähe, wenn Ihr System Motor oder LED hat
- Seien Sie bei der Übergabe dabei: Wir zeigen Ihnen die Bedienung

## Lieferung von Zubehör
- Kosovo: 1–2 Tage, kostenlos
- Albanien & Nordmazedonien: 2–4 Tage, 15 €
- EU / DACH: 4–7 Tage, 35 €

Ab 250 € liefern wir **kostenlos**. Die Montage von Zubehör können Sie im Shop gleich mitbestellen, wo sie angeboten wird.`,
    `Te sistemet vijmë ne te ju dhe kujdesemi për gjithçka. Aksesorët nga dyqani jua dërgojmë drejt në shtëpi.

## Si funksionon te sistemet
1. **Matja:** masim në vend, falas dhe pa detyrim.
2. **Oferta:** e merrni brenda 48 orëve, me masa dhe çmim.
3. **Prodhimi:** 3–5 javë, me masë dhe në ngjyrën tuaj.
4. **Montimi:** 1–3 ditë, nga ekipet tona.

## Ku montojmë
Me ekipet tona në Kosovë, Shqipëri, Maqedoni të Veriut dhe BE. Në SHBA punojmë me partnerë.

## Që dita e montimit të shkojë mirë
- Lironi tarracën
- Siguroni një prizë ose lidhje rryme afër, nëse sistemi ka motor ose LED
- Jini të pranishëm në dorëzim: jua tregojmë përdorimin

## Dërgesa e aksesorëve
- Kosova: 1–2 ditë, falas
- Shqipëri & Maqedoni e Veriut: 2–4 ditë, 15 €
- BE / DACH: 4–7 ditë, 35 €

Mbi 250 € dërgesa është **falas**. Montimin e aksesorëve mund ta porosisni bashkë me ta në dyqan, aty ku ofrohet.`,
    `For systems we come to you and take care of everything. Accessories from the shop are sent straight to your home.

## How it works for systems
1. **Survey:** we measure on site, free and without obligation.
2. **Quote:** you get it within 48 hours, with dimensions and price.
3. **Manufacturing:** 3–5 weeks, made to measure and in your colour.
4. **Installation:** 1–3 days, by our own crews.

## Where we install
With our own crews in Kosovo, Albania, North Macedonia and the EU. In the USA we work with partners.

## For a smooth installation day
- Clear the terrace
- Have a power connection nearby if your system has a motor or LED
- Be there for the handover: we show you how everything works

## Delivery of accessories
- Kosovo: 1–2 days, free
- Albania & North Macedonia: 2–4 days, €15
- EU / DACH: 4–7 days, €35

Above €250 delivery is **free**. Where installation of an accessory is offered, you can order it with the product in the shop.`,
  ),
  'pg-terms': T(
    `## Angebote
Systeme werden nach dem Aufmaß angeboten. Das Angebot nennt Maße, Ausführung und Preis und ist 30 Tage gültig. Preise im Shop und im 3D-Builder sind bei Systemen Richtpreise für die gewählte Größe.

## Zahlung
- Systeme: 40 % Anzahlung bei Auftrag, 60 % nach der Montage
- Zubehör: Karte, Überweisung oder Nachnahme

Die Preise im Shop enthalten die Mehrwertsteuer.

## Fertigung und Montage
Die Fertigung dauert in der Regel 3–5 Wochen, die Montage 1–3 Tage. Mehr dazu unter [Lieferung & Montage](/page/delivery-installation).

## Garantie
- 5 Jahre auf bioklimatische Pergolen
- 5 Jahre auf Sattler-Tuch
- 2 Jahre auf Glasdächer, Glaswände und Elektronik

## Rückgabe
Zubehör können Sie innerhalb von 14 Tagen zurückgeben. Maßgefertigte Systeme sind ausgeschlossen. Alles dazu unter [Rückgabe](/page/returns).

## Fragen
Schreiben Sie an info@tersun.com oder rufen Sie uns an. Wir erklären Ihnen jeden Punkt.`,
    `## Ofertat
Sistemet ofrohen pas matjes. Oferta përmban masat, ekzekutimin dhe çmimin dhe vlen 30 ditë. Te sistemet, çmimet në dyqan dhe në 3D Builder janë orientuese për madhësinë e zgjedhur.

## Pagesa
- Sistemet: 40 % paradhënie me porosinë, 60 % pas montimit
- Aksesorët: kartelë, transfertë ose para në dorëzim

Çmimet në dyqan e përfshijnë TVSH-në.

## Prodhimi dhe montimi
Prodhimi zgjat zakonisht 3–5 javë, kurse montimi 1–3 ditë. Më shumë te [Dërgesa & montimi](/page/delivery-installation).

## Garancia
- 5 vite për pergolat bioklimatike
- 5 vite për shtofin Sattler
- 2 vite për mbulojat e xhamit, muret e xhamit dhe elektronikën

## Kthimi
Aksesorët mund t’i ktheni brenda 14 ditëve. Sistemet e prodhuara me masë nuk kthehen. Të gjitha hollësitë te [Kthimet](/page/returns).

## Pyetje
Na shkruani në info@tersun.com ose na telefononi. Jua sqarojmë çdo pikë.`,
    `## Quotes
Systems are quoted after the survey. The quote states dimensions, specification and price and is valid for 30 days. For systems, the prices in the shop and in the 3D Builder are guide prices for the chosen size.

## Payment
- Systems: 40% deposit on order, 60% after installation
- Accessories: card, bank transfer or cash on delivery

Shop prices include VAT.

## Manufacturing and installation
Manufacturing usually takes 3–5 weeks and installation 1–3 days. More under [Delivery & installation](/page/delivery-installation).

## Warranty
- 5 years on bioclimatic pergolas
- 5 years on Sattler fabric
- 2 years on glass roofs, glass walls and electronics

## Returns
You can return accessories within 14 days. Made-to-measure systems are excluded. All details under [Returns](/page/returns).

## Questions
Write to info@tersun.com or give us a call. We are happy to explain every point.`,
  ),
  'pg-returns': T(
    `Zubehör können Sie innerhalb von **14 Tagen** unbenutzt zurückgeben. Systeme fertigen wir nur für Sie und nach Ihren Maßen, deshalb sind sie von der Rückgabe ausgeschlossen.

## So geben Sie Zubehör zurück
1. Schreiben Sie an info@tersun.com und nennen Sie die Bestellnummer.
2. Wir sagen Ihnen, wohin Sie das Produkt schicken oder bringen.
3. Nach der Prüfung erstatten wir den Betrag.

## Etwas ist beschädigt oder falsch?
Schicken Sie uns ein Foto und die Bestellnummer, am besten gleich nach der Lieferung. Wir klären es mit Ihnen.

## Reklamation an einem montierten System
Rufen Sie uns an oder schreiben Sie uns kurz, was nicht stimmt. Unser Service sieht es sich an; die Garantie finden Sie in den [AGB](/page/terms).`,
    `Aksesorët mund t’i ktheni brenda **14 ditëve**, të papërdorur. Sistemet i prodhojmë vetëm për ju dhe sipas masave tuaja, prandaj ato nuk kthehen.

## Si ta ktheni një aksesor
1. Na shkruani në info@tersun.com dhe shënoni numrin e porosisë.
2. Ju tregojmë ku ta dërgoni ose ta sillni produktin.
3. Pasi ta kontrollojmë, jua kthejmë shumën.

## Diçka është dëmtuar ose nuk është ajo që keni porositur?
Na dërgoni një foto dhe numrin e porosisë, mundësisht menjëherë pas dërgesës. E zgjidhim bashkë.

## Reklamim për një sistem të montuar
Na telefononi ose na shkruani shkurt çfarë nuk shkon. Servisi ynë e shikon; garancinë e gjeni te [Kushtet e blerjes](/page/terms).`,
    `You can return accessories unused within **14 days**. We make systems only for you and to your measurements, so they cannot be returned.

## How to return an accessory
1. Write to info@tersun.com with your order number.
2. We tell you where to send or bring the product.
3. Once we have checked it, we refund the amount.

## Something is damaged or wrong?
Send us a photo and the order number, ideally right after delivery. We will sort it out with you.

## A complaint about an installed system
Call us or write a short note about what is wrong. Our service team will look at it; you find the warranty in the [Terms of sale](/page/terms).`,
  ),
  'pg-privacy': T(
    `Wir verwenden Ihre Daten nur, um Ihre Anfrage oder Bestellung zu bearbeiten.

## Welche Daten wir bekommen
- **Anfrage oder Termin:** Name, Telefon, Ort, Ihre Nachricht und, wenn Sie sie angeben, die E-Mail-Adresse
- **Bestellung:** zusätzlich die Lieferadresse und die Zahlungsart
- **Newsletter:** nur Ihre E-Mail-Adresse

## Wer sie sieht
Unser Team. An Dritte geben wir Daten nicht weiter, außer an Zahlungs- und Versanddienstleister, soweit sie für Ihre Bestellung nötig sind.

## Was Ihr Browser speichert
Warenkorb, Favoriten und die gewählte Sprache bleiben in Ihrem Browser, damit Sie sie beim nächsten Besuch wiederfinden. Sie können sie jederzeit in den Browsereinstellungen löschen.

## Ihre Rechte
Auskunft, Berichtigung und Löschung jederzeit unter info@tersun.com. Dort melden Sie sich auch vom Newsletter ab.`,
    `Të dhënat tuaja i përdorim vetëm për të përpunuar kërkesën ose porosinë.

## Cilat të dhëna marrim
- **Kërkesë ose termin:** emri, telefoni, qyteti, mesazhi juaj dhe, nëse e shënoni, adresa e e-mailit
- **Porosi:** edhe adresa e dërgesës dhe mënyra e pagesës
- **Newsletter:** vetëm adresa e e-mailit

## Kush i sheh
Ekipi ynë. Nuk i ndajmë me palë të treta, përveç ofruesve të pagesave dhe dërgesave, aq sa duhet për porosinë tuaj.

## Çfarë ruan shfletuesi juaj
Shporta, të preferuarat dhe gjuha e zgjedhur mbeten në shfletuesin tuaj, që t’i gjeni përsëri herën tjetër. Mund t’i fshini kurdo te cilësimet e shfletuesit.

## Të drejtat tuaja
Informim, korrigjim dhe fshirje në çdo kohë në info@tersun.com. Aty mund të çregjistroheni edhe nga newsletteri.`,
    `We only use your data to handle your enquiry or order.

## What data we receive
- **Enquiry or appointment:** name, phone, town, your message and, if you give it, your e-mail address
- **Order:** also the delivery address and payment method
- **Newsletter:** only your e-mail address

## Who sees it
Our team. We do not share data with third parties except payment and delivery providers, as far as your order requires it.

## What your browser stores
Your cart, favourites and chosen language stay in your browser so that you find them again next time. You can delete them at any time in your browser settings.

## Your rights
Access, correction and deletion at any time via info@tersun.com. You can also unsubscribe from the newsletter there.`,
  ),
};
