# ghostarun.github.io

My portfolio: robotics, 3D vision and open-source Windows apps. Live at <https://ghostarun.github.io>.

Plain HTML, CSS and JavaScript. No build step, no dependencies.

- `index.html` holds all the content, so the page works without JavaScript.
- `field.js` draws the point field in WebGL and runs the RRT planner.
- `app.js` adds live release versions, search (Ctrl+K) and the headline effect.
- `content-policy.json` lists what may appear here. `node scripts/check-content.mjs` enforces it.

To run it locally: `python -m http.server`, then open <http://localhost:8000>.

Fonts: Anybody and Hanken Grotesk, both under the SIL Open Font License. Code is MIT.
