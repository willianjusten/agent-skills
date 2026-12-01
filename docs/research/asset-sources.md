# Asset sources: licenses and scripted access

Source notes for the asset-pipeline skill. Each line says what the source's own page states; read from the pages listed here.

## Kenney

- Page: kenney.nl/support. "all game assets on the asset pages are public domain licensed (CC0)". Attribution is not required; crediting "Kenney" is suggested.
- The page says nothing about automated downloads. Scripted: yes, through the public Hugging Face dataset `codepawl/kenney-glb` (tagged cc0-1.0, license per row).

## Quaternius

- Page: quaternius.com/faq.html. The page does not say every asset is CC0: "each kit uses either CC0 or the QAL License", and each kit's license is on its page and in a .txt file in the download. Attribution is not necessary; commercial use is allowed; the QAL license "does not allow direct reselling". Modification and combining with other packs is allowed.
- The page says nothing about downloading, scripted access or mirrors, so nothing forbids a script.
- Scripted: yes, through the public dataset `codepawl/quaternius-glb` (tagged cc0-1.0, 43 kits, license per row). The script records each row's own license, and the hand-off lists any asset that is not CC0 or CC BY, so a QAL kit surfaces instead of passing as CC0.

## Polyfork

- Page: polyfork.dev/llms.txt (the site root refuses plain scripted requests; the docs file is served). Base URL `https://polyfork.dev/api`. Public browsing needs no key; a key is created at `/account` and sent as `Authorization: Bearer <key>`.
- Search `GET /api/assets` (`q`, `kit`, `max_triangles`, `page`, `per_page` max 100); one asset `GET /api/assets/{id}` (triangles, license, credit, download URLs); GLB `GET /dl/{id}.glb` needs no key; `.mjs` and kit zips need a free key; HD files need Pro (out of scope: nothing paid).
- Terms: free mesh files are CC BY 4.0 or the Polyfork license, at your choice; the Polyfork license allows commercial use and modification without attribution, and forbids reselling the files as assets and training a commercial 3D generator. "Bulk catalogue use is not covered": products may fetch one model at a time when a user picks it. The script therefore fetches one asset per call and never mirrors the catalog.
- Not verified: rate limits (the page gives no number) and the exact JSON field names of a search response (the script reads `assets` or `items`, and `name` or `title`).
- The key variable is `POLYFORK_API_KEY`.

## poly.pizza

- Manual import only. Its terms were not checked for automated access, and the rule is no scripted download from a source unless its terms allow it. Download by hand, then `assets.mjs import` with the license and origin from the model page.

## Other free sources

Any free source may be used (Poly Haven and ambientCG are CC0 and have official APIs). Nothing paid. Use `import` with the license and origin.
