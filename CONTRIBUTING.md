# Contributing

Issues and pull requests are welcome in English or Spanish.

```sh
npm install     # only esbuild, to put everything in one file
npm test
npm run build   # writes dist/papel-picado.js and the website in site/
```

Commit `dist/papel-picado.js` with your change. A test checks that it is up to date.

## Draw a new design

A sheet is 100 wide and 128 tall, and 0,0 is the top left corner. The picture goes between 13 and 101.

1. Add a function to `FIGURES` in [`src/designs.js`](src/designs.js). It returns two lists of shapes: `paper`, what stays, and `holes`, what is cut into it. `path('M…')` reads an SVG path, `both([...])` adds the mirrored half, `ring(...)` puts one chisel round a point.
2. Add it to `DESIGNS` with a net (`diamonds`, `petals`, `scales`, `honeycomb`, `reeds`, `none`) and a lower edge (`scallops`, `points`, `fringe`, `waves`).
3. Add its name to the README and to `web/text.js`.

You do not have to worry about loose pieces: the program adds the bridges. But look at the result, because a design with good bridges of its own is always nicer.

Figures from the tradition are especially welcome: a bell, a corn cob, a rooster, a mermaid, a nativity. Draw them yourself. Do not copy the design of an artisan or a character that belongs to somebody.

## Where things are

| File | What it does |
| --- | --- |
| `src/geometry.js` | Shapes and chisels |
| `src/paper.js` | The sheet: cutting, loose pieces, bridges |
| `src/designs.js`, `src/letters.js` | What is cut |
| `src/code.js` | A sheet as text, for links |
| `src/cloth.js` | Wind and paper |
| `src/draw.js` | WebGL |
| `src/trace.js` | SVG for cutting machines |
| `src/element.js` | The `<papel-picado>` tag |
| `web/` | The website and the cutting table |
