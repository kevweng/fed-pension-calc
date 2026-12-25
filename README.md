# Fed Pension Calc

Bilingual FERS pension estimator for federal employees, including regular FERS, LEO, and CBPO rules. All math runs in the browser. Nothing is uploaded.

Live site: https://kevweng.github.io/fed-pension-calc/

## Use

Open the live site, fill in service dates, birth date, and High-3 salary, then copy the share link to send a filled scenario.

On iPhone/Android, tap **Share → Add to Home Screen** (or **Install App**) to save it with an app icon and use it offline.

Independent tool — not affiliated with the U.S. Government, OPM, CBP, or DHS. This is an estimate only. It covers FERS, not CSRS. OPM makes the final determination.

## Local

```bash
node test.js
npx --yes serve .
```

## GitHub Pages

The site is static: `index.html` plus `calc.js`. GitHub Pages serves the `main` branch root.
