# Szilveszteri ivós játék

Hungarian New Year's Eve drinking game, v3.0. One player creates a room and the others join with a 4-letter code (or the invite link / QR code) on their own phones. It also works on one phone passed around ("Inkább egy telefonon játszunk"), which is the fallback if the connection fails.

Static files only: no build step, no backend, no accounts. GitHub Pages serves it; phones talk to each other directly through the free public PeerJS server.

## Files

| File | What it does |
|---|---|
| `game.js` | The cards (118 normal, 120 spicy), deck settings (categories, spicy mix, water break, custom cards), turn order, timer presets, the midnight countdown. No DOM. |
| `party.js` | The room: every action goes through `apply()`, which checks the message, the sender and the game state on the host. Votes, reactions, rules until midnight, punishment lock, undo, pause, kick, task timer, stats and awards, session restore. No DOM. |
| `app.js` | Screens, rendering, PeerJS networking (host and guests, reconnecting), session restore, swipe, wake lock, QR, midnight dialog, confetti. Text from players goes in with `textContent` only. |
| `sound.js` | Sound effects made with the Web Audio API (no audio files) and vibration where supported. |
| `styles.css` | The "Midnight Velvet & Champagne Gold" design. |
| `vendor/` | PeerJS and a small QR code generator (both MIT). |
| `card-*.jpg`, `favicon.svg`, `apple-touch-icon.png` | Card art and icons. |

## Handy URL parameters

- `?szoba=ABCD` opens the join tab with the code filled in (the invite link and QR code use this).
- `?teszt` starts the midnight countdown 15 seconds after loading.
- `?peer=host:port` uses your own PeerServer instead of the public one.

## Tests

`node test.js` checks the cards, the deck settings, turn order across joins, leaves and reconnects, votes, reactions, the punishment lock, custom cards, the countdown and the awards.
