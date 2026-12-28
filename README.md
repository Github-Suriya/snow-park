# Snow Park — Interactive Snowy Playground Game

A cheerful standalone Next.js kids' playground game where snow gently falls and accumulates on a wooden play ledge and a full-width snowy yard framed by a fence, pine trees, a wind-swaying red-and-yellow swing set, and a coral-and-blue slide. Sweep your mouse (no button required) or finger across the snow to brush it aside and roll growing matte snowballs, click to place or drag them off the ledge, and stack two balls—or an optional animated third ball on top—to build friendly snowmen.

Configured for **static export** under the `/snow-park` subpath for GitHub Pages at:
`https://github-suriya.github.io/snow-park/`

## Project Location

```text
C:\Users\Suriya\Documents\Craft Anything\recreate-the-claude-new-chat-ui\app
```

## Prerequisites

- **Node.js** 18.18 or newer (tested with Node.js v24.16.0)
- **npm** (included with Node.js; tested with npm 11.13.0)
- **Git** (for pushing to GitHub when you are ready)

## Local Setup & Static Build

Open a terminal inside the `app` folder above:

1. **Install dependencies (first time only):**
   ```bash
   npm install
   ```
2. **Run in development mode:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000/snow-park/` in your browser.
3. **Create the static export build:**
   ```bash
   npm run build
   ```
   This outputs the static site to `app/out/` (including `.nojekyll` and `/snow-park/_next/...` asset paths).
4. **Preview the exported static site locally under `/snow-park/`:**
   With `npm run build` complete, you can serve `out/` using any static server that mounts it at `/snow-park/` (or temporarily copy/symlink `out` into a folder named `snow-park` and run `npx --no-install serve` or Python's `http.server`).

## Proposed Public Repository Files

Only the clean game source, config, workflow, and `.nojekyll` should be committed (enforced by `.gitignore`):

- `.github/workflows/deploy-pages.yml`
- `.gitignore`
- `README.md`
- `next.config.mjs`
- `package.json`
- `package-lock.json`
- `public/.nojekyll`
- `app/globals.css`, `app/layout.js`, `app/page.js`
- `components/PlaygroundBackdrop.js`, `components/SnowGame.js`, `components/snowGameEngine.js`

Excluded from git (never commit): `node_modules/`, `.next/`, `out/`, `.env*`, logs, and OS files.

## Deploy to GitHub Pages (when ready)

1. Sign in to GitHub as **`Github-Suriya`** and create a new **public** repository named **`snow-park`** (leave it empty—no README, license, or `.gitignore`).
2. From inside `C:\Users\Suriya\Documents\Craft Anything\recreate-the-claude-new-chat-ui\app`, initialize and push only the game files:
   ```bash
   git init
   git branch -M main
   git add .
   git status
   git commit -m "Initial Snow Park static playground"
   git remote add origin https://github.com/Github-Suriya/snow-park.git
   git push -u origin main
   ```
   *(Review `git status` before committing to confirm `node_modules/`, `.next/`, and `out/` are not listed.)*
3. On GitHub, open **`snow-park` → Settings → Pages**.
4. Under **Build and deployment → Source**, choose **GitHub Actions**.
5. The included workflow builds the static export and publishes `out/` automatically. After it finishes (about a minute), your live site will be at:
   `https://github-suriya.github.io/snow-park/`

*(Alternative manual option: if you ever prefer deploying without Actions, publish only the contents of `out/`—including `.nojekyll`—to a `gh-pages` branch and set Source to that branch.)*

## How to Play

1. **Sweep the snow** along the center ledge or the bottom bank—no clicking or dragging required—to carve a track, flick distinct round grains and clumps, and roll a growing matte snowball right under your pointer.
2. **Click or tap** to place the snowball on the ledge or ground. You can also **drag any placed ball** to roll it around, bump it into another ball, or **toss it off the edge of the ledge** to watch it fall under gravity, bounce softly, and settle on the ground.
3. **Stack 2 or 3 balls** by rolling a second ball (or dragging a placed ball) onto a placed ball to form a **two-ball snowman**. Optionally roll or drag a **third ball** onto that same two-ball snowman to animate it settling onto the top for a **three-ball snowman** (the snowman count stays the same!). The face moves to the top ball with a wind-swaying scarf, coal buttons, and twig arms.
4. Use **Calm / Breeze / Gusty** wind to change falling snow slant, drifting loose grains, swing/scarf sway, and gentle rolling nudges; use **More snow** for a fresh flurry or **Reset** to start over.
