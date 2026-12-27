# Delist the checked/WIP review

Complete. Published b193e31. Both hub URLs returned HTTP 200 and matched the 2,070-byte source. Game, untested UI, release candidate and knee tuning were unchanged. Home v2 returned HTTP 200 with the WIP review title. Independent foreground QA repeated the diff and live checks with no findings. Board steward notified.

Approved by Derrick via the AeroBeat Coordinator. Owner: session-1916e207-b959-47b5-9d19-a0b68fb43901, aerobeat-web-assembly-le0v7.

1. Remove only the Home v2 card in review/index.html. Live and origin match 77e5f02. Publish that object conditionally; no game release.
2. Check both hub URLs against source over HTTP, retain the other four links and verify Home v2 directly. No browser requested.
3. Notify the board steward, independently review the published result and document it here. No README change needed for the link list.
