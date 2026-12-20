# TSV Watch: issuer objections to tokenized trading

Venue notices name issuers and funds that object to tokenized trading. Check the first
and latest source notices for each venue. Dates refer to the notices, not receipt dates.

- Search or save tickers at https://arashrahmaniii.github.io/tsv-watch/
- Download objections.csv (one row per issuer and venue), objections.json (grouped by issuer),
  named.json (securities named without a recorded objection at that venue) and venues.json.
- market.json contains the dated public token counts, split checks and calendar source.
  If a provider is unavailable, the previous signed snapshot keeps its original dates.
- Subscribe to feed.xml for newly observed objections and notices.
- generated_at records the source check in UTC. token_date dates the separate token snapshot.
- verify/ contains the Ed25519 signature over the exact manifest.json bytes and the public key.
  Check each file against its SHA-256 digest. HTML notice hashes cover extracted text.
  The original key signed verify/cloud-key.json. Verify cloud-key.sig with original_public_key.pem
  and compare the certified SHA-256 fingerprint with the current public_key.pem.
  The signature authenticates the data files. Source notices establish the facts.

The original public key signs the exact bytes of verify/cloud-key.json in verify/cloud-key.sig.
The record identifies the authorized cloud signing key. The original key is preserved in
verify/original_public_key.pem and in the site history before the transition.

Data licence — CC BY 4.0. Cite TSV Watch, “Issuer objections to tokenized trading”, https://arashrahmaniii.github.io/tsv-watch/
Contact arashrahmaniii696@gmail.com
