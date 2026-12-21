# EnvoyDev marketing site

Self-contained marketing + download site for EnvoyDev. Four static HTML pages
(English + Chinese marketing pages and privacy policies), a `screens/` folder
with all the screenshots and logos, and a `vendor/` folder with the QR
library — fully offline, no external requests.

The marketing pages are written for a first-time visitor. They keep the
product identity — EnvoyDev is the control plane for coding agents — and
explain that in everyday language: it starts the agents on your computer,
shows what they did, and asks you when they need a decision. The rest of
the page covers three steps to start, what you get, which agents it can
drive, how the phone pairs, and where to download. Technical pairing and
network detail lives on the privacy pages, after a short plain-language
summary.

## Files

```
envoydev/
├── index.html         # English marketing page
├── index-zh.html      # Chinese mirror
├── privacy.html       # English privacy policy (linked from footer)
├── privacy-zh.html    # Chinese privacy policy
├── vendor/
│   └── qrcode.min.js  # local copy of the qrcode UMD bundle (QR codes work offline)
└── screens/           # all assets — travels with the site
    ├── envoydev-logo.png      (header / footer / favicon / hero)
    ├── envoymesh-logo.png     (hero lockup + Built on EnvoyMesh card)
    ├── project.png            (hero shot — desktop project view)
    ├── agents.png             (agents section — agents settings page)
    ├── mobile-projects.jpg    (mobile gallery)
    ├── mobile-chats.jpg       (mobile gallery)
    └── mobile-connection.jpg  (mobile gallery)
```

No build step. No external CSS or JS — styles are inline and `qrcode.min.js`
is vendored under `vendor/`, so the pages (including QR rendering) work from
`file://` with no network.

## Deploy

Copy the whole `envoydev/` folder into the EnvoyMesh site root:

```
cp -R sites/envoydev/ ../EnvoyMesh/sites/envoydev/
```

After copying, the cross-links (`../index.html`, `../index-zh.html`) resolve
to the EnvoyMesh homepage from `https://www.envoymesh.cn/envoydev/`.

The privacy policy URLs for the App Store / Google Play listings are
`https://www.envoymesh.cn/envoydev/privacy.html` (English) and
`.../privacy-zh.html` (Chinese).

## Store URLs (QR codes)

The App Store and Google Play QR codes are rendered client-side from two
constants in each page's `<script>` block:

```js
// index.html and index-zh.html
const APP_STORE_URL  = "https://apps.apple.com/app/id6814046753";
const GOOGLE_PLAY_URL = "https://play.google.com/store/apps/details?id=com.envoymesh.envoydev";
```

Change those strings if a listing URL moves; next page load regenerates both QRs.

## Other links (real, no swap needed)

- macOS `.dmg` — `https://download.envoymesh.cn/EnvoyMesh/envoydev-desktop.dmg`
- Windows `.exe` — `https://download.envoymesh.cn/EnvoyMesh/envoydev-desktop.exe`
- Android `.apk` — `https://download.envoymesh.cn/EnvoyMesh/envoydev_mobile.apk`
- GitHub releases — `https://github.com/allenpeng0705/EnvoyCoder/releases`

## Verify locally

Open `index.html` and `index-zh.html` directly in a browser (file://). The
two QR codes render from the local `vendor/qrcode.min.js` — no network
needed. The EnvoyMesh cross-links (`../index.html`) 404 locally by design;
they resolve after deploy.
