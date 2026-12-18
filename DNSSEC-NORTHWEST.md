# DNSSEC — effectdraft.com (finish at Northwest)

Status: DNSSEC is already enabled in Cloudflare and waiting for the DS record
at the registrar. Nothing on the site changes; this only adds the registrar
half so resolvers can verify Cloudflare's DNS answers.

## Exact DS record to add at Northwest

- Domain: `effectdraft.com`
- Key tag: `2371`
- Algorithm: `13` (ECDSAP256SHA256)
- Digest type: `2` (SHA-256)
- Digest: `A1E4E7E102DEDAC222B4AC3FD5225E03A3DC376ACA6E22F989C7859E74AF08EC`

Copy the digest exactly — one wrong character breaks DNSSEC validation and
can make the domain unreachable for validating resolvers.

## Steps (Ahmed, in his own Northwest account)

1. Open the domain page directly:
   https://accounts.northwestregisteredagent.com/#/web-services/domains/644037c2-cd74-4674-a855-63b645dda7be?view=dns
2. Find the DNSSEC section (may be labelled "DNSSEC" / "DS records" /
   "Add DS record"). If there is no DNSSEC section on that page, use
   Northwest support chat and give them the four values above — do not let
   anyone change the nameservers instead.
3. Add one DS record with Key tag 2371, Algorithm 13, Digest type 2, and
   the digest above. Save.
4. Do NOT change: nameservers (stay `peyton.ns.cloudflare.com` /
   `sue.ns.cloudflare.com`), MX/SPF email records, or the Google Search
   Console verification TXT in Cloudflare.

## Verify afterwards

- Cloudflare dashboard → effectdraft.com → DNS → Settings → DNSSEC should
  move from "Pending" to "Active" (can take a few hours after the DS record
  is published by the registry).
- Quick public check: https://dnssec-analyzer.verisignlabs.com/effectdraft.com
  should show a DS record at the parent and a valid chain.
- If the site stops resolving right after adding it, the digest was typed
  wrong: remove the DS record at Northwest first (restores normal DNS),
  then re-add it copied exactly.
