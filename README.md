# TSD Watch · Tokenized Securities Data

Venue notices name issuers and funds that object to tokenized trading. Check the first
and latest source notices for each venue. Dates refer to the notices, not receipt dates.

- Search or save tickers at https://arashrahmaniii.github.io/tsv-watch/
- [API and MCP guide](https://arashrahmaniii.github.io/tsv-watch/developers.html) · [Public OpenAPI](https://arashrahmaniii.github.io/tsv-watch/public.openapi.json)
  Use [Verify & download](https://arashrahmaniii.github.io/tsv-watch/developers.html#integrity) before running `uv run --script tsdwatch_bridge.py serve` to query signed
  data on your computer. Use `mcp` instead of `serve` for standard input/output clients.
- Download objections.csv (one row per issuer and venue), objections.json (grouped by issuer),
  named.json (securities named without a recorded objection at that venue) and venues.json.
- market.json contains the dated public token counts, split checks and calendar source.
  If a provider is unavailable, the previous signed snapshot keeps its original dates.
- Subscribe to feed.xml for venue changes or alerts.xml for the wider monitoring feed.
- feeds.json lists the path and SHA-256 digest for each individual ticker feed. For example,
  subscribe to https://arashrahmaniii.github.io/tsv-watch/stocks/A/watch-AAPL.xml in any RSS reader.
  Verify feeds.json against the signed daily manifest, then check the feed against its digest.
  Entries marked "retired" keep the same URL with a coverage notice and no items until
  coverage resumes. This label only describes TSD Watch coverage.
- watch.json includes the matched issuer directory, source timestamps, provider status flags,
  covered SEC filings and event history. Treat missing data as unknown. Calendar coverage varies.
  A provider flag refers to that product only. The site does not provide trading clearance.
- generated_at records the source check in UTC. token_date dates the separate token snapshot.
- verify/ contains the Ed25519 signature over the exact manifest.json bytes and the public key.
  Check each file against its SHA-256 digest. HTML notice hashes cover extracted text.
  The signature authenticates the data files. Source notices establish the facts.

The original public key signs the exact bytes of verify/cloud-key.json in verify/cloud-key.sig.
The record identifies the authorized cloud signing key. The original key is preserved in
verify/original_public_key.pem and in the site history before the transition.

## Official releases and reuse

Start at https://arashrahmaniii.github.io/tsv-watch/. The signed daily manifest identifies our site and support address.
Check the signature using a previously trusted key before comparing download hashes.
Both Python adapter names and both OpenAPI descriptions have signed hashes.
The adapter's third-party dependencies are installed separately.

Public data · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Credit TSD Watch, link to the original release and licence, and note any changes.
Do not imply endorsement. The data licence does not grant trademark rights.
Third-party materials retain their own terms.

Report suspected impersonation, altered downloads or security concerns privately to arashrahmaniii696@gmail.com.
Include the public URL and time. Omit account details, access credentials and customer files.
