<div align="center">

# papel-picado

**Mexican paper banners for any website, with one HTML tag.**

The paper moves with the wind, and its shadow falls on your page.

[**Try it and cut your own**](https://saadjaime23-droid.github.io/papel-picado/) · [Español](README.es.md)

![Writing FELIZ 2027 on the banner, then cutting a sheet of folded paper and hanging it](docs/demo.gif)

</div>

```html
<script type="module" src="https://saadjaime23-droid.github.io/papel-picado/papel-picado.js"></script>

<papel-picado text="VIVA|MÉXICO"></papel-picado>
```

That is all. There is nothing to configure, no dependencies and no build step. It is 19 KB compressed.

## What it does

- **It behaves like tissue paper.** Every sheet is a small cloth simulation. The wind comes in gusts, the pointer moves the air when it passes, and scrolling shakes the string.
- **Its shadow is real.** The light goes through the holes and falls on whatever is behind: your title, your photos, your buttons.
- **It writes.** One letter per sheet, with accents, Ñ, numbers and hearts. The letters are drawn for this project, so there is no font to load.
- **It has eight designs**, and [a table to cut your own](https://saadjaime23-droid.github.io/papel-picado/#workshop): fold the paper, choose a chisel, strike. The design fits in a short piece of text that you can put in a link or in the tag.
- **It can be cut for real.** Your sheet downloads as an SVG in millimetres for a cutting machine.
- **It stays out of the way.** It does not catch clicks, stops when it is not on the screen, stays still if the device asks for less motion, and tells screen readers what it says.

![Seven of the designs hanging from a string](docs/designs.png)

## Attributes

All of them are optional, and you can change them at any moment.

| Attribute | Example | What it does |
| --- | --- | --- |
| `text` | `"VIVA\|MÉXICO"` | One letter per sheet. A `\|` starts another string. A space becomes a picture. |
| `designs` | `"flor calavera"` | `flor`, `calavera`, `palomas`, `corazon`, `estrella`, `sol`, `nopal`, `maguey`, or your own sheet: `~` and its text. |
| `colors` | `"#e4007c, gold"` | Any CSS colours, in order. |
| `strings` | `"3"` | How many strings, up to 6. |
| `size` | `"110"` | Width of each sheet in pixels. Without it, it adapts to the screen. |
| `wind` | `"0.5"` | From 0, no wind, to 1, a windy day. |
| `shadow` | `"0.34"` | How dark the shadow is. 0 takes it away. |
| `sag` | `"60"` | How far the string hangs in the middle, in pixels. |
| `thread` | `"white"` | Colour of the string. |

The element is as tall as the banner, so the page flows below it. To hang it over your page instead, use CSS:

```css
papel-picado { position: absolute; inset: 0 0 auto; z-index: 10; }
```

### From JavaScript

```js
import { namedSheet, toSVG } from './papel-picado.js';

document.querySelector('papel-picado').blow(400, 120, 800, 0); // a puff of air at x, y with a speed
toSVG(namedSheet('calavera'), { width: 200 });                 // an SVG file, 200 mm wide
```

### Your own copy

Download [`dist/papel-picado.js`](dist/papel-picado.js) and serve it from your site. It asks for nothing else and sends nothing anywhere.

## How it works

1. **A sheet is a grid of pixels**, one bit each: paper or hole. That makes the difficult question easy: after each cut, [a flood fill](src/paper.js) from the top edge finds what is still attached. What is not, falls. If a design needs that piece, a thin bridge of paper is added along the shortest way across the hole, as in a stencil.
2. **The paper is points joined by threads** ([Verlet integration](src/cloth.js)), 99 per sheet, pushed by a wind that travels from left to right. No physics engine.
3. **WebGL 2 draws everything in three calls** ([`draw.js`](src/draw.js)): the sheets seen from the sun onto the wall, blurred, for the shadow; the strings; and the sheets, lit from both sides, because tissue paper glows when the light is behind it.
4. **For the cutting machine**, the outline of the pixels is [walked and smoothed](src/trace.js) back into curves.

The tests check, among other things, that no design or letter has a loose piece, that the paper does not stretch in a gale, and that a broken link never breaks the page.

## Good to know

- It needs WebGL 2, which current versions of Chrome, Edge, Firefox and Safari have. Without it, the banner hangs still.
- Each `<papel-picado>` is one WebGL canvas, and browsers allow around 16 per page. For many strings, use one tag with `strings`.
- At very small sizes, under 50 pixels per sheet, the letters are hard to read.

## The real thing

Papel picado is a living craft. San Salvador Huixcolotla, in Puebla, is considered its birthplace: families there cut 40 or 50 sheets of tissue paper at a time with a hammer and small chisels called *fierritos*, and in 1998 the state declared it [part of its cultural heritage](https://en.wikipedia.org/wiki/Papel_picado). This project is a homage, not a substitute. For a party, buy it from the people who make it by hand.

## From the same street

[alebrijes](https://github.com/saadjaime23-droid/alebrijes), a creature for each name · [rotulista](https://github.com/saadjaime23-droid/rotulista), hand-painted signs that paint themselves · [azulejos](https://github.com/saadjaime23-droid/azulejos), a wall of Mexican tile for each name

## Help

A new design, a better letter or a bug report are very welcome: [CONTRIBUTING.md](CONTRIBUTING.md) explains how to draw a figure in a few lines.

[MIT](LICENSE) © Jaime Saad. The page uses the typefaces [Sansita](https://github.com/Omnibus-Type/Sansita) and [Rosario](https://github.com/Omnibus-Type/Rosario), by Omnibus-Type, under the OFL. Built with help from AI.
