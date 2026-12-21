# Accesses and offers

Every route here takes the API key (`Authorization: Bearer`) and belongs on the server. Amounts are strings in the token's smallest unit. Before using a field this file does not show, read it in the API reference (`references/docs.md`).

## An access

What a customer gets under one slug, and the plans and offers that grant it. `GET /v1/accesses` lists them, `GET /v1/accesses/{slug}` reads one:

| Field | What it says |
|---|---|
| `slug` | How code names it: what `hasAccess` and the guards take. It shares one namespace with plans: it may wear the slug of a plan it holds, never another plan's |
| `name` | Its name |
| `aliases` | The slugs of the accesses merged into it: each still answers for this one |
| `plans` | Its plans on chain: `slug` and `status` (`active` or `sunset`) |
| `offers` | Its offers, every status: `id`, `name`, `status` |

Every plan with a slug has its own access from its creation, named after it and wearing its slug, so a plan's slug names an access at once: even before the plan is signed, `access` on an offer takes it, though `plans` lists the plan only once it is on chain. A plan is in one access at most. Accesses are grouped and merged in the dashboard (the Access page): a merged access's slug stays as an alias of the other, and `GET /v1/accesses/{slug}` or `access` on an offer takes an alias as well. No route sets or changes a slug: Mesub derives it from the name, a new access's included (suffixed `-2` and on when taken). Renaming an access never moves its slug; a plan not yet signed, renamed, takes its access's slug along, until a purchase or a subscription answers to it. From then on the slug never moves.

## Create an offer

`POST /v1/offers`:

| Field | Required | What it is |
|---|---|---|
| `name` | yes | What the buyer reads at checkout, 40 characters at most: Latin letters, digits, spaces and `.&'-` |
| `description` | no | A line under the name, 280 characters at most |
| `token` | one of the two | `SOL`, `USDC`, `USDT` or `PYUSD` |
| `mint` | one of the two | Another Solana token, by its mint. Refused for one no payment could move (`mint_*` codes) |
| `amount` | yes | The price in the token's smallest unit, as a string: `"200000000"` is 200 USDC (6 decimals) |
| `access_kind` | yes | `lifetime` or `pass` |
| `access_days` | on a pass | 1 to 3650. Refused on a lifetime |
| `access` | no | The slug of an access of the project, or an alias of one. A plan's slug names its own access |
| `new_access` | no | `{ name }`: a new access made with the offer, its slug derived from the name. A `slug` is refused. Neither `access` nor `new_access`: a new access named after the offer |
| `payout_address` | no | Where the payments go. Left out: the organization's team wallet. Another address only if that wallet approved it as a payee of a live plan of the project |
| `stops_with_plans` | no | Stop selling when the last live plan of its access stops. `true` when left out |

The answer is the offer, `active`: keep its `id`, the checkout route needs it. It also carries `available` (a buyer can pay it now: `active`, and the project under its tier's paid purchases) and `logo_url` (its own logo, set in the dashboard, else null; the checkout page shows it before the project's).

**The payout wallet must hold an account for the token.** An offer goes on sale, by creation, a change of token or `activate`, only when its payout wallet has an account for the offer's token (SOL needs none): else `receiver_account_missing`, and `receiver_account_frozen` or `receiver_account_confidential_only` for one no payment can reach. The user opens the account from the offer in the dashboard; their wallet pays its rent once. If the account goes missing or frozen while the offer sells, buyers are refused at checkout, the dashboard flags the offer, and the Owner and Admins get one email each time it happens. Nothing to change in the code.

`"access":"pro"` answers `access_not_found` only when no access of the project wears `pro` or keeps it as an alias. To sell a plan once, `"access":"<plan slug>"` works, or its variants (below) for the usual ladder.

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

Passes come prefilled with the plan's price times the periods they hold; `taken` marks a rung its access already sells. Then `POST /v1/plans/{slug}/offers` with `variants` (1 to 3, each with `access_kind`, `access_days` on a pass, and `amount`, the lifetime too: Mesub never prices one; optionally `name`, `description`, `token`, the plan's when left out, and `stops_with_plans`), and optionally `payout_address`. All are created or none, in the plan's access, so `pro` still names the same thing. The variants live in Mesub only: the plan on chain does not change.

## Statuses

| `status` | Sells | What it means |
|---|---|---|
| `active` | yes | |
| `stopped` | no | The plans of its access stopped and it stopped with them (`stops_with_plans`) |
| `archived` | no | Taken down. It frees its place under the tier's cap |

`active` is not `available`: an active offer of a project past its tier's paid purchases cannot be paid. Show a buy button on `available`. Taking a plan out of an access never stops its offers.

An offer an agent prepared through the Mesub MCP server (`prepare_offer`) is not in `/v1` at all until the Owner or an Admin activates it in the dashboard; while it waits it holds one of the tier's offer places.

Paid purchases keep their access whatever the offer becomes.

## Edit and archive

- `PATCH /v1/offers/{id}` changes the name, the description, the price, the token (with an amount in the same call), the access kind and days, `stops_with_plans`, and `access`, the access it grants (a slug or an alias), only while nobody paid the offer and no payment of it is on its way: then `offer_access_fixed`, since its buyers hold that slug, and only merging the accesses in the dashboard moves it. The access it leaves is removed when nothing else holds it. Never where it pays. An open purchase follows a new price or token: it is closed and reopened at the new terms, unless a payment of it is on its way. Once any purchase exists, the access kind and days stay (`offer_terms_fixed`): archive it and create another.
- `POST /v1/offers/{id}/archive` takes it down. Asked again, the same answer. No route deletes an offer: one an agent prepared and nobody activated is deleted in the dashboard, any other is archived.
- `POST /v1/offers/{id}/activate` (`mesub.offers.activate(id)` from `@mesub/node` 0.2.0) puts a stopped or archived offer on sale again. Every check of a new offer runs again: the tier's cap, the token, the payout's token account. Its payout address never changes: no longer the team wallet nor a payee it approves on a live plan, it is refused `receiver_approval_required`; create a new offer to pay another address. One that stops with its plans, in an access with no live plan: `offer_plans_stopped`; turn `stops_with_plans` off with `PATCH` first, or add a live plan (turning it off alone puts nothing on sale). Asked of an active offer, the same answer. Purchases stay as they were.
- `GET /v1/offers` lists them, newest first, `?access=<slug>` for one access. `GET /v1/offers/{id}` reads one.

## The tier's caps

Counted apart from plans and subscribers, per project:

| Tier | Offers, active or prepared | Paid purchases, in total |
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
| `access_not_found`, `offer_not_found`, `plan_not_found` | 404 | A slug or id that is not of this project: check it in the dashboard |
| `access_slug_taken`, `slug_names_plan` | 409 | The name gives a slug already used: pick another name, or name the existing access |
| `variant_taken` | 409 | Its access already sells that rung: edit or archive that offer |
| `offer_archived` | 409 | An archived offer changes no more |
| `offer_terms_fixed` | 409 | A purchase exists: archive and create another |
| `offer_plans_stopped` | 409 | `activate` on an offer that stops with its plans, and its access has no live plan: turn `stops_with_plans` off, or add a plan |
| `receiver_account_missing` | 409 | The payout wallet has no account for the token: the user opens it from the offer in the dashboard |
| `receiver_account_frozen`, `receiver_account_confidential_only` | 409 | The payout's account for the token can take no payment: another token, or the user sorts the account out |
| `offer_access_fixed` | 409 | Someone paid the offer, or a payment is on its way: its access stays. Merge the accesses in the dashboard instead |
| `plan_not_joinable` | 409 | The plan failed or is closed: it grants nothing, so it gets no variant |
| `plan_without_slug` | 409 | A plan with no slug and in no access: it cannot be sold once until the user puts it in an access in the dashboard |
| `receiver_approval_required` | 409 | The payout address is not the team wallet nor a payee it approved, on creation or `activate`: the user approves it in the dashboard, or creates a new offer |
| `wallet_required`, `team_wallet_required` | 409 | The organization's Owner connects or sets its wallet in the dashboard |
