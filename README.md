# aerobeat-website

Hosts AeroBeat at https://www.aerobeat-workouts.com (the bare domain redirects to www),
plus the privacy policy and terms of service at `/legal/privacy/` and `/legal/terms/`,
and copyright-removal help at `/help/copyright/` (heading: “Copyright notices and removals”).
Designated-agent details remain explicitly pending registration until supplied by Derrick.

The game itself is built in `aerobeat-web-assembly`; this repo publishes a chosen signed
build together with the legal pages:

    AWS_PROFILE=aerobeat ops/deploy.sh ../aerobeat-web-assembly/.tmp/<signed-build-dir>

S3 (private) behind CloudFront, with the same security headers the game's own server
uses. Rerun to publish a new build; hashed `assets/` are cached for a year, everything
else is revalidated. Everything is tagged `project=aerobeat`.

The legal pages are a plain-language starting point written by an agent, not by a
lawyer. Have them reviewed before charging money at scale.

## Copyright notice form

`help/copyright/` contains a plain, keyboard-accessible form with folder-local CSS
and JavaScript. It requires no account and posts JSON only to the separate public
`POST /v1/dmca/notices` API. A received reference means pending review, not an
automatic takedown. Fields and the total UTF-8 JSON request (64 KiB) are bounded.
Email fallback and counter-notice instructions remain on the page.
No claimant information is stored by this form in browser storage or URL parameters.

Optional `category=copyright`, `playlistId` and `songKey` query parameters support
links from the game (`playlist` and `song` aliases are also accepted). No personal
information or token belongs in those links. The public playlist lookup lists songs
with checkboxes; chosen song IDs and titles are included in the notice context and
material description. Inaccessible playlists fall back to manual description; the
form does not request private or admin playlist contents.

Run focused source checks without a server or dependencies:

```sh
node --check help/copyright/form.mjs
node --test help/copyright/form.test.mjs
```

These checks cover payload construction, limits, required statements, locator-only
query input, song selection and native form labels. Browser submission, keyboard,
server-error and receipt checks against the actual API are separate acceptance work.

## License

The code is [MIT](LICENSE), Copyright (c) 2026 Gambit Games LLC.

AeroBeat, the AeroBeat logo and AeroBeat art are trademarks of Gambit Games LLC. The open-source license covers the code only and grants no right to use the AeroBeat name or branding; forks must use a different name.
