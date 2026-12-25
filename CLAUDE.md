# Arbeitsregeln für Harfimon

- **Immer auf `main` arbeiten:** direkt auf `main` committen und pushen, keine eigenen Zweige, kein Pull Request (Wunsch des Besitzers).
- `main` ist die veröffentlichte Spielseite (GitHub Pages). Vor jedem Push: `npm run build`, `npm test`, `npm run test:browser`.
- `game.js` und die Version in `sw.js` erzeugt `build.mjs`; nicht von Hand ändern, aber immer mit committen.
- Das Spiel ist für Kinder ab etwa 5 Jahren: große Knöpfe, wenig Text, Arabisch mit Vokalzeichen.
- Geteilte Formen und Materialien mit `keep()` markieren, sonst gibt `disposeTree()` sie mit frei.
