# BEAT-BLOOM

A beautiful next-generation rhythm game.

## Play

Once GitHub Pages is enabled, open:

https://yuyake1212.github.io/BEAT-BLOOM/

## Controls

- PC: `D`, `F`, `J`, `K`
- Mobile / tablet: tap the four lanes
- `Esc`: leave the current game

## Current build

- Song selection: Aurora Drive / Deep Blue / Candy Sunset / Bloom Theme
- Bloom Theme loads the user's original 30-second MP3 from `assets/bloom-theme.mp3`
- Four-lane rhythm gameplay
- PERFECT / GREAT / GOOD / MISS judgments
- Score, combo, accuracy and result screen
- Original synthesized sound using the Web Audio API
- Custom MP3 playback for Bloom Theme
- Responsive layout for desktop and mobile

No Firebase or paid backend is required. Game audio is generated in the browser, so the first version does not need external music files.

## Project

- `index.html`: app structure
- `css/style.css`: visual design and responsive layout
- `js/game.js`: song data, audio, rhythm chart and gameplay
