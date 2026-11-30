# aerobeat-website

Hosts AeroBeat at https://www.aerobeat-workouts.com (the bare domain redirects to www),
plus the privacy policy and terms of service at `/legal/privacy/` and `/legal/terms/`.

The game itself is built in `aerobeat-web-assembly`; this repo publishes a chosen signed
build together with the legal pages:

    AWS_PROFILE=aerobeat ops/deploy.sh ../aerobeat-web-assembly/.tmp/<signed-build-dir>

S3 (private) behind CloudFront, with the same security headers the game's own server
uses. Rerun to publish a new build; hashed `assets/` are cached for a year, everything
else is revalidated. Everything is tagged `project=aerobeat`.

The legal pages are a plain-language starting point written by an agent, not by a
lawyer. Have them reviewed before charging money at scale.
