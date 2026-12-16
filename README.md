# Bevægelsesspil

Fire spil hvor kroppen er controlleren. Kameraet på computeren følger kroppen
(MediaPipe Pose i browseren), så børnene hopper, dukker sig, basker med armene og
danser foran skærmen. Billedet fra kameraet bliver i browseren og sendes ingen steder hen.

**Spil nu:** https://bevaegelsesspil.vercel.app

| Spil | Hvad man gør | Spillere |
|---|---|---|
| Stjernefangeren | Grib faldende stjerner med hænderne, hop når der står HOP | 1-2 |
| Rævespurten | Løb med ræven: træd til siden, hop over stammer, duk under bomme | 1 |
| Dragen Dunder | Bask med armene for at flyve, saml mønter, undgå tordenskyer | 1-2 |
| Frys! | Dans når musikken spiller, stå stille når den stopper | 1-2 |

## Brug

Åbn siden i Chrome, tryk **Tænd kameraet**, og vælg et spil (klik eller tast 1-4).
`M` = tilbage til menuen, `F` = fuld skærm. Alle spil kan også prøves med tastaturet.
Stil jer 2-3 meter fra skærmen, så hele kroppen kan ses.

## Opbygning

- `index.html`: menuen. Tænder kameraet én gang og deler det med spillet i en iframe.
- `spil/*.html`: hvert spil er én selvstændig HTML-fil og kan også åbnes direkte.
- `assets/`: baggrunde, figurer og menukort lavet med Higgsfield.

Ren HTML og JavaScript uden build-step. Vercel udgiver automatisk hver gang der skubbes til `main`.
