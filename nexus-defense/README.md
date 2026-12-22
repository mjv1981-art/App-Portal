# NEXUS DEFENSE

A futuristic tower defense game. Pure HTML5 canvas and vanilla JavaScript —
no build step, no dependencies, no network calls.

## How to run

Open `index.html` in any modern browser. Double-clicking the file works.

If your browser restricts local files, serve the folder instead:

    python3 -m http.server 8000

then open http://localhost:8000

## Files

- `index.html` — page shell, HUD and all CSS
- `game.js` — the whole engine: pathing, towers, enemies, waves, super weapons

## Playing

- Pick a threat level on the start screen: RECRUIT, OPERATOR or VETERAN.
- Build towers on the grid near the conduit. Vulcans cannot hit flyers;
  Missiles, Cryo and Lasers can.
- Flyers follow the dashed air corridor, which cuts the conduit's corners.
- Three super weapons recharge over the run. They are meant to turn a
  collapsing wave around, not to chip away at one.
- Hotkeys: 1-4 build, U upgrade selected, Space call wave, P pause,
  and the on-screen legend lists the rest.

## Accessibility

Screen shake, flash and motion can each be turned off in the settings strip
below the board. Flashing is capped at three per second.
