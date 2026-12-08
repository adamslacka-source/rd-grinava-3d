# RD Grinava – koncept sadových a záhradných úprav (štúdia)

Stav: koncept schválený používateľom 2026-12-08 s úpravami (bazén, tisový živý plot, ohnisko ostáva). Revízia 2 je zapracovaná nižšie.

Podklady: `zahrada.json` (súradnice modelu, m), `zahrada_navrh.png` (situácia). Generátor: `06_web/tools/zahrada_build.py` a `zahrada_plot.py`. Pracovný podklad, nie projekt sadových úprav.

## Orientácia (dôležité)
Pomenovanie fasád v `pudorys.json` („západná“, „južná“ ...) vychádza z listu A-1A, nie zo skutočných svetových strán. Podľa vlícovania na kataster (transform.py, rotácia −124,7°) platí:
- vstup (OW1) smeruje na **SSV** (azimut ≈ 35°),
- obývačka HS 14, jedáleň HS 16 a otvorená strana dvora smerujú na **JJZ** (≈ 215°),
- kuchyňa a HS 17 (T1) smerujú na **SZ** (≈ 305°), k poľnej ceste a viniciam,
- spálňové krídlo (OW8) je na **JV** (≈ 125°), 2,2 m od oporného múru suseda.

## Koncept
Záhrada sa sústreďuje na slnečnú stranu JJZ, kam sa dom otvára dvorom medzi krídlami. Dvor je dláždený ako jedna terasa (dlažba ako terasy T3–T6, rovnaká úroveň −0,020) a krytý pergolou s viničom (Grinava je vinohradnícka obec). Pergola dáva v lete tieň obývačke s 5 m presklením na JJZ, v zime bez listov slnko prepustí. Z dvora pokračuje tmavá žulová terasa k **bazénu 3,0 × 7,0 m**. Jeho os nadväzuje na dvor, takže z obývačky (HS 14) je bazén v priamom pohľade, a terasa ho prepája aj s terasou spálne T7. Bazén má slnko od juhu po západ celé popoludnie. Gledíčia s riedkou korunou je posunutá k SZ chodníku: jej koruna nie je nad bazénom a popoludňajší tieň padá na jedáleň, nie na vodu. Zvyšok trávnika ostáva na hru. Na západnom rohu je kruh s ohniskom: večerné slnko, výhľad na vinice a za ním skupina domácich krov. V južnom rohu je úžitková záhradka s tromi vyvýšenými záhonmi, drobným ovocím pri plote, domčekom na náradie a podzemnou šachtou technológie bazéna mimo pohľadov. Okolo domu vedie uzavretý okruh: chodník z parkoviska popri kuchyni do záhrady a štrková obchôdzka popri technickej miestnosti (TČ) a opornom múre. Súkromie celý rok chránia strihané vždyzelené tisové ploty pozdĺž poľnej cesty (SZ) a pri vstupe (SV). Hranicu na JZ zámerne nechávam nízku, aby z trávnika ostal výhľad na vinice. Materiály: tmavá dlažba ako na terasách, svetlé šľapáky, štrk, oceľový obrubník a antracit (pergola, domček). Všetko ladí s `materialy.md`.

## Prvky
Plochy sú vypočítané z geometrie v `zahrada.json`. Počty rastlín sú ODHAD podľa bežného sponu.

| Prvok | Výmera / počet | Druh / materiál | Pozn. |
|---|---|---|---|
| Trávnik (3 plochy) | 169,0 m² | hracia zmes odolná suchu (Festuca arundinacea, Lolium perenne, Poa pratensis) | hlavná plocha 96,1 m², predzáhradka 58,3 m², pás pri SZ plote 14,6 m² |
| Dvorová terasa | 23,6 m² | veľkoformátová tmavá dlažba (M14) | −0,020, nadväzuje na T3–T6; k trávniku schod 180 mm |
| **Bazén** (vodná plocha) | 21,0 m², 3,0 × 7,0 m | skimmerový bazén, hĺbka vody 1,35 m (ODHAD), hladina ≈ −0,12 (ODHAD) | z_base −0,200; voda 2,0 m od domu, 4,7 m od hranice (limity ≥ 2 / ≥ 1,5 m sú ODHAD, OVERIŤ statikom a v stavebnom konaní); 5,8 m od ohniska |
| Lem bazéna | 8,6 m², š. 0,40 m | tmavá žula / čadič, protišmykový povrch | horná hrana −0,020 = úroveň terás |
| Terasa pri bazéne | 8,8 m² | tmavá kamenná / žulová dlažba (M14), nie drevo | −0,020, prepája dvor, lem a T7 |
| Technologická šachta bazéna | 1 ks, 1,2 × 1,2 m, hĺbka ≈ 1,5 m (ODHAD) | podzemná, poklop v úrovni mlatu | v úžitkovej záhradke pri domčeku, potrubie ≈ 9 m (ODHAD); elektro a odvod praciej vody OVERIŤ |
| Pergola s viničom | 1 ks, 4,25 × 3,30 m, v. 2,60 m | oceľ antracit; Vitis vinifera (stolová odroda) | mimo previsu strechy 0,70 m |
| Chodník do záhrady (SZ) | 17,1 m², š. 0,80 m | svetlé šľapáky / dlažba v štrku | parkovisko → T1 → ohnisko |
| Obchôdzka (SV + JV) | 25,9 m², š. 0,80 m | štrk, oceľový obrubník | parkovisko → TČ → pozdĺž múru → záhradka |
| Okapové / štrkové pásy | 27,3 m² | štrk 16/32, š. 0,50 m pri fasáde | plus úzke zvyšky pri dome |
| Miesto s ohniskom | 12,5 m² (kruh Ø 4,0 m) | mlat; ohnisko Ø 0,9 m; 2 lavice 1,8 m | |
| Úžitková záhradka | 31,8 m² mlatu + 3 vyvýšené záhony (2,4 × 1,2 × 0,6 m; spolu 8,6 m²) | corten / drevo | |
| Záhradný domček | 1 ks, 1,4 × 2,0 m, v. 2,30 m | antracit + drevo | drobná stavba, OVERIŤ |
| Zástena smetných nádob | 1 ks, 1,4 × 1,9 m, v. 1,30 m | drevené lamely | pri parkovisku |
| Servisná plocha TČ | 3,2 m² | štrk + betónový podklad | poloha TČ ODHAD |
| Živý plot SZ | 11,2 m², dĺ. ≈ 20 m, v. 1,80 m | tis prostredný 'Hicksii' (Taxus × media 'Hicksii'), alternatíva tis obyčajný (Taxus baccata); ≈ 50–60 ks (2,5–3 ks/bm, ODHAD) | vždyzelený, súkromie od poľnej cesty |
| Živý plot SV (predzáhradka) | 4,5 m², dĺ. ≈ 7,4 m, v. 1,60 m | tis prostredný 'Hicksii' (Taxus × media 'Hicksii'); ≈ 20 ks (ODHAD) | vždyzelený. Tis je jedovatý (ihlice, semená) – deti by ho nemali ochutnávať, OVERIŤ s používateľom |
| Kríková skupina za ohniskom | 13,0 m², v. 2,0–3,0 m | drieň obyčajný (Cornus mas), kalina siripútková (Viburnum lantana), zob vtáčí (Ligustrum vulgare), ≈ 9 ks (ODHAD) | domáce druhy |
| Drobné ovocie | 7,1 m², v. 1,2–1,5 m | ríbezľa (Ribes rubrum), egreš (Ribes uva-crispa), malina (Rubus idaeus), ≈ 8 ks (ODHAD) | |
| Trvalkové záhony (5) | 46,5 m², ≈ 280–330 ks (6–7 ks/m², ODHAD) | slnko: Salvia nemorosa, Nepeta × faassenii, Salvia yangii, Calamagrostis 'Karl Foerster', Echinacea, Sesleria; sucho: Lavandula angustifolia, Hylotelephium; tieň: Hosta, Hakonechloa, Geranium macrorrhizum, Epimedium, Dryopteris | pri vstupe a pod múrom tieňomilné |
| Mulčované pásy | 10,6 m² | kôrový mulč | zvyšky pod 0,7 m pri plotoch |
| Solitér | 1 ks | gledíčia 'Skyline' (Gleditsia triacanthos f. inermis 'Skyline'), v dospelosti 10–12 m / 6–8 m (ODHAD) | posunutá k SZ chodníku; 4,5 m od domu, 4,7 m od hranice, koruna 1,3 m od lemu bazéna |
| Ovocný strom | 1 ks | jabloň, polokmeň (Malus domestica), 4,5 m / 4 m (ODHAD) | posunutá za koniec bazéna; 2,1 m od hranice (koruna mierne presahuje k poľu), 0,3 m od lemu bazéna |
| Viackmeň v predzáhradke | 1 ks | muchovník Lamarckov (Amelanchier lamarckii), 5 m / 4 m (ODHAD) | 6,4 m od domu, ≥ 3 m od vsaku 2 |
| Popínavá zeleň na múre | ≈ 26 m múru, ≈ 9 ks (ODHAD) | pavinič trojlaločný (Parthenocissus tricuspidata 'Veitchii') | |

Bilancia pozemku 840/6 (využiteľná plocha bez múru 829,6 m²): záhrada 444,3 m², dom + terasy + spevnená plocha z PD 385,3 m². Zeleň (trávnik, ploty, kry, záhony, mulč) má ≈ 262 m², teda ≈ 31 % pozemku. Pred bazénom to bolo ≈ 301 m² (36 %). Ide o ODHAD a podiel zelene treba OVERIŤ voči regulatívu ÚPN obce.

## Kontroly (výpočtom, shapely)
- Všetky polygóny ležia v parcele 840/6 (ESKN, GPKG) mimo oporného múru OK-MUR. Overené v lokálnych aj v modelových súradniciach.
- Žiadny polygón neprekrýva dom (obrys muriva + 35 mm sokel), piliere S1/S2, terasy T0–T7 ani spevnenú plochu a parkovanie z PD (`ok_plan` OK-POZ-PARKOVISKO). Terasy sú brané ako obálka variantov A a B.
- Plochy vrstvy `ground` sa navzájom neprekrývajú a spolu s domom a parkoviskom pokrývajú pozemok bez medzier (bilancia sedí na 0,01 m²).
- Kmene stromov stoja v trávniku a dospelé koruny nezasahujú nad previs strechy ani nad bazén a jeho lem. Pergola je mimo previsu.
- Bazén: voda je 4,72 m od hranice (limit 1,5 m, ODHAD) a 2,00 m od domu (limit 2,0 m, ODHAD). Voda, lem aj terasa sú v kontrole prekrytí ako plochy `ground`.

## Nejasnosti v podkladoch
- Podľa zadania majú T1/T5 vo variante B hĺbku 3,0 m. V `geom.py` (B_TERRACE_X) je však 3,0 m **šírka** pozdĺž fasády (X 9250–12250) a hĺbka ostáva 0,918 m. Návrh vychádza z `geom.py`. Ak majú byť terasy naozaj 3 m hlboké, dvorová terasa a chodník pri T1 sa musia posunúť: pri T1 je k hranici len ≈ 2,4 m, takže 3 m hlboká terasa sa pred HS 17 nezmestí – NEJEDNOZNAČNÉ.
- Polohu plochy pre smetné nádoby (položka 4 v A-1) ani polohu vonkajšej jednotky TČ z PD neviem presne odčítať. Navrhnuté polohy sú ODHAD.
- Vsaky 1 a 2 sú odčítané z A-1 s presnosťou ± 0,5 m (ODHAD). Nad vsakmi nie je strom.

## Otvorené otázky
1. ~~Bazén~~ – rozhodnuté (áno, 3 × 7 m). Otvorené ostáva: zakrytie (roleta / plachta) a zabezpečenie pre deti (oplotenie bazéna alebo bezpečnostné zakrytie)? Je bazén ohrievaný (TČ / solár) a je dno rovné alebo so svahom?
2. **Ploty:** necháme existujúci pletivový plot 1,3 m (podľa `ok_plan`) s tisom, alebo chceš na SZ a SV plný / lamelový plot? Kde má byť bránka z parkoviska do záhrady (navrhujem pri rohu kuchyne)?
3. **Parkovanie:** ostáva spevnená plocha z PD pre 3 autá bez prístrešku? Strom ani prístrešok na parkovisku nenavrhujem, lebo by to bola zmena PD.
4. **Úžitková záhradka:** chceš ju (záhony, drobné ovocie, domček)? Inak ju nahradí trávnik s trvalkami.
5. ~~Ohnisko~~ – ostáva. Chceš navyše gril alebo letnú kuchyňu pod pergolou?
6. **Závlaha:** automatická závlaha trávnika a záhonov, prípadne nádrž na dažďovú vodu namiesto časti vsaku? Lokalita je teplá a suchá.
7. ~~Živý plot~~ – rozhodnuté: tis. Zvoliť 'Hicksii' (stĺpovitý, rýchlejšie tvorí plot) alebo Taxus baccata? Pozor, tis je jedovatý pre deti a zvieratá (napr. psa).
