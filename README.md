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

## License

The code is [MIT](LICENSE), Copyright (c) 2026 Gambit Games LLC.

AeroBeat, the AeroBeat logo and AeroBeat art are trademarks of Gambit Games LLC. The open-source license covers the code only and grants no right to use the AeroBeat name or branding; forks must use a different name.
