# Bevægelsesspil

Ni spil hvor kroppen er controlleren. Kameraet på computeren følger kroppen
(MediaPipe Pose i browseren), så børnene hopper, dukker sig, basker med armene og
danser foran skærmen. Billedet fra kameraet bliver i browseren og sendes ingen steder hen.

**Spil nu:** https://bevaegelsesspil.vercel.app

| Spil | Hvad man gør | Spillere |
|---|---|---|
| Stjernefangeren | Grib stjernerne med hænderne, hop når der står HOP | 1-2 |
| Rævespurten | Træd til siden for at skifte bane, hop over stammer, duk under bomme | 1 |
| Dragen Dunder | Bask med armene for at stige, fang mønter, undgå tordenskyer | 1-2 |
| Frys! | Dans når musikken spiller, stå stille når den stopper | 1-2 |
| Papirpiloten | Fold et papirfly med hænderne, kast det, og styr det | 1 |
| Skyflyveren | Hold armene som vinger, og flyv gennem ringene | 1 |
| Hækkeløbet | Hop, når en hæk nærmer sig | 1-4 |
| Piratbugten | Læn dig mod guldmønten, og undgå kanonkuglen | 1-4 |
| Raketkapløbet | Løft skiftevis venstre og højre hånd for at flyve højere | 1-4 |

## Brug

Åbn siden i Chrome, tryk **Tænd kamera**, og vælg et spil med hænderne, et klik eller tast 1-9.
`M` = tilbage til menuen, `F` = fuld skærm. Spillene kræver kamera.
Stil jer 2-3 meter fra skærmen, så hele kroppen kan ses.

Et spillerfoto er valgfrit. Det bliver i fanen og forsvinder, når siden lukkes eller genindlæses.

## Opbygning

- `index.html`, `menu.css`, `menu.js`: menuen og spillerfotoet. Kameraet deles med spillene.
- `spil/*.html`: en side til hvert spil. Koden ligger i `spil/*.js`.
- `assets/`: baggrunde, figurer, menukort og skrifttypen Baloo 2.

Ren HTML og JavaScript uden build-step. Vercel udgiver automatisk hver gang der skubbes til `main`.
