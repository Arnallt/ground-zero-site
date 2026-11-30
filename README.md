# Ground Zero site

Every version of the site, published together. The menu in the bottom-right corner switches between them; the address opens the newest.

**Add a version:** put it in a new folder, `vN/site/`, with an `index.html`, and push to `main`. It is published and added to the menu automatically. Use relative paths inside it (`img/a.webp`, not `/img/a.webp`).

`build-site.mjs` does the gathering (`node build-site.mjs`, output in `_site/`). Version 1 is the Astro project at the root: run `npm run build` and commit `dist/` after changing it.
