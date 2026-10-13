# public/

Raster exceptions to the one-hex-file rule. `manifest.webmanifest` and the SVGs in
`icons/` cannot read CSS variables, so they carry literal colours. They must equal
the tokens in `src/styles/tokens.css`:

| where | token | value |
|---|---|---|
| manifest `background_color`, `theme_color`; icon ground | `--ink` | `#170D0F` |
| icon arcs | `--ember` `--gold` `--oxblood` `--ink-tint` | `#E4572E` `#F2C879` `#8C2F45` `#3A2126` |

Change a token, change the SVGs by hand and regenerate the PNGs:

    uv run --with pillow python scripts/icons.py

The script reads the hex values out of `tokens.css`, so `icons/*.png` (192/512 any,
512 maskable, 180 apple-touch) never drift from it and are never hand-edited.

`sw.js` never caches a cross-origin request. `_headers` is the Cloudflare Pages
CSP; `style-src 'self'` means dynamic values go through `el.style.setProperty`,
never a style attribute in markup.
