# A.Yasin TV — new build (from scratch)

Black + gold identity. Vanilla HTML/CSS/JS, no framework, no build step, no
bundler: it has to run inside old Android WebViews (receivers, Android 7
boxes), Samsung/LG TV browsers and iOS Safari from the same files.

```
index.html          the app shell (login screen for now)
src/tokens.css      identity + every fixed metric in one place
src/app.css         frame, top bar, tabs, fields, status, actions
src/login.css       background glow, QR block, steps
src/store.js        playlists on the device (ES5)
src/login.js        tabs, validation, connect, save, probe (ES5)
src/qr.js           vendored QR encoder (qrcode-generator, MIT)
tools/serve.mjs     local server + mock Xtream / M3U endpoints
tools/shoot.mjs     screenshots + movement measurement at fixed sizes
tools/flows.mjs     end-to-end checks (wrong password, save, tabs, M3U)
shots/              output
```

## Run

```
node tools/serve.mjs 8712      # http://127.0.0.1:8712/
node tools/shoot.mjs           # screenshots + movement numbers -> shots/report.json
node tools/flows.mjs           # end-to-end checks -> shots/flows.json
```

Mock server accounts: `demo` / `demo` on `http://127.0.0.1:8712`, M3U at
`http://127.0.0.1:8712/list.m3u` (12 channels).

## Why nothing moves

* Every row of the frame has a fixed height in `tokens.css`. One metric set for
  every viewport height, so a height change never re-measures anything.
* `position: fixed; inset: 0` + `interactive-widget=resizes-content`: the frame
  follows the layout viewport, so the keyboard shrinks it instead of scrolling
  the page.
* A field is two grid tracks (label / input) with an explicit gap, so a label
  can never sit on top of its input.
* Only the panel area can scroll, and only when its content is taller than the
  visible area. The fields sit at the top of it.
* No web fonts, no images, no JS-built layout: nothing to shift after first
  paint. CLS at load is 0.

## Measured (Chrome, headless, keyboard simulated by shrinking the viewport)

| state | 1180x820 | 390x844 |
| --- | --- | --- |
| every element, keyboard closed -> open | 0 px | 0 px |
| action bar | moves with the keyboard edge (-390 px) | (-414 px) |
| label -> input gap | 4 px | 4 px |
| label/input overlap | none | none |
| CLS at load | 0 | 0 |
| after closing the keyboard again | 0 px drift | 0 px drift |

## Not done yet

* Home and the screens after it (this delivery stops at the login screen).
* TV <-> phone pairing transport: the QR codes are real, but the relay that
  carries a playlist between devices is not wired, so "another TV" validates
  the code and says so.
* Password at rest: obfuscated with a per-device key. AES-GCM takes over once
  the app is served over https (WebCrypto needs a secure context).
