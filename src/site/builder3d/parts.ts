// What the parts of each system are called in the exploded view, and what they do. Sizes and facts are the ones of
// the TERSUN flyers (see the specs in data/catalog.ts). The names on the left are the ones viewer.js marks parts with.
import type { L10n } from '@/lib/types';
import type { SystemType } from './viewer';
import type { State } from './state';

const T = (de: string, sq: string, en: string): L10n => ({ de, sq, en });
type Part = { part: string; title: L10n; text: L10n };
const P = (part: string, title: L10n, text: L10n): Part => ({ part, title, text });

const LED = T('LED-Licht', 'Drita LED', 'LED light');
const SIDES: Record<string, Part> = {
  zip: P('side', T('ZIP-Screen', 'Perde Zip', 'ZIP screen'), T('Sattler-Tuch gegen Sonne und Wind', 'Shtof Sattler kundër diellit dhe erës', 'Sattler fabric against sun and wind')),
  guillotine: P('side', T('Guillotine-Glas', 'Xham Guillotine', 'Guillotine glass'), T('Glasflügel fahren automatisch senkrecht', 'Xhamat lëvizin automatikisht vertikalisht', 'Panels move vertically, automatically')),
  slide: P('side', T('Slide-Glas', 'Xham Slide', 'Slide glass'), T('Glaswände zum Schieben', 'Mure xhami rrëshqitëse', 'Sliding glass walls')),
  panel: P('side', T('Seitenpaneele', 'Panele anësore', 'Side panels'), T('Fester Sichtschutz aus Aluminium', 'Mbyllje fikse alumini', 'Fixed aluminium screen')),
};

const roof = (awning: boolean): Part[] => [
  ...(awning
    ? [
        P('fabric', T('Sattler-Tuch', 'Shtofi Sattler', 'Sattler fabric'), T('Schützt vor Sonne und Hitze', 'Mbron nga dielli dhe nxehtësia', 'Protects from sun and heat')),
        P('motor', T('Motorkasten', 'Kutia e motorit', 'Motor box'), T('17 × 15 cm · mit Motor und Fernbedienung', '17 × 15 cm · me motor dhe telekomandë', '17 × 15 cm · with motor and remote')),
        P('rails', T('Seitenprofile', 'Profilet anësore', 'Side profiles'), T('6,28 × 8 cm auf Halterungen 6 × 13 cm', '6,28 × 8 cm mbi mbajtëse 6 × 13 cm', '6.28 × 8 cm on stands of 6 × 13 cm')),
      ]
    : []),
  P('glass', T('Sicherheitsglas', 'Xham sigurie', 'Safety glass'), T('Klar, Milchglas oder getönt', 'Transparent, qumësht ose i errësuar', 'Clear, frosted or tinted')),
  P('rafters', T('Sparren', 'Trajet', 'Rafters'), T('6 × 12 cm · die Neigung führt das Wasser ab', '6 × 12 cm · pjerrtësia e largon ujin', '6 × 12 cm · the pitch carries the water off')),
  P('gutter', T('Regenrinne', 'Ulluku', 'Gutter'), T('14,7 × 18,8 cm · fängt das Wasser vorne auf', '14,7 × 18,8 cm · mbledh ujin përpara', '14.7 × 18.8 cm · collects the water at the front')),
  P('led', LED, T('Unter den Sparren, optional', 'Poshtë trajeve, opsionale', 'Under the rafters, optional')),
  P('posts', T('Pfosten', 'Shtyllat', 'Posts'), T('11 × 14,5 cm · das Wasser läuft verdeckt hindurch', '11 × 14,5 cm · uji kalon i fshehur përmes tyre', '11 × 14.5 cm · water drains through, out of sight')),
];

/** The parts of a configuration, in the order they leave (only the ones it has). */
export function partsOf(type: SystemType, state: State): Part[] {
  switch (type) {
    case 'bioclimatic': {
      const side = SIDES[String(state.values.side)];
      return [
        P('louvres', T('Aluminiumlamellen', 'Fletat e aluminit', 'Aluminium louvres'), T('Drehen sich und fahren zum Motor zurück', 'Rrotullohen dhe tërhiqen te motori', 'Turn, and retract back to the motor')),
        P('beams', T('Rahmen mit Rinne', 'Korniza me ulluk', 'Frame with gutter'), T('16 × 27 cm · sammelt das Regenwasser', '16 × 27 cm · mbledh ujin e shiut', '16 × 27 cm · collects the rainwater')),
        ...(state.values.led ? [P('led', LED, T('Lichtlinien im Rahmen, optional', 'Vija drite në kornizë, opsionale', 'Light lines in the frame, optional'))] : []),
        ...(side ? [side] : []),
        P('posts', T('Pfosten', 'Shtyllat', 'Posts'), T('16 × 16 cm · das Wasser läuft verdeckt hindurch', '16 × 16 cm · uji kalon i fshehur përmes tyre', '16 × 16 cm · water drains through, out of sight')),
      ];
    }
    case 'glassroof':
    case 'awning':
      return roof(type === 'awning' || state.preview > 0).filter((p) => p.part !== 'led' || state.values.led);
    case 'guillotine':
      return [
        P('panes', T('Glasflügel', 'Xhamat', 'Glass panels'), T('Fahren automatisch senkrecht', 'Lëvizin automatikisht vertikalisht', 'Move vertically, automatically')),
        P('sides', T('Seitenprofile', 'Profilet anësore', 'Side profiles'), T('13 × 10 cm · führen das Glas', '13 × 10 cm · udhëheqin xhamin', '13 × 10 cm · guide the glass')),
        P('motor', T('Motorkasten', 'Kutia e motorit', 'Motor box'), T('13,2 × 15,6 cm · mit Becker-Motor', '13,2 × 15,6 cm · me motor Becker', '13.2 × 15.6 cm · with a Becker motor')),
        P('sill', T('Schwelle', 'Pragu', 'Threshold'), T('13,2 × 4,2 cm', '13,2 × 4,2 cm', '13.2 × 4.2 cm')),
      ];
    case 'slide': {
      const n = Number(state.values.tracks) || 4;
      const wide = (n >= 6 ? n / 2 : n) > 3; // the 5-track profiles, as in viewer.js
      return [
        P('panes', T('Glaspaneele', 'Panelet e xhamit', 'Glass panels'), T('Greifen durch Aluminiumprofile ineinander', 'Kapen mes vete me profile alumini', 'Interlock through aluminium profiles')),
        P('sides', T('Seitenprofil', 'Profili anësor', 'Side profile'), T('2,5 × 2 cm', '2,5 × 2 cm', '2.5 × 2 cm')),
        P('top', T('Oberes Profil', 'Profili i lartë', 'Top profile'), wide ? T('19 × 3 cm · parallele Laufschienen', '19 × 3 cm · shina paralele', '19 × 3 cm · parallel tracks') : T('12,2 × 3 cm · parallele Laufschienen', '12,2 × 3 cm · shina paralele', '12.2 × 3 cm · parallel tracks')),
        P('sill', T('Schwelle', 'Pragu', 'Threshold'), wide ? T('17,1 × nur 1,7 cm hoch', '17,1 × vetëm 1,7 cm e lartë', '17.1 × only 1.7 cm high') : T('10,3 × nur 1,7 cm hoch', '10,3 × vetëm 1,7 cm e lartë', '10.3 × only 1.7 cm high')),
        P('handle', T('Griff', 'Doreza', 'Handle'), T('Mit Verriegelung', 'Me kyçje', 'With lock')),
      ];
    }
    case 'zip':
      return [
        P('fabric', T('Sattler-Tuch', 'Shtofi Sattler', 'Sattler fabric'), T('Hinaus sehen, von außen nicht hinein', 'Nga brenda shihet jashtë, nga jashtë jo brenda', 'See out; nobody sees in')),
        P('guides', T('Seitenprofile', 'Profilet anësore', 'Side profiles'), T('5 × 3,6 cm · halten das Tuch gespannt', '5 × 3,6 cm · e mbajnë shtofin të tensionuar', '5 × 3.6 cm · keep the fabric tensioned')),
        P('motor', T('Kasten mit Motor', 'Kutia me motor', 'Box with motor'), T('11 × 11 cm · mit Fernbedienung', '11 × 11 cm · me telekomandë', '11 × 11 cm · with remote')),
        P('bar', T('Endleiste', 'Fundori', 'Bottom bar'), T('4 × 5 cm', '4 × 5 cm', '4 × 5 cm')),
      ];
  }
}
