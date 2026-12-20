# Nejlevnější jízdenky

Webová aplikace, která najde spoje veřejné dopravy v ČR a spočítá nejlevnější kombinaci jízdenek – rozdělí trasu mezi krajské tarify (DÚK), Flexi jízdenky ČD a jízdné u řidiče.

**Spustit:** https://jirka123soukup.github.io/jizdenky/

- Spoje: [Transitous](https://transitous.org) (MOTIS 2 API), [zdroje dat](https://transitous.org/sources/), mapová data © přispěvatelé OpenStreetMap.
- Ceny a pravidla tarifů: `engine.js` → objekt `TARIFY`. Ceny označené ≈ jsou odhad.
- Čistě statická stránka (HTML + JS), bez serveru.

Licence: MIT
