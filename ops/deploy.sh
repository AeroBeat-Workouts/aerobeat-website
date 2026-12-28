#!/usr/bin/env bash
# Publish AeroBeat to https://www.aerobeat-workouts.com (and redirect the bare domain).
# Idempotent: rerun to publish a new game build.
#
#   AWS_PROFILE=aerobeat ops/deploy.sh <game-build-dir>
#   e.g. ../aerobeat-web-assembly/.tmp/cpu-r158-verified-4ac9ba3
#
# Layout: S3 bucket aerobeat-site-<account> (private) behind CloudFront (origin access
# control). The game build is the site root; legal pages are added under /legal/.
# Response headers match scripts/serve-friend-game.js in aerobeat-web-assembly (CSP
# for the document and assets, nosniff, no-referrer). All resources are tagged
# project=aerobeat.
set -euo pipefail
cd "$(dirname "$0")/.."
BUILD="${1:?usage: deploy.sh <game-build-dir>}"
[ -f "$BUILD/index.html" ] || { echo "no index.html in $BUILD" >&2; exit 1; }
export AWS_REGION=us-east-1 AWS_PAGER=""
AWS="${AWS:-aws}"
ACCT="$($AWS sts get-caller-identity --query Account --output text)"
BUCKET="aerobeat-site-$ACCT"
WWW=www.aerobeat-workouts.com; APEX=aerobeat-workouts.com
TAG="Key=project,Value=aerobeat"
say() { printf '\n== %s\n' "$*"; }
ZONE_ID="$($AWS route53 list-hosted-zones-by-name --dns-name $APEX --query 'HostedZones[0].Id' --output text | sed 's|/hostedzone/||')"

say "bucket $BUCKET"
$AWS s3api head-bucket --bucket "$BUCKET" 2>/dev/null || $AWS s3api create-bucket --bucket "$BUCKET" >/dev/null
$AWS s3api put-bucket-tagging --bucket "$BUCKET" --tagging "TagSet=[{$TAG}]"
$AWS s3api put-public-access-block --bucket "$BUCKET" --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

say "upload"
STAGE="$(mktemp -d)"; trap 'rm -rf "$STAGE"' EXIT
cp -a "$BUILD/." "$STAGE/"
# The current brand icons win over the build, so promoting an older release cannot bring the old logo back.
cp favicon.ico icon-512.png "$STAGE/"
mkdir -p "$STAGE/legal" "$STAGE/link" "$STAGE/help" "$STAGE/f" && cp -a legal/. "$STAGE/legal/" && cp -a link/. "$STAGE/link/" && cp -a help/. "$STAGE/help/" && cp -a f/. "$STAGE/f/" && mkdir -p "$STAGE/auth" && cp auth/cognito.js auth/callback.js auth/report-profile.js "$STAGE/auth/" && cp auth/callback.html "$STAGE/auth/callback"
# Hashed assets never change; everything else is revalidated.
$AWS s3 sync "$STAGE/assets" "s3://$BUCKET/assets" --delete --cache-control "public,max-age=31536000,immutable" --only-show-errors
$AWS s3 sync "$STAGE" "s3://$BUCKET" --delete --exclude "assets/*" --exclude "review/*" --exclude "releases/*" --exclude "email/v1/*" --cache-control "no-cache" --only-show-errors
# /auth/callback has no extension (it is the Cognito redirect URL): serve it as HTML.
$AWS s3 cp "$STAGE/auth/callback" "s3://$BUCKET/auth/callback" --content-type "text/html; charset=utf-8" --cache-control no-cache --only-show-errors
for ext in wasm:application/wasm task:application/octet-stream glb:model/gltf-binary; do
  e="${ext%%:*}"; t="${ext#*:}"
  find "$STAGE" -name "*.$e" -printf '%P\n' | while read -r f; do
    $AWS s3 cp "s3://$BUCKET/$f" "s3://$BUCKET/$f" --content-type "$t" --metadata-directive REPLACE \
      --cache-control "$( [[ $f == assets/* ]] && echo public,max-age=31536000,immutable || echo no-cache)" --only-show-errors
  done
done

say "certificate"
CERT="$($AWS acm list-certificates --query "CertificateSummaryList[?DomainName=='$WWW'].CertificateArn | [0]" --output text)"
if [ "$CERT" = None ]; then
  CERT="$($AWS acm request-certificate --domain-name $WWW --subject-alternative-names $APEX --validation-method DNS --tags "$TAG" --query CertificateArn --output text)"
  sleep 8
fi
if [ "$($AWS acm describe-certificate --certificate-arn "$CERT" --query Certificate.Status --output text)" != ISSUED ]; then
  $AWS acm describe-certificate --certificate-arn "$CERT" --query 'Certificate.DomainValidationOptions[].ResourceRecord.[Name,Value]' --output text |
  sort -u | while read -r n v; do
    $AWS route53 change-resource-record-sets --hosted-zone-id "$ZONE_ID" --change-batch \
      "{\"Changes\":[{\"Action\":\"UPSERT\",\"ResourceRecordSet\":{\"Name\":\"$n\",\"Type\":\"CNAME\",\"TTL\":300,\"ResourceRecords\":[{\"Value\":\"$v\"}]}}]}" >/dev/null
  done
  $AWS acm wait certificate-validated --certificate-arn "$CERT"
fi

say "cloudfront"
OAC="$($AWS cloudfront list-origin-access-controls --query "OriginAccessControlList.Items[?Name=='aerobeat-site'].Id | [0]" --output text)"
[ "$OAC" = None ] && OAC="$($AWS cloudfront create-origin-access-control --origin-access-control-config \
  Name=aerobeat-site,SigningProtocol=sigv4,SigningBehavior=always,OriginAccessControlOriginType=s3 --query OriginAccessControl.Id --output text)"

DOC_CSP="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://api.aerobeat-workouts.com https://aerobeat-workouts.auth.us-east-1.amazoncognito.com https://api.beatsaver.com https://r2cdn.beatsaver.com; media-src 'self' blob: https://cfcdn.beatsaver.com; worker-src 'self' blob:; frame-ancestors *; base-uri 'none'; form-action 'none'; object-src 'none'"
ASSET_CSP="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'"
mk_headers() { # name csp
  local id; id="$($AWS cloudfront list-response-headers-policies --type custom --query "ResponseHeadersPolicyList.Items[?ResponseHeadersPolicy.ResponseHeadersPolicyConfig.Name=='$1'].ResponseHeadersPolicy.Id | [0]" --output text)"
  local cfg; cfg="$(python3 -c "import json,sys;print(json.dumps({'Name':sys.argv[1],'SecurityHeadersConfig':{
    'ContentSecurityPolicy':{'Override':True,'ContentSecurityPolicy':sys.argv[2]},
    'ContentTypeOptions':{'Override':True},
    'ReferrerPolicy':{'Override':True,'ReferrerPolicy':'no-referrer'},
    'StrictTransportSecurity':{'Override':True,'AccessControlMaxAgeSec':31536000,'IncludeSubdomains':False,'Preload':False}}}))" "$1" "$2")"
  if [ "$id" = None ]; then
    $AWS cloudfront create-response-headers-policy --response-headers-policy-config "$cfg" --query ResponseHeadersPolicy.Id --output text
  else
    # CloudFront headers policies and functions cannot carry tags, so the agent policy
    # cannot change them after creation. Existing ones are reused as-is.
    echo "$id"
  fi
}
H_DOC="$(mk_headers aerobeat-site-document "$DOC_CSP")"
H_ASSET="$(mk_headers aerobeat-site-assets "$ASSET_CSP")"
H_LEGAL="$(mk_headers aerobeat-site-legal "default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")"
CACHE_OPT=658327ea-f89d-4fab-a63d-7e88639e58f6   # AWS managed CachingOptimized

# Viewer-request CloudFront Function on every behavior: bare domain -> www; folder URLs serve
# their index.html; friend-invite links /f/<token> (last segment has no ".") serve /f/index.html.
# Functions cannot carry tags, so the agent policy cannot update one after creation. The name
# therefore carries a hash of the code: changed code creates and publishes a new function, and
# the existing distribution is pointed at it below. Superseded functions stay behind, unused.
FN_CODE='function handler(e){var r=e.request;var h=r.headers.host&&r.headers.host.value;if(h==="aerobeat-workouts.com"){return{statusCode:301,statusDescription:"Moved",headers:{location:{value:"https://www.aerobeat-workouts.com"+r.uri}}}}var u=r.uri;if(u==="/f"||(u.indexOf("/f/")===0&&u.slice(u.lastIndexOf("/")+1).indexOf(".")<0)){r.uri="/f/index.html";return r}if(u.endsWith("/")){r.uri+="index.html"}return r}'
FN="aerobeat-site-viewer-$(printf '%s' "$FN_CODE" | sha256sum | cut -c1-12)"
printf '%s' "$FN_CODE" > "$STAGE/fn.js"
if ! $AWS cloudfront describe-function --name "$FN" >/dev/null 2>&1; then
  $AWS cloudfront create-function --name "$FN" --function-config Comment=aerobeat,Runtime=cloudfront-js-2.0 --function-code "fileb://$STAGE/fn.js" >/dev/null
fi
if ! $AWS cloudfront describe-function --name "$FN" --stage LIVE >/dev/null 2>&1; then
  E="$($AWS cloudfront describe-function --name "$FN" --query ETag --output text)"
  $AWS cloudfront publish-function --name "$FN" --if-match "$E" >/dev/null
fi
FN_ARN="$($AWS cloudfront describe-function --name "$FN" --stage LIVE --query FunctionSummary.FunctionMetadata.FunctionARN --output text)"

DIST="$($AWS cloudfront list-distributions --query "DistributionList.Items[?Comment=='aerobeat-site'].Id | [0]" --output text)"
python3 - "$STAGE/dist.json" << PY
import json,sys,time
fa={"Quantity":1,"Items":[{"EventType":"viewer-request","FunctionARN":"$FN_ARN"}]}
def beh(path,hp):
    b={"TargetOriginId":"site","ViewerProtocolPolicy":"redirect-to-https","CachePolicyId":"$CACHE_OPT",
       "ResponseHeadersPolicyId":hp,"Compress":True,"AllowedMethods":{"Quantity":2,"Items":["GET","HEAD"]},
       "FunctionAssociations":fa}
    if path: b["PathPattern"]=path
    return b
cfg={"CallerReference":str(time.time()),"Comment":"aerobeat-site","Enabled":True,"DefaultRootObject":"index.html",
 "Aliases":{"Quantity":2,"Items":["$WWW","$APEX"]},"HttpVersion":"http2and3","PriceClass":"PriceClass_100",
 "Origins":{"Quantity":1,"Items":[{"Id":"site","DomainName":"$BUCKET.s3.us-east-1.amazonaws.com",
   "OriginAccessControlId":"$OAC","S3OriginConfig":{"OriginAccessIdentity":""}}]},
 "DefaultCacheBehavior":beh(None,"$H_DOC"),
 "CacheBehaviors":{"Quantity":2,"Items":[beh("/assets/*","$H_ASSET"),beh("/legal/*","$H_LEGAL")]},
 "ViewerCertificate":{"ACMCertificateArn":"$CERT","SSLSupportMethod":"sni-only","MinimumProtocolVersion":"TLSv1.2_2021"}}
json.dump(cfg,open(sys.argv[1],"w"))
PY
if [ "$DIST" = None ]; then
  DIST="$($AWS cloudfront create-distribution-with-tags --distribution-config-with-tags \
    "{\"DistributionConfig\":$(cat "$STAGE/dist.json"),\"Tags\":{\"Items\":[{\"Key\":\"project\",\"Value\":\"aerobeat\"}]}}" --query Distribution.Id --output text)"
else
  # Existing distribution: point every behavior at the current viewer function when it changed.
  $AWS cloudfront get-distribution-config --id "$DIST" --output json > "$STAGE/live.json"
  # Exit 0: behaviors changed (write the new config); 3: already current; anything else fails the deploy.
  RC=0; python3 -c '
import json,sys
live=json.load(open(sys.argv[1])); cfg=live["DistributionConfig"]
fa={"Quantity":1,"Items":[{"EventType":"viewer-request","FunctionARN":sys.argv[2]}]}
behs=[cfg["DefaultCacheBehavior"]]+cfg.get("CacheBehaviors",{}).get("Items",[])
if all(b.get("FunctionAssociations")==fa for b in behs): sys.exit(3)
for b in behs: b["FunctionAssociations"]=fa
json.dump(cfg,open(sys.argv[3],"w")); open(sys.argv[4],"w").write(live["ETag"])
' "$STAGE/live.json" "$FN_ARN" "$STAGE/dist-new.json" "$STAGE/etag" || RC=$?
  [ "$RC" = 0 ] || [ "$RC" = 3 ] || { echo "could not read the distribution config (exit $RC)" >&2; exit 1; }
  if [ "$RC" = 0 ]; then
    $AWS cloudfront update-distribution --id "$DIST" --if-match "$(cat "$STAGE/etag")" --distribution-config "file://$STAGE/dist-new.json" >/dev/null
    echo "viewer function -> $FN"
  fi
  # Content is in S3, so a new build only needs the cache cleared.
  $AWS cloudfront create-invalidation --distribution-id "$DIST" --paths "/*" >/dev/null
fi
CF_DOMAIN="$($AWS cloudfront get-distribution --id "$DIST" --query Distribution.DomainName --output text)"

say "bucket policy (CloudFront only)"
$AWS s3api put-bucket-policy --bucket "$BUCKET" --policy "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Principal\":{\"Service\":\"cloudfront.amazonaws.com\"},\"Action\":\"s3:GetObject\",\"Resource\":\"arn:aws:s3:::$BUCKET/*\",\"Condition\":{\"StringEquals\":{\"AWS:SourceArn\":\"arn:aws:cloudfront::$ACCT:distribution/$DIST\"}}}]}"

say "dns"
for name in $WWW $APEX; do for type in A AAAA; do
  $AWS route53 change-resource-record-sets --hosted-zone-id "$ZONE_ID" --change-batch \
    "{\"Changes\":[{\"Action\":\"UPSERT\",\"ResourceRecordSet\":{\"Name\":\"$name\",\"Type\":\"$type\",\"AliasTarget\":{\"HostedZoneId\":\"Z2FDTNDATAQYW2\",\"DNSName\":\"$CF_DOMAIN\",\"EvaluateTargetHealth\":false}}}]}" >/dev/null
done; done

say "done"
echo "https://$WWW  (CloudFront $DIST, $CF_DOMAIN; first deploy takes a few minutes to spread)"
