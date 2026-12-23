import type { L10n } from '@/lib/types';

const T = (de: string, sq: string, en: string): L10n => ({ de, sq, en });

/** The seeded advice articles, by post id. Every size and feature in them is one of the catalogue (src/data/catalog.ts). */
export const ARTICLES: Record<string, { body: L10n; readMinutes: number }> = {
  'post-bioclimatic': {
    readMinutes: 2,
    body: T(
      `Beide Dächer halten den Regen von der Terrasse fern. Der Unterschied liegt bei Licht und Luft: Die bioklimatische Pergola öffnen und schließen Sie, das Glasdach lässt das Tageslicht immer herein.

## Bioklimatische Pergola: ein Dach, das sich bewegt
Das Dach besteht aus Aluminiumlamellen, die sich drehen und bis zum Motor zurückfahren. Bei starker Sonne stellen Sie sie so, dass Schatten entsteht und die warme Luft nach oben abzieht. Bei Regen schließen Sie sie: Das Wasser läuft in die Seitenrinnen und verdeckt durch die Pfosten ab. Der Wind- und Regensensor gehört zum System.

- Ein Modul: 200–700 × 200–400 cm
- Für größere Flächen: doppelt oder modular
- Freistehend im Garten oder an der Hauswand
- 5 Jahre Garantie

## Glasdach: Tageslicht das ganze Jahr
Sicherheitsglas schützt vor Regen, Schnee und Wind, und der Raum hinter der Terrasse bleibt hell. Das Glas gibt es klar, als Milchglas oder getönt. Die Dachneigung führt das Wasser in die Rinne und durch die Pfosten nach unten.

- Breite 100–1050 cm, ein Feld je 350 cm
- An der Wand, freistehend oder über Eck
- LED unter den Sparren auf Wunsch
- 2 Jahre Garantie

## Welches passt zu Ihnen?
- **Heiße Südterrasse:** bioklimatische Pergola, weil Sie Schatten und Luft selbst einstellen.
- **Der Raum dahinter braucht Licht:** Glasdach.
- **Sie möchten später einen Wintergarten:** Glasdach mit [Slide](/shop/slide)- oder [Guillotine](/shop/guillotine)-Wänden.
- **Glasdach ja, aber die Sonne stört:** eine [Markise über dem Glas](/shop/awning) hält die Hitze draußen.

> Im [3D-Builder](/3d) stellen Sie beide in Ihren Maßen auf und sehen gleich den Richtpreis.`,
      `Të dyja e mbrojnë tarracën nga shiu. Dallimi është te drita dhe ajri: pergolën bioklimatike e hapni dhe e mbyllni sipas dëshirës, kurse mbuloja e xhamit e lë gjithmonë dritën të hyjë.

## Pergola bioklimatike: çatia që lëviz
Çatia përbëhet nga fleta alumini që rrotullohen dhe tërhiqen deri te motori. Me diell të fortë i ktheni aq sa të keni hije, ndërsa ajri i nxehtë del lart. Kur bie shi, i mbyllni: uji kalon te ulluqet anësore dhe zbret i fshehur përmes shtyllave. Sensori i erës dhe i shiut është pjesë e sistemit.

- Një modul: 200–700 × 200–400 cm
- Për sipërfaqe më të mëdha: dyshe ose modulare
- E pavarur në kopsht ose e varur në mur
- 5 vite garanci

## Mbuloja e xhamit: dritë gjatë gjithë vitit
Xhami i sigurisë mbron nga shiu, bora dhe era, ndërsa dhoma pas tarracës mbetet e ndritshme. Xhamin e zgjidhni transparent, qumësht ose të errësuar. Pjerrtësia e çatisë e çon ujin në ulluk dhe poshtë përmes shtyllave.

- Gjerësia 100–1050 cm, një fushë për çdo 350 cm
- E varur në mur, e pavarur ose me thyerje në kënd
- LED poshtë trajeve sipas dëshirës
- 2 vite garanci

## Cila ju përshtatet?
- **Tarracë në jug, me shumë nxehtësi:** pergola bioklimatike, sepse hijen dhe ajrin i rregulloni vetë.
- **Dhoma pas tarracës ka nevojë për dritë:** mbuloja e xhamit.
- **Më vonë doni kopsht dimëror:** mbuloja e xhamit me mure [Slide](/shop/slide) ose [Guillotine](/shop/guillotine).
- **Doni xham, por ju shqetëson dielli:** [tenda mbi xham](/shop/awning) e mban nxehtësinë jashtë.

> Në [3D Builder](/3d) i provoni të dyja me masat tuaja dhe e shihni menjëherë çmimin orientues.`,
      `Both roofs keep the rain off your terrace. The difference is light and air: a bioclimatic pergola opens and closes, while a glass roof always lets the daylight in.

## Bioclimatic pergola: a roof that moves
The roof is made of aluminium louvres that turn and retract all the way to the motor. In strong sun you set them so that you get shade while the hot air escapes upwards. When it rains you close them: the water runs into the side gutters and drains out of sight through the posts. The wind and rain sensor is part of the system.

- One module: 200–700 × 200–400 cm
- For larger areas: double or modular
- Freestanding in the garden or fixed to the house
- 5-year warranty

## Glass roof: daylight all year
Safety glass protects from rain, snow and wind, and the room behind the terrace stays bright. Choose clear, frosted or tinted glass. The roof pitch takes the water to the gutter and down through the posts.

- 100–1050 cm wide, one field per 350 cm
- Wall-mounted, freestanding or around a corner
- LED under the rafters if you like
- 2-year warranty

## Which one suits you?
- **A hot, south-facing terrace:** the bioclimatic pergola, because you control shade and air yourself.
- **The room behind needs light:** the glass roof.
- **You want a winter garden later:** the glass roof with [Slide](/shop/slide) or [Guillotine](/shop/guillotine) walls.
- **Glass, but the sun bothers you:** an [awning over the glass](/shop/awning) keeps the heat out.

> In the [3D Builder](/3d) you can set up both in your own size and see the guide price straight away.`,
    ),
  },
  'post-zip': {
    readMinutes: 2,
    body: T(
      `Ein einfaches Rollo hängt frei: Bei Wind schlägt es, und an den Seiten bleibt ein Spalt. Beim ZIP-Screen läuft das Tuch auf beiden Seiten mit einem Reißverschluss in einer Schiene.

## Was der Reißverschluss ändert
- **Straff bei Wind:** Das Tuch wird auf ganzer Höhe gehalten und flattert nicht.
- **Keine Spalten:** Insekten bleiben draußen, und die tiefe Sonne kommt nicht seitlich herein.
- **Schön anzusehen:** Das Tuch hängt glatt, ohne Falten.

## Tuch und Antrieb
Wir verwenden Tücher von Sattler mit 5 Jahren Garantie. Ein Motor bewegt den Screen, Sie bedienen ihn mit der Fernbedienung. Auf Wunsch fährt ein [Wind- und Regensensor](/product/wind-rain-sensor) ihn von selbst ein.

## Maße
- Breite 100–450 cm, Höhe 100–350 cm
- Breitere Öffnungen teilen wir auf mehrere Screens auf
- Kasten 11 × 11 cm, Seitenschiene 5 × 3,6 cm

## Wo er passt
Vor Fenster und Fassade, am Glasdach, an der Pergola oder an der bioklimatischen Pergola. So wird aus einem offenen Dach an windigen Tagen und am Abend ein geschützter Platz.

> Sehen Sie sich den [ZIP-Screen im 3D-Builder](/3d?system=zip) an und fahren Sie ihn dort auf und zu.`,
      `Një rul i zakonshëm varet i lirë: era e përplas dhe anash mbetet hapësirë. Te perdja Zip, pëlhura lëviz në të dyja anët me zinxhir brenda një shine.

## Çfarë ndryshon zinxhiri
- **E tendosur në erë:** pëlhura mbahet në gjithë lartësinë dhe nuk valëvitet.
- **Pa hapësira:** insektet mbeten jashtë dhe dielli i ulët nuk hyn nga anët.
- **E bukur për syrin:** pëlhura qëndron e lëmuar, pa rrudha.

## Pëlhura dhe motori
Përdorim shtofa Sattler me 5 vite garanci. Perden e lëviz motori dhe ju e komandoni me telekomandë. Sipas dëshirës, [sensori i erës dhe i shiut](/product/wind-rain-sensor) e mbledh vetë.

## Masat
- Gjerësia 100–450 cm, lartësia 100–350 cm
- Hapjet më të gjera i ndajmë në disa perde
- Kutia 11 × 11 cm, shina anësore 5 × 3,6 cm

## Ku montohet
Para dritares dhe fasadës, te mbuloja e xhamit, te pergola ose te pergola bioklimatike. Kështu një çati e hapur bëhet vend i mbrojtur në ditët me erë dhe në mbrëmje.

> Shikojeni [perden Zip në 3D Builder](/3d?system=zip) dhe hapeni e mbylleni vetë.`,
      `An ordinary blind hangs loose: it flaps in the wind and leaves a gap at the sides. On a ZIP screen the fabric runs in a rail on both sides, held by a zip.

## What the zip changes
- **Taut in the wind:** the fabric is held over its full height and does not flap.
- **No gaps:** insects stay out and the low sun does not come in from the side.
- **Good to look at:** the fabric hangs smooth, without creases.

## Fabric and motor
We use Sattler fabrics with a 5-year warranty. A motor moves the screen and you operate it by remote. If you like, a [wind and rain sensor](/product/wind-rain-sensor) retracts it by itself.

## Sizes
- 100–450 cm wide, 100–350 cm high
- We split wider openings into several screens
- Box 11 × 11 cm, side rail 5 × 3.6 cm

## Where it fits
In front of windows and façades, on a glass roof, on a pergola or on a bioclimatic pergola. It turns an open roof into a sheltered place on windy days and in the evening.

> Look at the [ZIP screen in the 3D Builder](/3d?system=zip) and open and close it yourself.`,
    ),
  },
  'post-winter': {
    readMinutes: 2,
    body: T(
      `Ein Dach allein verlängert den Sommer um ein paar Wochen. Mit Glas an den Seiten, Wärme und Licht nutzen Sie die Terrasse auch im Winter. So gehen Sie Schritt für Schritt vor.

## 1. Seiten schließen
Der Wind kühlt eine Terrasse am stärksten aus. Zwei Systeme halten ihn draußen, ohne die Sicht zu nehmen:

- **[Slide Luxury](/shop/slide):** 2 bis 8 Scheiben, die Sie von Hand in beide Richtungen schieben, für Öffnungen von 150 bis 800 cm, auch abschließbar.
- **[Guillotine](/shop/guillotine):** Scheiben, die der Becker-Motor nach oben und unten bewegt. Halb geöffnet dient das Glas als Windschutz.

## 2. Wärme dorthin, wo Sie sitzen
Ein [Infrarot-Heizstrahler](/product/infrared-heater) wärmt Menschen und Möbel direkt und nicht erst die Luft. Mit 2000 W und Schutzart IP65 ist er für den Einbau im Profil gemacht und sofort warm.

## 3. Licht für die langen Abende
Warmweiße [LED](/product/led-light-kit) mit 3000 K im Rahmen und in den Lamellen lässt sich dimmen und an TERSUN-Dächern nachrüsten.

## 4. Vor dem Winter prüfen
- Laub aus den Rinnen entfernen, damit das Wasser abläuft
- Schienen und Dichtungen reinigen
- Glas und Profile mit einem milden Mittel abwischen

> Alles in einem: Der [Slide-Wintergarten](/product/slide-winter-garden) bringt Glasdach, drei Slide-Wände und LED zusammen.`,
      `Vetëm çatia e zgjat verën për disa javë. Me xham anash, ngrohje dhe dritë, tarracën e përdorni edhe në dimër. Ja si ta bëni hap pas hapi.

## 1. Mbyllni anët
Era e ftoh tarracën më shumë se çdo gjë tjetër. Dy sisteme e mbajnë jashtë pa jua zënë pamjen:

- **[Slide Luxury](/shop/slide):** 2 deri në 8 xhama që i shtyni me dorë në të dyja anët, për hapje nga 150 deri në 800 cm, edhe me kyçje.
- **[Guillotine](/shop/guillotine):** xhama që motori Becker i lëviz lart e poshtë. Gjysmë i hapur, xhami shërben si mbrojtje nga era.

## 2. Ngrohtësi aty ku uleni
[Ngrohësi infra i kuq](/product/infrared-heater) i ngroh drejtpërdrejt njerëzit dhe mobiliet, jo së pari ajrin. Me 2000 W dhe mbrojtje IP65, është bërë për montim në profil dhe ngroh menjëherë.

## 3. Dritë për mbrëmjet e gjata
[LED e bardhë e ngrohtë](/product/led-light-kit) me 3000 K në profil dhe në fleta ka dimer dhe mund të shtohet edhe më vonë te çatitë TERSUN.

## 4. Kontrolli para dimrit
- Hiqni gjethet nga ulluqet që uji të rrjedhë lirshëm
- Pastroni shinat dhe guarnicionet
- Fshini xhamin dhe profilet me një mjet të butë

> Gjithçka bashkë: [Kopshti Dimëror Slide](/product/slide-winter-garden) bashkon mbulojën e xhamit, tri mure Slide dhe LED.`,
      `A roof alone makes summer a few weeks longer. With glass at the sides, heat and light you can use your terrace in winter too. Here is how, step by step.

## 1. Close the sides
Nothing cools a terrace down like wind. Two systems keep it out without taking your view:

- **[Slide Luxury](/shop/slide):** 2 to 8 panels that you slide by hand in both directions, for openings from 150 to 800 cm, lockable if you like.
- **[Guillotine](/shop/guillotine):** panels that the Becker motor moves up and down. Half open, the glass works as a windbreak.

## 2. Heat where you sit
An [infrared heater](/product/infrared-heater) warms people and furniture directly instead of the air first. With 2000 W and IP65 protection it is made to be fitted into the profile, and it is warm at once.

## 3. Light for long evenings
Warm-white [LED](/product/led-light-kit) at 3000 K in the frame and louvres can be dimmed and added later to any TERSUN roof.

## 4. Check before winter
- Clear leaves from the gutters so the water can drain
- Clean the rails and seals
- Wipe the glass and profiles with a mild cleaner

> All in one: the [Slide winter garden](/product/slide-winter-garden) combines a glass roof, three Slide walls and LED.`,
    ),
  },
};
