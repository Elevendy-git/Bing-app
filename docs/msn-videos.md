# MSN Shorts in Prototype

`GET /api/msn-videos` returns anonymous video content from MSN’s public Watch
Shorts channel. The fixed upstream is
`https://assets.msn.com/service/MSN/Feed/me`, using `ocid=watch`, `cm=en-sg`,
`contentType=video`, `queryType=myfeed`, `query=watch-shorts`, `$top=12` and
`responseSchema=cardview`. It reuses the public web-client identifier already
used by news; `MSN_FEED_API_KEY` remains an optional server-side override.
No account cookie, user ID, request query or activity history is forwarded.

The public response was verified on 2026-12-11. It supplies `subCards` containing
video records, rather than the news feed’s `sections[].cards`. The adapter maps
real IDs, titles, canonical MSN URLs, poster images and focal points, publisher
names/logos, `videoMetadata.playTime` in seconds and `externalVideoFiles`.
It selects an HTTPS MP4 with `height > width` on MSN’s known media CDN: some
smaller transcodes of the same video are landscape, so choosing the smallest
file without checking dimensions would select the wrong source. Missing logos
remain null; incomplete, duplicate, advertising and landscape-only records are
omitted. At most 12 videos are returned in provider order.

This is MSN’s Shorts channel, which can include longer portrait videos. The
adapter preserves published durations and does not invent a short-form duration
limit. Media supports native browser playback directly from the CDN; no file is
downloaded or proxied by the backend. Four representative portrait MP4s returned
HTTP 200 with byte ranges and permissive CORS during verification.

The handler shares an in-flight public request and caches its successful result
for five minutes. It has an eight-second upstream deadline and a 2 MiB response
limit. Failures return HTTP 502 and no design/example data. The response exposes
only `source`, `market`, `fetchedAt` and normalized `items`, never upstream feed,
continuation, API-client or telemetry metadata. Both Vite dev/preview middleware
and the standalone public API register the route. Static deployments use the
existing `VITE_API_BASE_URL` backend setting.
