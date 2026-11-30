# Ground Zero v2

A single-page scroll story built on scroll-craft's split-stage grammar. See BRIEF.md for the journey, the feeling curve and the signature move.

- `site/`: the website. Static files, no build step. It uses the scroll-craft engine (`scrollcraft.js` / `.css`, unedited) and the v1 brand fonts.
- `film/`: the Remotion project that renders the building film the season act scrubs through.
- `lab/`: verification screenshots (desktop, mobile, reduced motion).

## Run
    node <scroll-craft>/scripts/serve.mjs --root site --port 4500   # or any static server

## Re-render the film
    cd film
    npx remotion render Rise out/rise.mp4
    npx remotion render RiseMobile out/rise-m.mp4
    bash <scroll-craft>/scripts/encode.sh out/rise.mp4 ../site/assets/rise.mp4
    bash <scroll-craft>/scripts/encode.sh out/rise-m.mp4 ../site/assets/rise-m.mp4 mobile

If you change the floor timing in `film/src/Composition.tsx` (`floorStart`), change the same numbers in `syncSeason()` in `site/index.html`.
