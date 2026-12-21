# Szilveszteri ivós játék — design (short)

**Intent:** a NYE drinking game for a group in one room, played on one shared screen (phone passed around / laptop on the table). All UI and cards in Hungarian.

**Approaches:** (A) one shared screen, single static page — *picked*: nothing to host, nothing to break at 23:58. (B) everyone joins on their own phone via room code — dropped: needs a realtime server.

**Goals**
- Setup: add 2–10 player names, Start.
- Game: one big card at a time, tap for next. Turns rotate through players; some cards name a second random player or everyone.
- Deck (~60 cards, Hungarian): Never Have I Ever ("Én még soha…"), Who's Most Likely To ("Ki a legvalószínűbb…" — everyone votes, the most-picked drinks), dares, rules that last until midnight, "2026 vs 2027" questions.
- Live clock in the corner; in the last 10 seconds before midnight it takes over the screen with a countdown, then "Boldog új évet — mindenki iszik!" with confetti.
- Look: dark/purple background, gold accents, confetti, big text readable across a room.

**Non-goals:** multi-device play, accounts, saving state, custom card editing, sound.

**Builder's calls:** single `index.html`, no dependencies; deck shuffled without repeats until exhausted; voting is done out loud (the card tells people to point), not tracked in the app.
