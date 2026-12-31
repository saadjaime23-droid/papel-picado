<div align="center">

# papel-picado

**Papel picado para cualquier página web, con una sola etiqueta HTML.**

El papel se mueve con el viento y su sombra cae sobre tu página.

[**Pruébalo y pica el tuyo**](https://saadjaime23-droid.github.io/papel-picado/es/) · [English](README.md)

![Se escribe FELIZ 2027 en el hilo y luego se pica una hoja doblada y se cuelga](docs/demo.gif)

</div>

```html
<script type="module" src="https://saadjaime23-droid.github.io/papel-picado/papel-picado.js"></script>

<papel-picado text="VIVA|MÉXICO"></papel-picado>
```

Eso es todo. No hay que configurar nada, no tiene dependencias y no necesita compilarse. Pesa 19 KB comprimido.

## Qué hace

- **Se porta como papel de China.** Cada hoja es una pequeña simulación de tela. El viento llega en ráfagas, el cursor mueve el aire al pasar y al bajar por la página el hilo se sacude.
- **Su sombra es de verdad.** La luz pasa por los hoyos y cae sobre lo que haya atrás: tu título, tus fotos, tus botones.
- **Escribe.** Una letra por hoja, con acentos, Ñ, números y corazones. Las letras se dibujaron para este proyecto, así que no carga ninguna tipografía.
- **Trae ocho diseños** y [una mesa para picar el tuyo](https://saadjaime23-droid.github.io/papel-picado/es/#workshop): dobla el papel, escoge un fierrito y pégale. El diseño cabe en un texto corto que puedes poner en una liga o en la etiqueta.
- **Se puede cortar de verdad.** Tu hoja se descarga como SVG en milímetros para una máquina de corte.
- **No estorba.** No atrapa los clics, se detiene cuando no está en pantalla, se queda quieto si el aparato pide menos movimiento y les dice a los lectores de pantalla lo que tiene escrito.

![Siete de los diseños colgados de un hilo](docs/designs.png)

## Atributos

Todos son opcionales y los puedes cambiar en cualquier momento.

| Atributo | Ejemplo | Qué hace |
| --- | --- | --- |
| `text` | `"VIVA\|MÉXICO"` | Una letra por hoja. Con `\|` empieza otro hilo. Un espacio se vuelve un dibujo. |
| `designs` | `"flor calavera"` | `flor`, `calavera`, `palomas`, `corazon`, `estrella`, `sol`, `nopal`, `maguey`, o tu propia hoja: `~` y su texto. |
| `colors` | `"#e4007c, gold"` | Los colores que quieras, en orden, como en CSS. |
| `strings` | `"3"` | Cuántos hilos, hasta 6. |
| `size` | `"110"` | Ancho de cada hoja en pixeles. Si no lo pones, se adapta a la pantalla. |
| `wind` | `"0.5"` | De 0, sin viento, a 1, un día de mucho aire. |
| `shadow` | `"0.34"` | Qué tan oscura es la sombra. Con 0 desaparece. |
| `sag` | `"60"` | Cuánto cuelga el hilo en medio, en pixeles. |
| `thread` | `"white"` | Color del hilo. |

El elemento mide lo que mide el hilo con sus hojas, y la página sigue abajo. Para colgarlo encima de tu página, usa CSS:

```css
papel-picado { position: absolute; inset: 0 0 auto; z-index: 10; }
```

### Desde JavaScript

```js
import { namedSheet, toSVG } from './papel-picado.js';

document.querySelector('papel-picado').blow(400, 120, 800, 0); // un soplido en x, y con una velocidad
toSVG(namedSheet('calavera'), { width: 200 });                 // un archivo SVG de 200 mm de ancho
```

### Tu propia copia

Descarga [`dist/papel-picado.js`](dist/papel-picado.js) y ponlo en tu sitio. No pide nada más y no manda nada a ningún lado.

## Cómo funciona

1. **Una hoja es una cuadrícula de pixeles**, un bit cada uno: papel u hoyo. Así la pregunta difícil se vuelve fácil: después de cada corte, [un relleno](src/paper.js) desde la orilla de arriba encuentra lo que sigue agarrado. Lo demás se cae. Si el diseño necesita ese pedazo, se agrega un puente delgado de papel por el camino más corto, como en una plantilla.
2. **El papel son puntos unidos por hilos** ([integración de Verlet](src/cloth.js)), 99 por hoja, empujados por un viento que corre de izquierda a derecha. Sin motor de física.
3. **WebGL 2 dibuja todo en tres pasadas** ([`draw.js`](src/draw.js)): las hojas vistas desde el sol sobre la pared, difuminadas, para la sombra; los hilos; y las hojas, iluminadas por los dos lados, porque el papel de China brilla cuando la luz le pega por atrás.
4. **Para la máquina de corte**, el contorno de los pixeles [se recorre y se suaviza](src/trace.js) hasta volver a ser curvas.

Las pruebas revisan, entre otras cosas, que ningún diseño ni letra tenga un pedazo suelto, que el papel no se estire con mucho viento y que una liga rota nunca descomponga la página.

## Conviene saber

- Necesita WebGL 2, que ya tienen las versiones actuales de Chrome, Edge, Firefox y Safari. Sin él, el papel cuelga quieto.
- Cada `<papel-picado>` es un canvas de WebGL, y los navegadores permiten alrededor de 16 por página. Para muchos hilos, usa una sola etiqueta con `strings`.
- En tamaños muy chicos, de menos de 50 pixeles por hoja, las letras se leen mal.

## El de verdad

El papel picado es un oficio vivo. San Salvador Huixcolotla, en Puebla, es considerado su cuna: ahí las familias pican 40 o 50 hojas de papel de China a la vez con martillo y unos cinceles pequeños llamados *fierritos*, y en 1998 el estado lo declaró [parte de su patrimonio cultural](https://es.wikipedia.org/wiki/Papel_picado). Este proyecto es un homenaje, no un sustituto. Para una fiesta, cómpraselo a quienes lo hacen a mano.

## De la misma calle

[alebrijes](https://github.com/saadjaime23-droid/alebrijes), una criatura para cada nombre · [rotulista](https://github.com/saadjaime23-droid/rotulista), rótulos a mano que se pintan solos · [azulejos](https://github.com/saadjaime23-droid/azulejos), una pared de azulejo mexicano para cada nombre

## Ayuda

Un diseño nuevo, una letra mejor o el aviso de un error son muy bienvenidos: [CONTRIBUTING.md](CONTRIBUTING.md) explica cómo dibujar una figura en pocas líneas.

[MIT](LICENSE) © Jaime Saad. La página usa las tipografías [Sansita](https://github.com/Omnibus-Type/Sansita) y [Rosario](https://github.com/Omnibus-Type/Rosario), de Omnibus-Type, con licencia OFL. Hecho con ayuda de IA.
