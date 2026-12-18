# Ship of You — Love Edition

An interactive, single-page love story. Enter a name and birth date, choose a photo, orbit a particle silhouette and select its heart. A camera move brings the anatomical model into view and reveals the photo inside it. This is a romantic artistic interpretation. It makes no claims about anatomy, health or relationships.

## Run locally

Use Node.js 22.12 or later with npm. From the project root, run the following commands.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. A web server is needed for module loading and model requests. The app includes the fonts, opening artwork, two GLBs and fallback renders. There are no environment variables, API keys, remote services or Python dependencies needed to run it.

## Try the journey

1. Press **Start Journey**. Sound starts off. Turn it on for an ambient chord and a heartbeat synthesized with Web Audio.
2. Enter your name and birth date. Add an optional partner name. Choose or drop a JPEG, PNG, WebP or AVIF file up to 20 MiB. A centered subject works best. Use **Change photo** to replace it.
3. Drag to orbit. Scroll or pinch to zoom. Use the five buttons to rotate, zoom or reset the view. Select Brain, Lungs or Hand to read a reflection. Select **Heart** or the glowing organ to start the reveal. Tab and Enter also work.
4. Press **Continue** after the reveal to see the closing portrait. **Replay** clears the details and returns to the start. **Share** opens the system share sheet or copies the clean start URL. If clipboard access fails, the URL appears for manual copying.

**Privacy.** The app keeps names and date of birth in React state. It calculates age in the visitor’s local calendar and accepts ages 0 through 130. It validates the photo type, size and browser decoding before use. The photo stays in the browser through an object URL and a local canvas. Replacement, restart and unmount release the URL. The app sends no form data, writes no personal information to browser storage and includes no analytics. The share payload includes only the app title and base URL. A shared link starts a fresh journey, without names, date, photo, query string or fragment.

## Build and verify

```sh
npm run check
npm run build
npm run preview
```

The build type-checks the app, tests and configuration, then writes static files to `dist/`. Use the printed preview address to inspect the production version.

The browser tests start a private Vite preview on port 4175. Build first. To use Playwright’s Chromium, run the following once and then run the suite.

```sh
npx playwright install chromium
npm test
```

With Google Chrome already installed, use this PowerShell alternative.

```powershell
$env:BROWSER_CHANNEL = 'chrome'
npm test
```

The suite uses bundled artwork as test input. It checks date and photo validation, replacement and URL cleanup, the camera and heart selection, optional names, replay, reduced motion, keyboard navigation, mobile views, opt-in sound, unavailable models and missing WebGL. It intercepts sharing and clipboard calls so tests never send a message or change the system clipboard. `npm run format` applies Prettier.

## Models and artwork

| File | Use |
| --- | --- |
| `public/models/human-body.glb` | Original 72,000-triangle mannequin, compressed with Meshopt. Surface sampling places blue particles across it. |
| `public/models/anatomical-heart.glb` | Original stylized heart with quantized geometry, six materials and vessel detail. |
| `public/silhouette.png` and `public/organ.png` | Transparent renders from these GLBs for the 2D journey. |
| `public/universe.webp` | Opening artwork generated with the built-in OpenAI imagegen tool. The prompt is in [scripts/artwork.md](scripts/artwork.md). |

To replace either model, keep its exact filename and use a self-contained, static glTF 2.0 binary with Y up, the front facing +Z, a centered neutral pose, triangles and vertex normals. Meshopt compression and quantized attributes are supported. Use simple PBR materials for the heart. Keep the body in a slight A-pose with the hands apart and target under 100,000 triangles per file for mobile. Avoid external texture references, Draco and skeleton-dependent poses. The scene centers both models by their bounds and scales their heights to 1.8 and 0.18 scene units.

After changing proportions, adjust the marker positions and heart center in `src/components/models.ts` and the photo plane in `src/components/HeartPhotoWindow.tsx`. Replace the transparent 840 × 932 fallback renders too if the look changes. Missing, invalid or slow GLBs and unavailable WebGL switch to a labeled 2D experience with the same photo reveal. Orbit and 3D zoom are available only in the WebGL view.

The original sculptures can be regenerated offline after installing NumPy and SciPy in a Python 3 environment. Run `npm ci` first for the body compression utility. These commands overwrite the corresponding models.

```sh
python scripts/body.py
python scripts/heart.py
```

## Architecture

- React, TypeScript and Vite provide the app shell. Tailwind CSS, custom styles, Lucide icons and locally bundled typefaces define the presentation.
- `src/journey.ts` holds the stage and session state. `src/pages/` contains the five screens. The same explorer canvas stays mounted across exploration, zoom and reveal.
- React Three Fiber and Drei load on demand. GSAP moves the perspective camera from the visitor’s current view. A canvas texture clips and center-crops the photo on a plane attached to the beating heart. Framer Motion coordinates screen and message transitions.
- Particle counts and canvas resolution are bounded on smaller devices. Reduced motion stops ambient drift and heartbeat scaling, and uses a direct camera change. The fallback keeps working without the 3D bundle.

## Deploy

Run `npm ci` and `npm run build`. Publish **the contents of `dist/`** to a static host, preserving `assets/`, `models/` and all root images. Serve over HTTPS and use a trailing slash for a subdirectory deployment. Vite emits relative asset paths. Configure the host to serve `.glb` files as `model/gltf-binary` and JavaScript as JavaScript. Avoid rewriting asset requests to the HTML entry point.

The app uses a single page with no server routes. No database or server process is required after building. Check the hosted URL on a phone and verify that the shared link opens the initial screen. A loopback URL is only useful on the computer running the local server.
