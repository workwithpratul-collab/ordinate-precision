# Ordinate Precision (concept)

A concept website, part checker and quote board for a fictional machine shop in Dayton, Ohio. Every picture is a 3D render, cut along a real toolpath made for this project.

**Live:** https://workwithpratul-collab.github.io/ordinate-precision/

```
npm install
npm run dev            # see it while you work
npm run check          # rules, types, unit tests, build, project check, security
npm run test:browser   # real browser, desktop and phone
```

Pushing to `main` runs every check, then publishes.

- `index.html` and the folders beside it are the pages. `src/layout/` holds the shared rail and footer.
- `src/domain/` is facts and rules (machines, metals, reading a part, quotes, inches). No page access, always tested.
- `src/ui/` draws and moves things. `src/data/` holds words, the drawing, the tool positions and the browser's own store.
- The path to a job: the part checker on the home page, `quote/` (three steps), `board/` (what to price first).
- `public/step/` reads STEP files. It is occt-import-js (LGPL-2.1), loaded only when somebody opens a STEP file.
- `docs/HANDOVER.md` lists what a real shop has to supply.
