# Arryaa Oduru

Open [dist/index.html](dist/index.html) in a browser. The site includes its own fonts, scripts, 3D materials, and alternate renders. Everything needed for the homepage works offline.

## Controls

The opening plays once per tab on the first visit to Home. Skip intro or Escape goes straight to the settled scene. Scroll to see the introduction and point sculpture. Reduced motion skips the opening and displays still artwork.

The glass bar supports links, cursor hover, horizontal drag, touch, and keyboard navigation. Tab into the bar, use the left and right arrows to move, and press Enter to select. Home and End move to the first and last links. Each section has its own hash address.

## Build and edit

Use Node.js 18 or newer. There is no package install step. From this directory run

```sh
node build.mjs
python3 -m http.server 4198 --bind 127.0.0.1 --directory dist
```

Open [the local server](http://127.0.0.1:4198/). The root index.html is a source template. Make changes in the source and rebuild to update dist. For static hosting, serve the entire dist folder. vercel.json specifies the build command and output directory.

- Edit the [source content](index.html) directly. Writing and Books have headings only, ready for new content.
- [style.css](style.css) sets the palette, typography, page layouts, glass, and mobile framing. The label magnification and the two independently animated edges of the lens are in app.js.
- [motion.js](motion.js) loads the 3D code on demand, manages the animation clock, and suspends rendering when the scene leaves the viewport. [scene/stage.js](scene/stage.js) sets the camera path, pixel budget, glow, and compositing.
- [scene/meadow.js](scene/meadow.js) generates rolling surfaces, 49,500 instanced grass blades, and 43,300 glints. [scene/keyboard.js](scene/keyboard.js) builds a keyboard with 67 molded keycaps. [scene/glass.js](scene/glass.js) defines three glass windows and seven spheres with procedural reflections and clouds.
- [scene/hand.js](scene/hand.js) uses the hand region of the supplied 1320 × 737 artwork as a projected texture on a posed relief mesh. Lighting reveals the hand after the camera settles. The fingers stay fixed. Skin detail is limited by the supplied texture.
- The live WebGL 2 scene adapts to display size, up to 4,096 pixels on the long edge and 8.85 million pixels total. Software or unavailable WebGL uses [a 1,920-pixel opening](scene/reveal.mp4) with [a repeating ambient segment](scene/ambient.mp4) when H.264 is supported. [A still frame](scene/still.webp) preserves the composition if playback or rendering fails. These pre-rendered files are independent of the build script. Update them when changing the artwork.
- [sculpture.js](sculpture.js) and [illustrations.js](illustrations.js) draw the point sculpture and project diagrams. The original résumé PDF and favicon are preserved.

## Design references

I used [Lusion](https://lusion.co/) and [Bruno Simon’s portfolio](https://bruno-simon.com/) to study how a spatial scene can introduce a portfolio. Here, a single camera move settles before the words appear. [Pentagram’s MIT Media Lab identity](https://www.pentagram.com/work/mit-media-lab) informed the use of shared visual rules across the reading sections. [Apple’s introduction to Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/) guided the moving highlights and magnification. [The Codrops grass study](https://tympanus.net/codrops/2025/02/04/how-to-make-the-fluffiest-grass-with-three-js/) and [Three.js on responsive rendering](https://threejs.org/manual/pages/responsive.html) informed the instanced grass and resolution budget.

Three.js is bundled under the [MIT license](vendor/THREE-LICENSE.txt). Instrument Serif is distributed under the [SIL Open Font License](fonts/OFL.txt).
