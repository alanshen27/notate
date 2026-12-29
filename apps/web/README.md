# @notate/web

The Next.js front end for Notate: the project site, the playground and **clavier**,
the co-writing instrument. It also contains the Electron desktop shell.

```bash
npm install          # from the repository root
npm run dev          # development server
npm run build        # static export, served by the FastAPI app or deploy/web-server.mjs
npm run desktop      # Electron app
```

The synthesizer is an `AudioWorklet` in `public/synth/worklet.js`. Inference
requests go to `/api/*`. See the [root README](../../README.md) for the backend.
