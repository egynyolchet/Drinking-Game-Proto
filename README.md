# Szilveszteri Ivós Játék

New Year's Eve drinking game in Hungarian. Online: one player creates a room, the others join with the 4-letter code on their own phones. Falls back to one shared phone ("Inkább egy telefonon játszunk").

- Host it anywhere static (e.g. GitHub Pages); everyone opens the same link. Phones connect through the free public PeerJS server.
- `?teszt` — midnight countdown starts 15 s after loading.
- `?peer=host:port` — use your own PeerServer instead of the public one.
- Tests: `node test.js`
