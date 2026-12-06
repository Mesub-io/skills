# Accesses and offers

Every route here takes the API key (`Authorization: Bearer`) and belongs on the server. Amounts are strings in the token's smallest unit. Before using a field this file does not show, read it in the API reference (`references/docs.md`).

## An access

What a customer gets under one slug, and the plans and offers that grant it. `GET /v1/accesses` lists them, `GET /v1/accesses/{slug}` reads one:

| Field | What it says |
|---|---|
| `slug` | How code names it: what `hasAccess` and the guards take. It shares one namespace with plans: it may wear the slug of a plan it holds, never another plan's |
| `name` | Its name |
| `plans` | Its plans on chain: `slug` and `status` (`active` or `sunset`) |
| `offers` | Its offers, every status: `id`, `name`, `status` |

A plan joins one access at most. Once a purchase or a subscription answers to a slug, the slug never moves (`access_slug_fixed`).

## Create an offer

`POST /v1/offers`:

| Field | Required | What it is |
|---|---|---|
| `name` | yes | What the buyer reads at checkout, 40 characters at most: Latin letters, digits, spaces and `.&'-` |
| `description` | no | A line under the name, 280 characters at most |
| `token` | yes | `SOL`, `USDC`, `USDT` or `PYUSD` |
| `amount` | yes | The price in the token's smallest unit, as a string: `"200000000"` is 200 USDC (6 decimals) |
| `access_kind` | yes | `lifetime` or `pass` |
| `access_days` | on a pass | 1 to 3650. Refused on a lifetime |
| `access` | one of the two | The slug of an existing access of the project. A plan's slug is one only once its access exists |
| `new_access` | one of the two | `{ name, slug? }`: a new access made with the offer. The slug is derived from the name when left out |
| `payout_address` | no | Where the payments go. Left out: the organization's team wallet. Another address only if that wallet approved it as a payee of a live plan of the project |
| `stops_with_plans` | no | Stop selling when the last live plan of its access stops. `true` when left out |

The answer is the offer, `active`: keep its `id`, the checkout route needs it.

`"access":"pro"` answers `access_not_found` while no access wears `pro`, even when a plan does: a plan is not an access until it joins one. For a plan in no access, start with its variants (`POST /v1/plans/{slug}/offers`, below), which make an access wearing the plan's slug; then `POST /v1/offers` with `"access":"<slug>"` for a rung the ladder lacks. Or the user joins the plan to an access in the dashboard. `new_access` with the plan's slug is refused (`slug_names_plan`).

```bash
curl -X POST https://api.mesub.io/v1/offers \
  -H "Authorization: Bearer $MESUB_API_KEY" -H "Content-Type: application/json" \
  -d '{"name":"Pro lifetime","token":"USDC","amount":"200000000","access_kind":"lifetime","access":"pro"}'
```

Ask the user for every value. Never pick a price, a token or a number of days for them.

## A plan's variants

A plan can also be sold once, under its own slug. `GET /v1/plans/{slug}/offer-variants` answers its ladder, by its period:

| The plan bills every | Variants |
|---|---|
| 1 day | a 1 day pass, a 7 day pass, lifetime |
| 7 days | a 7 day pass, a 30 day pass, lifetime |
| 30 days | a 30 day pass, a 365 day pass, lifetime |
| 365 days | a 365 day pass, lifetime |
| any other whole number of days | a pass of one period, lifetime |
| not a whole number of days | lifetime only |

Passes come prefilled with the plan's price times the periods they hold; `taken` marks a rung its access already sells. Then `POST /v1/plans/{slug}/offers` with `variants` (1 to 3, each with `access_kind`, `access_days` on a pass, and `amount`, the lifetime too: Mesub never prices one; optionally `name`, `description`, `token`, the plan's when left out, and `stops_with_plans`), and optionally `payout_address`. All are created or none. A plan in no access gets one, wearing its slug, so `pro` still names the same thing. The variants live in Mesub only: the plan on chain does not change.

## Statuses

| `status` | Sells | What it means |
|---|---|---|
| `active` | yes | |
| `stopped` | no | The plans of its access stopped and it stopped with them (`stops_with_plans`) |
| `archived` | no | Taken down. It frees its place under the tier's cap |

Paid purchases keep their access whatever the offer becomes.

## Edit and archive

- `PATCH /v1/offers/{id}` changes the name, the description, the price, the token (with an amount in the same call), the access kind and days, `stops_with_plans`. Never the access it grants nor where it pays. An open purchase keeps the price it was opened with. Once any purchase exists, the access kind and days stay (`offer_terms_fixed`): archive it and create another.
- `POST /v1/offers/{id}/archive` takes it down. Asked again, the same answer.
- `GET /v1/offers` lists them, newest first, `?access=<slug>` for one access. `GET /v1/offers/{id}` reads one.

## The tier's caps

Counted apart from plans and subscribers, per project:

| Tier | Active offers | Paid purchases, in total |
|---|---|---|
| Free | 1 | 30 |
| Dev | 3 | 150 |
| Business | no limit | no limit |

A plan's variants count as offers, so on Free a plan can be sold once in a single variant.

## Refusals

| Code | Status | What to do |
|---|---|---|
| `offer_cap_reached` | 403 | Archive an offer, or the user moves the project up |
| `token_not_offered` | 400 | Not a token an offer takes on this network |
| `offer_amount_required` | 400 | A new token needs its amount in the same call |
| `variant_not_on_ladder` | 400 | Send a rung `offer-variants` lists |
| `access_not_found`, `offer_not_found`, `plan_not_found` | 404 | A slug or id that is not of this project: check it in the dashboard. A plan's slug before its access exists too: see Create an offer |
| `access_slug_taken`, `slug_names_plan` | 409 | The slug is used: pick another, or name the existing access |
| `variant_taken` | 409 | Its access already sells that rung: edit or archive that offer |
| `offer_archived` | 409 | An archived offer changes no more |
| `offer_terms_fixed` | 409 | A purchase exists: archive and create another |
| `plan_not_joinable` | 409 | The plan failed or is closed: it grants nothing, so it gets no variant |
| `plan_without_slug` | 409 | A plan in no access and with no slug: the user puts it in an access in the dashboard first |
| `receiver_approval_required` | 409 | The payout address is not the team wallet nor a payee it approved: the user approves it in the dashboard |
| `wallet_required`, `team_wallet_required` | 409 | The organization's Owner connects or sets its wallet in the dashboard |
