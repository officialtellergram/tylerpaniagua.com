# tylerpaniagua.com

Portfolio and client portal for Tyler Paniagua: ventures (Tour Archive, Table for Two), services (agentic engineering, mixing and mastering, DJ booking), lab and contact.

- Static site in `public/`. Plain HTML, CSS and JS with no build step. GSAP, ScrollTrigger and Lenis are vendored in `public/vendor/`.
- `public/field.js` draws the scroll-morphing particle field. Shapes and their scroll keyframes live at the top of that file.
- `public/main.js` handles smooth scroll, reveals, the pinned ventures track, the cursor, the form and the live GitHub repo list.
- Deployed as the Cloudflare Worker `tylerpaniagua` (static assets). See `wrangler.jsonc`.

## Run locally

    cd public && python -m http.server 8080

Add `?probe=1` to the URL to skip the loader.

## Deploy

Pushing to `main` deploys through Cloudflare Workers Builds (`npx wrangler deploy`). To deploy by hand, run `npx wrangler deploy`.

## Contact form

The form POSTs to `/api/contact`. Until a Worker route handles that path, it falls back to a `mailto:` link to `hello@tylerpaniagua.com`.
