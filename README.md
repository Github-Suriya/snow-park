# Snow Park ❄️⛄

Welcome to **Snow Park** — a cozy, interactive winter playground you can play right in your browser, solo or with up to three friends!

**Play now:** [https://github-suriya.github.io/snow-park/](https://github-suriya.github.io/snow-park/)

---

## Features & What You Can Do

- **Roll real snow:** Move your mouse (no click needed!) or drag your finger across the wooden ledge or the snowy yard to carve tracks, kick up powder, and roll a growing snowball.
- **Build snowmen:** Click or tap to place a snowball, drag balls around (or toss them off the ledge!), and stack **2 or 3 balls** to build a snowman with a face, scarf, coal buttons, and twig arms.
- **Move your snowmen:** Grab any finished snowman in **Build** mode and drag it anywhere between the wooden ledge and the snowy ground.
- **Smash snowmen with snowballs:** Switch to **Throw** mode and knock down your snowmen in a burst of flying snow — or battle friends to knock down theirs!
- **Customize & decorate:** Give snowmen hats and scarf colors, paint directly in the snow, and switch between **Park**, **Lake**, and **Village** scenery with changing skies.
- **Play with friends:** Open a private room with up to **4 players**, share your park live, and start a snowball battle.

---

## Tools & Modes

| Tool | How to enjoy it |
| --- | --- |
| **Build** | Sweep snow to roll balls, click/tap to place, stack 2–3 balls into a snowman, or drag placed balls and snowmen between the ledge and ground. |
| **Play** | Tap the pine trees to shake off snow, swing the swings, send snow down the slide, or tap the park animal to watch it hop around. |
| **Throw** | Play a 5-shot round! Tap a target or hold to preview your arc and release to fire. Aim at the bullseye **or a snowman** to smash it (`+1`). Each throw uses snow from the bank marked by the dotted ring — tap **More snow** if it runs low. |
| **Style** | Pick a scarf color and hat (**None**, **Top hat**, or **Beanie**) for your next snowman, or tap an existing snowman to give it a makeover. |
| **Paint** | Draw right on the snowy scene in different colors, with an **Undo** button if you want a fresh stroke. |
| **Park** | Switch scenery (**Park**, **Lake**, or **Village** — the lake is extra slippery!), change the sky (**Day**, **Sunset**, **Night**, **Dawn**, or **Auto cycle** every 30 seconds), and **Save / Load** your park on your device. |

---

## Playing with Friends & Snowball Battles

1. Tap **Friends** and choose **Create room** (or enter a friend's 6-character code and tap **Join room**).
2. Share the room code or tap **Copy invite link** so up to 3 friends can join you.
3. Everyone plays as their own winter animal — **Fox**, **Owl**, **Hare**, or **Bear** — and can see each other's snowballs, snowmen, and drawings live.
4. Ready for a fight? Tap **Friends → Join battle**:
   - **Drag your own animal** to dodge incoming throws.
   - **Tap a rival (or their snowman)** to throw a snowball.
   - **Snowmen can be knocked down!** Hitting a battle player's snowman shatters it on everyone's screen.
   - **3-hit freeze:** Every player has 3 health segments. Losing all 3 freezes them for **3 seconds** (frozen players can't move or throw), then they thaw out with full health.
   - Check the live **Scoreboard** to see who's in the lead.
   - Switch to any other tool or tap **Stop battle** to return to building.

> **Heads up:** Rooms are temporary and kept in memory only — there are no accounts or logins, so share your room code only with friends you trust.

---

## Extra Controls & Tips

- **Wind:** Switch between **Calm**, **Breeze**, and **Gusty** to change falling snow, drifting powder, and swaying swings and scarves.
- **More snow:** Summon a fresh flurry whenever the bank runs low.
- **Reset:** Clear the yard and start fresh.
- **Trophy (Missions):** Track 5 playful park missions and earn stars.
- **Speaker:** Toggle sound effects on or off.
- Sweep slowly across fresh snow to grow a bigger snowball.
- If **Create room** ever stalls on `"Connecting to Snow Park…"`, refresh the page and try again.

---

## For Developers

### Prerequisites

- **Node.js** 18.18 or newer (tested with Node.js v24)
- **npm** (included with Node.js)
- **Google Chrome** (for Playwright tests)

### Local Setup

```bash
npm install
npm run rooms   # terminal 1: WebSocket room server (default port 8787)
npm run dev     # terminal 2: http://localhost:3000/snow-park/
```

### Build & Tests

- **Static export build:** `npm run build` (outputs to `out/` under `basePath: '/snow-park'`)
- **Regression tests:** `npm test` (runs Playwright against `out/` and a temporary room server on ports `3100` / `18787`)
- **Custom room server URL:** set `NEXT_PUBLIC_ROOM_URL` at build time (GitHub Pages defaults to `wss://jiljilcabs.in/snowpark-rooms/`).
- **Standalone room server bundle:**
  ```bash
  npx esbuild rooms.cjs --bundle --platform=node --target=node24 --outfile=upload-staging/snowpark-health.cjs
  ```

---

## License

This project is open source and free to use under the [MIT License](LICENSE).
