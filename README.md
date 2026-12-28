# aerobeat-website

Hosts AeroBeat at https://www.aerobeat-workouts.com (the bare domain redirects to www),
plus the privacy policy and terms of service at `/legal/privacy/` and `/legal/terms/`,
and copyright-removal help at `/help/copyright/` (heading: “Copyright notices and removals”).
The designated agent is Derrick Barra, Gambit Games LLC, at `gambitgamesllc@gmail.com`.
US Copyright Office registration `DMCA-1088185` is active, effective December 2, 2026;
listed alternate names are AeroBeat and aerobeat-workouts.com. Verify through the
[public directory](https://dmca.copyright.gov/osp/). Street address and telephone
are intentionally not published here pending Derrick's direction.

The game itself is built in `aerobeat-web-assembly`; this repo publishes a chosen signed
build together with the legal pages:

    AWS_PROFILE=aerobeat ops/deploy.sh ../aerobeat-web-assembly/.tmp/<signed-build-dir>

S3 (private) behind CloudFront, with the same security headers the game's own server
uses. Rerun to publish a new build; hashed `assets/` are cached for a year, everything
else is revalidated. Everything is tagged `project=aerobeat`.

`favicon.ico` and `icon-512.png` are the current AeroBeat icon (white wrist trace on ink), from
`aerobeat-branding/derived`. Every deploy publishes them at the site root. `/icon-512.png` is also
the image that shared links and external app listings show, so keep its URL stable.

The legal pages are a plain-language starting point written by an agent, not by a
lawyer. Have them reviewed before charging money at scale.

## Copyright notice form

The December3 compliance update changes the published policy from upload-only
blocking to human-reviewed account termination after three confirmed infringements
within365 days. It describes retained-content counter-notice put-back without
reupload and review by the designated agent within two business days. This policy candidate must
not be published before the matching backend behavior is deployed and checked;
see the service `.plans/2026-12-03-dmca-compliance-gaps.md` and Bead
`aerobeat-web-assembly-fk1x`. Source tests are not installed acceptance.

`help/copyright/` contains a plain, keyboard-accessible form with folder-local CSS
and JavaScript. It requires no account and posts JSON only to the separate public
`POST /v1/dmca/notices` API. A received reference means pending review, not an
automatic takedown. Fields and the total UTF-8 JSON request (64 KiB) are bounded.
Email fallback and counter-notice instructions remain on the page.
No claimant information is stored by this form in browser storage or URL parameters.

Game links use `category=copyright`, `playlistId`, repeated `songKey` parameters,
and `playlistSource=aerobeat|beatsaver` (default AeroBeat). No personal information
or token belongs in those links. Song hints remain editable, one ID per line;
hints and checkbox selections merge into `context.songKeys` (at most 100 IDs).
Selected titles and IDs also enter the material description.

AeroBeat lookup uses only the anonymous legal locator
`GET /v1/dmca/playlists/:id` for already-released playlist metadata, not audio,
charts, private playlists or admin data. BeatSaver numeric playlist IDs use its
existing public catalog resolver. Unavailable lookups fall back to manual description.

Email prefill delegates to the shared `/auth/report-profile.js` helper's
`getSignedInProfile()`. That helper owns existing-session selection and provider
refresh; its suggestions are not identity verification. The copyright form has no
token storage reader or login/refresh flow.
Missing helper, session or email leaves manual entry available. The profile name
is shown as context, not a legal name. Legal name, address, telephone and signature
are supplied by the claimant. Suggested email stays editable, and an asynchronous
profile response never overwrites an email the claimant has already edited.

Run focused source checks without a server or dependencies:

```sh
node --check help/copyright/form.mjs
node --test help/copyright/form.test.mjs
```

These checks cover payload construction, limits, required statements, locator-only
query input, song selection and native form labels. Browser submission, keyboard,
server-error and receipt checks against the actual API are separate acceptance work.

The December3 installed check passed on website `0aec7ab` and API `39d501b`:
one unmocked anonymous synthetic submission, complete protected operator review,
then rejection/closure with the notice audit retained. No removal or game redeploy
was performed. Repeat instructions and actual screenshots/results are in
[`evidence/public-dmca/README.md`](evidence/public-dmca/README.md). Public submission
must not be repeated without current clearance and operator cleanup readiness.

## Friend invite links (`/f/<token>`)

In the game, Account → Invite friends makes a link like `https://www.aerobeat-workouts.com/f/<token>`
(`POST /v1/friends/invites`: valid 7 days, 10 uses). `f/` is the page that link opens. Publish it together with or after the API change that answers `expired_token` for dead links (bsgen `feat/bfbg32-invite-errors`); the game keeps link sharing off (`INVITE_LINKS_LIVE`) until then.
"Join and add friend" signs in or signs up through the same Cognito hosted UI as `link/`.
It uses the shared `/auth/callback` forwarder, which returns to `/f/<token>`, and keeps the token in
sessionStorage across the round trip. A brand-new account first answers the birth month and year step
(`PUT /v1/me/age`, the same one the game asks). The page then sends `POST /v1/friends/requests {invite}`.
For a new account the server also records the referral: the friend's first month of Pro is free,
and the inviter gets a credit. The page shows the result or a plain error: expired or used up,
your own link, or Friends turned off.

S3 has no object at `/f/<token>`, so the viewer-request CloudFront Function in `ops/deploy.sh` rewrites
`/f`, `/f/` and `/f/<anything without a dot>` to `/f/index.html`. Real files such as `/f/invite.js` pass through.
That function's name carries a hash of its code, and deploy points the distribution at the current one.
This is needed because the agent AWS policy cannot update an untagged function.

    node --test test/invite-page.test.mjs   # outcomes, token parsing and the exact viewer-function code

## License

The code is [MIT](LICENSE), Copyright (c) 2026 Gambit Games LLC.

AeroBeat, the AeroBeat logo and AeroBeat art are trademarks of Gambit Games LLC. The open-source license covers the code only and grants no right to use the AeroBeat name or branding; forks must use a different name.
