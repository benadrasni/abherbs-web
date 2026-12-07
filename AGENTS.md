# Agent notes — abherbs-web

Public encyclopedia at https://whatsthatflower.com/ (also https://abherbs-backend.web.app/). Vite + React. Repo: `~/whatsthatflower/web`.

UI chrome and About copy live in `src/locales.json`. Do not fetch Firebase `web/{lang}` for strings. Regenerating locales keeps extra keys already in that file. Plant labels and the slim index come from RTDB `web/catalog` and `web/labels/{lang}`.

## Language URLs

Indexed languages: **en** unprefixed, **sk / de / fr / cs / pl / ru / es / pt / ja / it / nl / uk / hu / da / sv / no / fi / et / lv / lt / hr / sl / sr / bg / ro / hi / ko / zh / zh-hans / fa / he / ar / id / tr** as the first path segment.

- `https://whatsthatflower.com/plant/Bellis%20perennis/` English (`hreflang` + `x-default`)
- `https://whatsthatflower.com/de/plant/Bellis%20perennis/` German
- `https://whatsthatflower.com/pl/plant/Bellis%20perennis/` Polish
- `https://whatsthatflower.com/ru/plant/Bellis%20perennis/` Russian
- `https://whatsthatflower.com/es/plant/Bellis%20perennis/` Spanish
- `https://whatsthatflower.com/pt/plant/Bellis%20perennis/` Portuguese
- `https://whatsthatflower.com/ja/plant/Bellis%20perennis/` Japanese
- `https://whatsthatflower.com/it/plant/Bellis%20perennis/` Italian
- `https://whatsthatflower.com/nl/plant/Bellis%20perennis/` Dutch
- `https://whatsthatflower.com/uk/plant/Bellis%20perennis/` Ukrainian
- `https://whatsthatflower.com/hu/plant/Bellis%20perennis/` Hungarian
- `https://whatsthatflower.com/da/plant/Bellis%20perennis/` Danish
- `https://whatsthatflower.com/sv/plant/Bellis%20perennis/` Swedish
- `https://whatsthatflower.com/no/plant/Bellis%20perennis/` Norwegian
- `https://whatsthatflower.com/fi/plant/Bellis%20perennis/` Finnish
- `https://whatsthatflower.com/et/plant/Bellis%20perennis/` Estonian
- `https://whatsthatflower.com/lv/plant/Bellis%20perennis/` Latvian
- `https://whatsthatflower.com/lt/plant/Bellis%20perennis/` Lithuanian
- `https://whatsthatflower.com/hr/plant/Bellis%20perennis/` Croatian
- `https://whatsthatflower.com/sl/plant/Bellis%20perennis/` Slovenian
- `https://whatsthatflower.com/sr/plant/Bellis%20perennis/` Serbian
- `https://whatsthatflower.com/bg/plant/Bellis%20perennis/` Bulgarian
- `https://whatsthatflower.com/ro/plant/Bellis%20perennis/` Romanian
- `https://whatsthatflower.com/hi/plant/Bellis%20perennis/` Hindi
- `https://whatsthatflower.com/ko/plant/Bellis%20perennis/` Korean
- `https://whatsthatflower.com/zh/plant/Bellis%20perennis/` Chinese (Traditional; `hreflang` `zh-Hant`)
- `https://whatsthatflower.com/zh-hans/plant/Bellis%20perennis/` Chinese (Simplified; `hreflang` `zh-Hans`)
- `https://whatsthatflower.com/fa/plant/Bellis%20perennis/` Persian
- `https://whatsthatflower.com/he/plant/Bellis%20perennis/` Hebrew
- `https://whatsthatflower.com/ar/plant/Bellis%20perennis/` Arabic
- `https://whatsthatflower.com/id/plant/Bellis%20perennis/` Indonesian
- `https://whatsthatflower.com/tr/plant/Bellis%20perennis/` Turkish

Indonesian (`id`, app locale `id_ID`) and Turkish (`tr`, app locale `tr_TR`) are indexed path languages as of 2026-09-29, and both are app languages. Interface chrome for both is in `scripts/ux_id_tr.json` (merged by `scripts/generate_locales.py`). Live `translations/tr` is full-7 (1,421 plants, read 2026-09-29). Missing body text still falls back to English. Do not remove `/id/` or `/tr/`.

All 35 UI languages are indexed; no language uses `?lang=`. `/en/...` 301s to the unprefixed URL (Firebase Hosting). The `/en/:path*` destination must keep the trailing slash (`/:path/`) so Google does not get a second hop from `trailingSlash: true`. Old `?plant=...` and `?lang=...` links are rewritten in the client; crawler 301s need Cloudflare Redirect Rules in this order (Firebase cannot match query strings; keep **Preserve query string** off on each rule):

Let `PATH_LANGS` = `{"sk" "de" "fr" "cs" "pl" "ru" "es" "pt" "ja" "it" "nl" "uk" "hu" "da" "sv" "no" "fi" "et" "lv" "lt" "hr" "sl" "sr" "bg" "ro" "hi" "ko" "zh" "zh-hans" "fa" "he" "ar" "id" "tr"}`.

1. **Homepage `?plant=` + indexed `?lang=`** (must run **before** the `?lang=` rules so `/?lang=de&plant=...` does not drop `plant`):
   - When: `http.request.uri.path eq "/" and len(http.request.uri.args["plant"]) > 0 and http.request.uri.args["lang"][0] in PATH_LANGS`
   - Then: Dynamic 301 to `concat("https://whatsthatflower.com/", http.request.uri.args["lang"][0], "/plant/", url_encode(http.request.uri.args["plant"][0]), "/")`
2. **Homepage `?plant=` (unprefixed / `lang=en` / no `lang`)**:
   - When: `http.request.uri.path eq "/" and len(http.request.uri.args["plant"]) > 0`
   - Then: Dynamic 301 to `concat("https://whatsthatflower.com/plant/", url_encode(http.request.uri.args["plant"][0]), "/")`
3. **Unprefixed path + indexed `?lang=` only** (must exclude ANY existing language prefix, not just `/{lang}`, or `/de/plant/.../?lang=fr` becomes `/fr/de/plant/.../` → 404; also require `lang` to be the only query param so `/identify/?lang=de&color=yellow&petal=5` passes through to client `migratedLocation` instead of dropping filter params, since Cloudflare Redirect Rules cannot use `remove_query_args`):
   - When: `len(http.request.uri.args["plant"]) == 0 and http.request.uri.args["lang"][0] in PATH_LANGS and len(http.request.uri.args.names) == len(http.request.uri.args["lang"]) and not (http.request.uri.path matches "^/(en|sk|de|fr|cs|pl|ru|es|pt|ja|it|nl|uk|hu|da|sv|no|fi|et|lv|lt|hr|sl|sr|bg|ro|hi|ko|zh|zh-hans|fa|he|ar|id|tr)(/|$)")`
   - Then: Dynamic 301 to `concat("https://whatsthatflower.com/", http.request.uri.args["lang"][0], http.request.uri.path)`
4. **Any remaining `?lang=` only** (already-prefixed path, `?lang=en`, or unknown `?lang=xx`; strips `?lang=` while keeping the path, matching client `migratedLocation`, while letting URLs with extra params pass through to the client):
   - When: `len(http.request.uri.args["plant"]) == 0 and len(http.request.uri.args["lang"]) > 0 and len(http.request.uri.args.names) == len(http.request.uri.args["lang"])`
   - Then: Dynamic 301 to `concat("https://whatsthatflower.com", http.request.uri.path)`

`scripts/generate_seo.js` writes shells with hreflang for the thirty-five indexed languages (and self-canonical shells without cross-language hreflang for each language’s editorial lists under `/list/{name}/`, so unknown `/list/<anything>/` returns 404). The sitemap does not repeat those links: `sitemap.xml` is an index of `sitemap-N.xml` files, each under 45,000 URLs. Keep `INDEXED_LANGS` in sync with `src/lib.js`. Client `withLang` / `plantPath` links include a trailing slash so they match the sitemap and do not 301. Traditional Chinese shells (`/zh/`) use `hreflang="zh-Hant"` and `og:locale` `zh_TW`; Simplified Chinese shells (`/zh-hans/`) use `hreflang="zh-Hans"` and `og:locale` `zh_CN`; Persian, Hebrew, and Arabic shells set `dir="rtl"`. Indonesian `og:locale` is `id_ID`; Turkish is `tr_TR`. Rules 1–4 are live in Cloudflare; the `len(http.request.uri.args.names) == len(http.request.uri.args["lang"])` guard on rules 3–4 still needs to be applied in the Cloudflare dashboard (no API token in this repo). Sitemap shells for `/id/`, `/tr/`, `/zh-hans/`, and editorial lists are written by `generate_seo.js` during `npm run build`.

## Deploy Hosting

Only when the user asks to deploy the website. From this directory:

```bash
export GOOGLE_APPLICATION_CREDENTIALS="$HOME/Development/Keystore/abherbs-backend-firebase-adminsdk-l5787-839f896846.json"
npm run build
firebase deploy --only hosting --project abherbs-backend --non-interactive
```

`npm run build` is `vite build` then `scripts/generate_seo.js` (plant/family/genus HTML shells + sitemap from live RTDB). Output is `build/`. `.firebaserc` project is `abherbs-backend`. Confirm the new hashed `/assets/index-*.js` is on both live URLs after deploy.

Do not deploy database rules or Storage from this repo.

## Cloudflare (whatsthatflower.com)

Live: NS `leo`/`jule.ns.cloudflare.com`, apex A orange-clouded (origin `151.101.1.195` and `151.101.65.195`), SSL **Full (strict)**. Deploy is unchanged: still `firebase deploy --only hosting`. Registrar is Squarespace Domains; do not drop Mailgun MX/SPF/`pic._domainkey` or the Google site-verification TXT.

WAF custom rule: `(ip.src.country eq "SG" and not cf.client.bot)` → **Managed Challenge**. Tighten to Block from the dashboard if Security Events still show SG scrapers. Do not enable Bot Fight Mode, Rocket Loader, Email Obfuscation, Mirage/Polish, Auto Minify, or “Cache Everything”.

`www` is still a grey CNAME to Squarespace (`ext-sq.squarespace.com`); optional later: proxied A to the Fastly origin + 301 to the apex. `abherbs-backend.web.app`, RTDB, and GCS photos are not behind this proxy.

DNSSEC is off (`unsigned`). To turn it back on: enable DNSSEC in Cloudflare, then add Cloudflare’s DS at Squarespace.

Rollback: grey-cloud the apex A records. Full rollback: restore `ns-cloud-e{1-4}.googledomains.com` from `dns-snapshot-pre-cloudflare.txt` (re-add the old DS only after Google Cloud DNS is authoritative again). If origin TLS 526s, grey-cloud until Firebase renews the custom-domain cert, then orange-cloud again.
