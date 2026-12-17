# ghostarun.github.io — Personal Open-Source Portfolio & Releases Hub

Live site: **[https://ghostarun.github.io](https://ghostarun.github.io)**

A zero-build, static HTML/CSS/JS portfolio and live GitHub Releases hub for **Taruneswar Ramuu (`ghostarun`)**.

## How Auto-Synced Releases Work
- `data/releases.json` holds the curated list of public repositories, descriptions, and fallback release URLs.
- On page load, `app.js` fetches the latest release tag, publish date, and downloadable assets (`.exe`, `.zip`, `.html`, `SHA256SUMS.txt`) live from the GitHub Releases API (`10`-minute client cache, graceful fallback to `data/releases.json`).
- **Publishing a new GitHub Release** on any listed repository updates the live portfolio automatically without editing HTML.

## Folder Structure

```text
ghostarun.github.io/
├── index.html          # Portfolio & releases layout
├── styles.css          # Matte dark responsive stylesheet
├── app.js              # Live GitHub Releases API loader & category filter
├── data/
│   └── releases.json   # Curated release catalog & robotics archive
├── README.md
└── LICENSE             # MIT License
```

## Adding a New Public Release
1. Make the project repository public on GitHub and publish a GitHub Release with your binaries/notes.
2. Add an entry to `data/releases.json`, commit, and push to `main` — GitHub Pages redeploys automatically within ~30 seconds.

## License
[MIT License](./LICENSE)
