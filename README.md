# Elwira Kitala – piano site (draft, not published)

`npm install && npm run build` → `dist/`. All wording is in `src/content.js`.

Publish: build with `PUBLIC_LIVE=1` and `PUBLIC_FORM_KEY` (in `secrets`, entry `elwira-piano-site`) into a separate
`--outDir`, add `.nojekyll`, and push that folder to `main` of `elwik84-prog/elwik84-prog.github.io`.
The preview is built without either, so it keeps the draft banner and a disabled form.
Recordings and reviews are hidden when live until there is something to show.
