# exchange.effectdraft.com — add-on store (owner decision 2026-12-20)

Implemented per SUBDOMAINS.md §3.7 after the owner's decision to build the
store now, with buying explicitly deferred.

## What exists

- Browse approved add-ons, six categories (effect plugins, templates,
  presets, HTML panels, scripts & automation, assets), app filter, search,
  and an add-on page per listing. Arabic (`/ar/…`) and English.
- Honest empty state: there are no invented add-ons, prices or ratings.
  The store starts empty and fills only with reviewed submissions.
- Submit an add-on (signed-in, verified account): name, summary, category,
  app, version, optional https website, description. **Metadata only** —
  no file upload until a review/signing pipeline exists.
- Owner review queue on the store home (owner = `effectdraft@gmail.com`
  via Google): approve / reject / hide. Only `approved` listings are
  public; `pending` ones are visible only to their developer and the owner.
- Table (migration `0017_exchange.sql`): `exchange_listings`.

## Buying is closed, on purpose

No payment provider is settled yet (Paddle rejected the domain; the owner
will choose a replacement after the programs are finished). Therefore:

- Every store page says plainly: **buying opens later**, after the payment
  provider is settled.
- No prices are accepted, stored in use, or shown. The
  `price_amount_cents` / `price_currency` columns exist for the future
  checkout and stay `NULL`.
- There is no checkout button and no payment code in this change.
  Subscription prices and Paddle wiring elsewhere are untouched.

## Safety

- Same-host `Origin` required for writes, verified account required,
  banned-word list and rate limits shared with the community forum.
- Developer website must be `https://…`; listing text is escaped in the UI.
