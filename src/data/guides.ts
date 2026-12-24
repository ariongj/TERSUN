import type { L10n } from '@/lib/types';

const T = (de: string, sq: string, en: string): L10n => ({ de, sq, en });

export interface CategoryGuide {
  /** what people ask before they buy */
  items: { q: L10n; a: L10n }[];
  /** the advice article that fits */
  post?: string;
  /** slugs of what it is usually combined with (shown on the product pages) */
  goesWith: string[];
}

/** Buying advice per category slug. Sizes and features are those of the catalogue (src/data/catalog.ts). */
export const GUIDES: Record<string, CategoryGuide> = {
  bioclimatic: {
    post: 'bioclimatic-vs-glass-roof',
    goesWith: ['zip-screen', 'led-light-kit', 'infrared-heater', 'smart-home-hub'],
    items: [
      {
        q: T('Wie groß kann sie werden?', 'Sa e madhe mund të jetë?', 'How large can it be?'),
        a: T(
          'Ein Modul misst 200–700 × 200–400 cm. Doppelt erreichen Sie bis zu 14 m Breite, noch größere Flächen lösen wir modular.',
          'Një modul ka 200–700 × 200–400 cm. Me dy module arrini deri në 14 m gjerësi, kurse sipërfaqet edhe më të mëdha i zgjidhim me sistemin modular.',
          'One module measures 200–700 × 200–400 cm. A double reaches up to 14 m in width, and larger areas are solved with the modular system.',
        ),
      },
      {
        q: T('Wohin läuft der Regen?', 'Ku shkon uji i shiut?', 'Where does the rain go?'),
        a: T(
          'Von den geschlossenen Lamellen in die Seitenrinnen und verdeckt durch die Pfosten nach unten.',
          'Nga fletat e mbyllura te ulluqet anësore dhe i fshehur përmes shtyllave poshtë.',
          'From the closed louvres into the side gutters and down out of sight through the posts.',
        ),
      },
      {
        q: T('Was passiert bei Wind?', 'Çfarë ndodh kur fryn era?', 'What happens in the wind?'),
        a: T(
          'Der Wind- und Regensensor gehört zum System und steuert das Dach automatisch.',
          'Sensori i erës dhe i shiut është pjesë e sistemit dhe e komandon çatinë automatikisht.',
          'The wind and rain sensor is part of the system and controls the roof automatically.',
        ),
      },
      {
        q: T('Wand oder freistehend?', 'E varur në mur apo e pavarur?', 'Wall-mounted or freestanding?'),
        a: T(
          'An der Wand verlängert sie das Haus und braucht weniger Pfosten. Freistehend passt sie in den Garten oder an den Pool.',
          'E varur në mur e zgjat shtëpinë dhe kërkon më pak shtylla. E pavarur vendoset në kopsht ose pranë pishinës.',
          'On the wall it extends the house and needs fewer posts. Freestanding it fits in the garden or by the pool.',
        ),
      },
    ],
  },
  'glass-roof': {
    post: 'bioclimatic-vs-glass-roof',
    goesWith: ['over-glass-awning', 'slide-premium', 'guillotine-premium', 'led-light-kit'],
    items: [
      {
        q: T('Welche Größen sind möglich?', 'Cilat madhësi janë të mundshme?', 'Which sizes are possible?'),
        a: T(
          'Breite 100–1050 cm, mit einem Feld je 350 cm, und Tiefe 100–400 cm.',
          'Gjerësia 100–1050 cm, me një fushë për çdo 350 cm, dhe shtrirja 100–400 cm.',
          '100–1050 cm wide, with one field per 350 cm, and 100–400 cm deep.',
        ),
      },
      {
        q: T('Welches Glas kann ich wählen?', 'Cilin xham mund ta zgjedh?', 'Which glass can I choose?'),
        a: T(
          'Sicherheitsglas in klar, als Milchglas oder getönt.',
          'Xham sigurie transparent, qumësht ose i errësuar.',
          'Safety glass: clear, frosted or tinted.',
        ),
      },
      {
        q: T('Wird es im Sommer nicht zu heiß?', 'A nxehet shumë gjatë verës?', 'Does it get too hot in summer?'),
        a: T(
          'Eine Markise über dem Glas hält die Sonne auf, bevor sie das Glas erwärmt. Sie lässt sich auch später ergänzen.',
          'Tenda mbi xham e ndal diellin para se ta nxehë xhamin. Mund ta shtoni edhe më vonë.',
          'An awning over the glass stops the sun before it heats the glass. You can also add it later.',
        ),
      },
      {
        q: T('Kann daraus ein Wintergarten werden?', 'A mund të bëhet kopsht dimëror?', 'Can it become a winter garden?'),
        a: T(
          'Ja, mit Slide- oder Guillotine-Wänden an den offenen Seiten.',
          'Po, me mure Slide ose Guillotine në anët e hapura.',
          'Yes, with Slide or Guillotine walls on the open sides.',
        ),
      },
    ],
  },
  awning: {
    post: 'bioclimatic-vs-glass-roof',
    goesWith: ['glass-roof-wall', 'wind-rain-sensor', 'zip-screen', 'led-light-kit'],
    items: [
      {
        q: T('Warum über dem Glas und nicht darunter?', 'Pse mbi xham dhe jo poshtë tij?', 'Why over the glass and not below it?'),
        a: T(
          'So trifft die Sonne zuerst auf das Tuch. Das Glas und der Platz darunter bleiben kühler.',
          'Kështu dielli bie së pari mbi pëlhurë. Xhami dhe vendi poshtë tij mbeten më të freskët.',
          'That way the sun hits the fabric first. The glass and the space below stay cooler.',
        ),
      },
      {
        q: T('Wie groß kann sie sein?', 'Sa e madhe mund të jetë?', 'How large can it be?'),
        a: T(
          '100–600 cm breit und 100–500 cm tief. Für breitere Dächer montieren wir sie doppelt.',
          'Gjerësi 100–600 cm dhe shtrirje 100–500 cm. Për çati më të gjera e montojmë dyshe.',
          '100–600 cm wide and 100–500 cm deep. For wider roofs we install a double awning.',
        ),
      },
      {
        q: T('Welches Tuch verwenden Sie?', 'Cilën pëlhurë e përdorni?', 'Which fabric do you use?'),
        a: T(
          'Sattler Texgard easy clean mit UV-Schutz und 5 Jahren Garantie.',
          'Sattler Texgard easy clean me mbrojtje UV dhe 5 vite garanci.',
          'Sattler Texgard easy clean with UV protection and a 5-year warranty.',
        ),
      },
      {
        q: T('Wie wird sie bedient?', 'Si komandohet?', 'How is it operated?'),
        a: T(
          'Mit Motor und Fernbedienung. Ein Wind- und Regensensor kann dazukommen.',
          'Me motor dhe telekomandë. Mund t’i shtohet edhe sensori i erës dhe i shiut.',
          'By motor and remote. A wind and rain sensor can be added.',
        ),
      },
    ],
  },
  guillotine: {
    post: 'terrace-all-year',
    goesWith: ['glass-roof-wall', 'glass-roof-freestanding', 'infrared-heater', 'remote-control-5ch'],
    items: [
      {
        q: T('Wie öffnet sich das Glas?', 'Si hapet xhami?', 'How does the glass open?'),
        a: T(
          'Ein Becker-Motor bewegt die Scheiben senkrecht. Halb geöffnet dient das Glas als Windschutz.',
          'Motori Becker i lëviz xhamat vertikalisht. Gjysmë i hapur, xhami shërben si mbrojtje nga era.',
          'A Becker motor moves the panels vertically. Half open, the glass works as a windbreak.',
        ),
      },
      {
        q: T('Wie viele Scheiben hat es?', 'Sa xhama ka?', 'How many panels does it have?'),
        a: T(
          'Das hängt von der Höhe ab: 2 Scheiben bei 150–200 cm, 3 bei 200–320 cm und 4 als Sondersystem bei 320–420 cm.',
          'Varet nga lartësia: 2 xhama për 150–200 cm, 3 për 200–320 cm dhe 4 si sistem special për 320–420 cm.',
          'It depends on the height: 2 panels for 150–200 cm, 3 for 200–320 cm and 4 as a special system for 320–420 cm.',
        ),
      },
      {
        q: T('Hält es die Wärme?', 'A e mban ngrohtësinë?', 'Does it keep the heat in?'),
        a: T(
          'Sie wählen zwischen Isolierglas und Sicherheitsglas, mit Low-E-Beschichtung.',
          'Zgjidhni midis termopanit dhe xhamit të sigurisë, me shtresë Low-E.',
          'You choose between insulated and safety glass, with a Low-E coating.',
        ),
      },
    ],
  },
  slide: {
    post: 'terrace-all-year',
    goesWith: ['glass-roof-wall', 'glass-roof-freestanding', 'infrared-heater', 'led-light-kit'],
    items: [
      {
        q: T('Wie viele Scheiben brauche ich?', 'Sa xhama më duhen?', 'How many panels do I need?'),
        a: T(
          'Das richtet sich nach der Breite: 2 Scheiben für 150–200 cm, 3 für 200–300, 4 für 250–400, 5 für 300–500, 6 für 400–600 und 8 für 500–800 cm.',
          'Varet nga gjerësia: 2 xhama për 150–200 cm, 3 për 200–300, 4 për 250–400, 5 për 300–500, 6 për 400–600 dhe 8 për 500–800 cm.',
          'It depends on the width: 2 panels for 150–200 cm, 3 for 200–300, 4 for 250–400, 5 for 300–500, 6 for 400–600 and 8 for 500–800 cm.',
        ),
      },
      {
        q: T('Wie hoch kann die Wand sein?', 'Sa i lartë mund të jetë muri?', 'How high can the wall be?'),
        a: T('100 bis 300 cm.', 'Nga 100 deri në 300 cm.', 'From 100 to 300 cm.'),
      },
      {
        q: T('Lässt sie sich abschließen?', 'A mbyllet me çelës?', 'Can it be locked?'),
        a: T(
          'Ja, es gibt sie mit Griffen und mit abschließbarem System. Geschoben wird von Hand, in beide Richtungen.',
          'Po, ekziston me doreza dhe me sistem kyçjeje. Shtyhet me dorë, në të dyja anët.',
          'Yes, it comes with handles and with a locking system. You slide it by hand, in both directions.',
        ),
      },
    ],
  },
  'zip-screen': {
    post: 'zip-screen-explained',
    goesWith: ['wind-rain-sensor', 'remote-control-5ch', 'bioclimatic-freestanding', 'glass-roof-wall'],
    items: [
      {
        q: T('Wo kann ich ihn montieren?', 'Ku mund të montohet?', 'Where can it be installed?'),
        a: T(
          'Für sich allein an Fenster und Fassade, am Glasdach, an der Pergola oder an der Bioclimatic.',
          'Veçmas te dritarja dhe fasada, te mbuloja e xhamit, te pergola ose te Bioclimatic.',
          'On its own at windows and façades, on a glass roof, on a pergola or on a Bioclimatic.',
        ),
      },
      {
        q: T('Hält er bei Wind?', 'A qëndron në erë?', 'Does it hold in the wind?'),
        a: T(
          'Ein Reißverschluss hält das Tuch auf beiden Seiten in der Schiene. Es bleibt straff, und seitlich entsteht kein Spalt.',
          'Zinxhiri e mban pëlhurën në shinë në të dyja anët. Ajo mbetet e tendosur dhe anash nuk krijohet hapësirë.',
          'A zip holds the fabric in the rail on both sides. It stays taut and leaves no gap at the sides.',
        ),
      },
      {
        q: T('Wie breit kann ein Screen sein?', 'Sa e gjerë mund të jetë një perde?', 'How wide can one screen be?'),
        a: T(
          '100–450 cm breit und 100–350 cm hoch. Größere Öffnungen teilen wir auf mehrere Screens auf.',
          'Gjerësi 100–450 cm dhe lartësi 100–350 cm. Hapjet më të mëdha i ndajmë në disa perde.',
          '100–450 cm wide and 100–350 cm high. We split larger openings into several screens.',
        ),
      },
    ],
  },
  accessories: {
    post: 'terrace-all-year',
    goesWith: [],
    items: [
      {
        q: T('Passt das Zubehör zu meinem System?', 'A i përshtaten aksesorët sistemit tim?', 'Do the accessories fit my system?'),
        a: T(
          'Das LED-Set passt an alle TERSUN-Dächer, der Wind- und Regensensor an Bioclimatic, Markise und ZIP-Screen. Unsicher? Rufen Sie uns an.',
          'Seti LED u përshtatet të gjitha çative TERSUN, kurse sensori i erës dhe i shiut Bioclimatic-ut, tendës dhe perdes Zip. Nuk jeni të sigurt? Na telefononi.',
          'The LED kit fits every TERSUN roof, and the wind and rain sensor fits Bioclimatic, awning and ZIP screen. Not sure? Give us a call.',
        ),
      },
      {
        q: T('Wie schnell kommt die Bestellung an?', 'Sa shpejt vjen porosia?', 'How fast does the order arrive?'),
        a: T(
          'In Kosovo in 1–2 Tagen, in Albanien und Nordmazedonien in 2–4 Tagen, in der EU in 4–7 Tagen.',
          'Në Kosovë për 1–2 ditë, në Shqipëri dhe Maqedoni të Veriut për 2–4 ditë, në BE për 4–7 ditë.',
          'In Kosovo in 1–2 days, in Albania and North Macedonia in 2–4 days, in the EU in 4–7 days.',
        ),
      },
      {
        q: T('Kann ich etwas zurückgeben?', 'A mund ta kthej një produkt?', 'Can I return something?'),
        a: T('Ja, unbenutzt innerhalb von 14 Tagen.', 'Po, të papërdorur brenda 14 ditëve.', 'Yes, unused within 14 days.'),
      },
    ],
  },
};

/** For the side-by-side comparison, by product slug: what each version is best for and where it stands. `size` only where the full list of sizes is too long for a table. */
export const COMPARE: Record<string, { best: L10n; place: L10n; size?: L10n }> = {
  'bioclimatic-wall': { best: T('Terrasse direkt am Haus', 'Tarracë ngjitur me shtëpinë', 'A terrace right by the house'), place: T('An der Hauswand', 'E varur në mur', 'On the house wall') },
  'bioclimatic-freestanding': { best: T('Garten, Pool oder Hof', 'Kopsht, pishinë ose oborr', 'Garden, pool or yard'), place: T('Freistehend', 'E pavarur', 'Freestanding') },
  'bioclimatic-double': { best: T('Breite Terrassen, mit zwei Lamellenfeldern', 'Tarraca të gjera, me dy fusha', 'Wide terraces, with two louvre fields'), place: T('Freistehend oder an der Wand', 'E pavarur ose e varur në mur', 'Freestanding or on the wall') },
  'bioclimatic-modular': { best: T('Große Flächen, zum Beispiel Gastronomie', 'Sipërfaqe të mëdha, p.sh. restorante', 'Large areas, for example restaurants'), place: T('Mehrere Module nebeneinander', 'Disa module pranë njëri-tjetrit', 'Several modules side by side') },
  'glass-roof-wall': { best: T('Terrasse direkt am Haus', 'Tarracë ngjitur me shtëpinë', 'A terrace right by the house'), place: T('An der Hauswand', 'E varur në mur', 'On the house wall') },
  'glass-roof-freestanding': { best: T('Sitzplatz im Garten oder am Pool', 'Vend për ulje në kopsht ose pranë pishinës', 'A seating area in the garden or by the pool'), place: T('Freistehend', 'E pavarur', 'Freestanding') },
  'glass-roof-l-shape': { best: T('Terrassen, die um die Hausecke gehen', 'Tarraca që kthehen rreth këndit të shtëpisë', 'Terraces that run around the corner of the house'), place: T('Über Eck', 'Me thyerje në kënd', 'Around the corner') },
  'over-glass-awning': { best: T('Schatten für ein Glasdach, das schon steht', 'Hije për mbulojën e xhamit që e keni tashmë', 'Shade for a glass roof you already have'), place: T('Über dem Glas', 'Mbi xham', 'Over the glass') },
  'glass-roof-with-awning': { best: T('Neues Dach mit Schatten und Licht in einem', 'Mbulojë e re me hije dhe dritë bashkë', 'A new roof with shade and light in one'), place: T('Glasdach, Markise und LED zusammen', 'Mbulojë, tendë dhe LED bashkë', 'Glass roof, awning and LED together') },
  'slide-premium': { best: T('Eine offene Seite unter einem Dach schließen', 'Për ta mbyllur një anë të hapur nën çati', 'Closing an open side under a roof'), place: T('Unter einem Dach', 'Nën një çati', 'Under a roof'), size: T('Breite 150–800 cm, Höhe 100–300 cm', 'Gjerësia 150–800 cm, lartësia 100–300 cm', 'Width 150–800 cm, height 100–300 cm') },
  'slide-winter-garden': { best: T('Die Terrasse ganz verglasen', 'Për ta mbyllur krejt tarracën me xham', 'Glazing the whole terrace'), place: T('Glasdach mit 3 Slide-Wänden und LED', 'Mbulojë xhami me 3 mure Slide dhe LED', 'Glass roof with 3 Slide walls and LED') },
  'zip-screen-facade': { best: T('Fenster und Glasfassaden', 'Dritare dhe fasada xhami', 'Windows and glass façades'), place: T('Außen vor dem Fenster', 'Jashtë, para dritares', 'Outside, in front of the window') },
  'zip-screen': { best: T('Offene Seiten einer Terrasse', 'Anët e hapura të tarracës', 'The open sides of a terrace'), place: T('Allein, am Glasdach, an der Pergola oder Bioclimatic', 'Veçmas, në mbulojë, në pergolë ose në Bioclimatic', 'On its own, on a glass roof, pergola or Bioclimatic') },
};
