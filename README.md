# Bluegrass Blueprint

Mandolins across bluegrass and genres before and after, drawn as 3D blueprints on one long wall, oldest to newest. The hatching follows a lamp you can drag. Open a mandolin to spin it, zoom in and see its dimensions.

**[Try it at jydesign.com/bluegrass-blueprint](https://jydesign.com/bluegrass-blueprint/)**, on a computer or a phone.

![The start of the wall on light paper, with five mandolins from about 1710 to 1917 hanging side by side above their names](images/wall.png)

A personal project that celebrates the musical heritage and the art of mandolin design.

## A closer look

Every mandolin opens with its story, its dimensions and links to its sources.

![The 1923 Gibson F-5 opened at an angle, with its scale and body width marked and its story in a side panel](images/f-5.png)

Turn a mandolin, zoom in for the details and move the lamp. This Dobro has moons and stars cut through its metal cover. And if you read this far: those strings are red for a reason. Try running your pointer across them, with the sound on.

![A close view of the Dobro Model 210 turned to show its side, with moons and stars in its round metal cover and its strings glowing red](images/dobro-close-up.png)

Switch to dark paper for a classic blueprint.

![The 1898 Orville Gibson on dark blue paper, with its pearl butterfly and star and crescent inlays](images/orville-dark.png)

## Run it

It is plain HTML and JavaScript with no build step, and everything it needs is in `site/`.

```
python3 -m http.server -d site 8000
```

Then open http://localhost:8000.

## The wall

| Year | Model |
| --- | --- |
| about 1710 | Roman mandolin (the early mandolin) |
| 1898 | Orville Gibson (carved by the founder) |
| about 1900 | Howe-Orme octave (the octave mandolin) |
| 1916 | Gibson K-4 (the mandocello) |
| 1917 | Gibson A-4 (the classic teardrop) |
| 1919 | Army-Navy Special (the plain flatback) |
| 1919 | Lyon & Healy (the two-point) |
| 1923 | Gibson F-5 (Bill Monroe’s mandolin) |
| 1923 | Gibson A-5 (the teardrop with f-holes) |
| 1927 | Embergher 5-bis (the Roman bowlback) |
| about 1930 | National Style 1 (the metal resonator) |
| about 1939 | Dobro Model 210 (the wooden resonator) |
| 1956 | Fender Mandocaster (four strings, solid body) |
| 1967 | Harmony H35 (the electric batwing) |

## What is where

| Folder | Contents |
| --- | --- |
| `site/` | The page. `geometry*.js` builds the instruments, `outline*.js` holds their shapes, `sound.js` makes the string sound and `app.js` runs the wall. |
| `site/lib/` | Three.js and the National Park font, each with its license. |
| `images/` | The screenshots in this readme. |
| `test/` | `shot.mjs` takes screenshots and reports page errors. `pitch.mjs` checks the tuning. Run `npm install` in this folder first. |

## Add a mandolin

Put its outline in a new `outline-*.js`, write a build function in a geometry file, add it to `WALL` in `site/geometry-more.js` in date order, and add its text to `site/index.html`.

## Accuracy and credits

The drawings are based on photos and measurements shared by museums, dealers, repairers and players, linked in each mandolin's panel. Where a measurement could not be found, it is an estimate, and the panel says so. No photos are included here.

The Roman mandolin and the Orville Gibson are drawn from public domain photos by The Metropolitan Museum of Art.

Made with [Three.js](https://threejs.org) (MIT license) and the [National Park](https://github.com/benhoepner/National-Park) typeface (SIL Open Font License).

## Copyright

© 2026 James Young ([jydesign.com](https://jydesign.com)). All rights reserved. Shared for viewing only. See [COPYRIGHT.md](COPYRIGHT.md).
