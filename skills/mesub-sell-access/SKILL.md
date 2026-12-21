---
name: mesub-sell-access
description: Use this skill when an app must sell access once, for life or as a pass of some days, paid on Solana, even if the user just says "let people buy lifetime access", "sell a 30 day pass" or "a one-time payment instead of a subscription". Covers offers (POST /v1/offers, a plan's variants), accesses and their slug, a checkout link per customer, purchase.paid, hasAccess with source and access_until, never paying twice, the network fee and the tier caps on offers and purchases.
compatibility: Node 22 or later, with @mesub/node set up on the server (check package.json and node_modules/@mesub/node/package.json) and MESUB_API_KEY in the server's environment. @mesub/node 0.2.0 has the offers methods; before it, plain HTTP calls to the Mesub API.
license: Apache-2.0
---

# Mesub Sell Access

## Overview

This skill makes an agent sell access once: an offer for life or for some days, a checkout link made on the server, and one slug gating buyers and subscribers. The buyer pays on a Mesub page with a Solana wallet.

## When to use this skill

- The app must sell lifetime access or a pass, alone or beside a subscription plan.
- A plan must also be sold as a pass or for life (its variants).
- A buy button must send a customer to pay, and the app must know they paid.
- A buyer has no access, or is told they already have it.

## Do not use this skill when

- The project has no Mesub code yet: the package, the API key and the client come first.
- The task is a recurring payment, the subscribe window, or the guards in depth.
- The task is the webhook endpoint itself (signature, retries), or tests against a fake Mesub.

## Core guidance

### Start here

1. Check what is installed: `package.json`, the lockfile, `node_modules/@mesub/node/package.json`. From 0.2.0 it has `mesub.offers` (`create`, `checkout`, `activate`) and its routes serve `BuyButton` of `@mesub/react` 0.1.6: read the README. Older: raw HTTP (`assets/checkout-route.ts`).
2. Find `new Mesub(` and how a request learns who the user is. Reuse both.
3. Ask the user, never guess: which offer (its id, from the dashboard or `GET /v1/offers`), or to make one, its price and token, lifetime or a pass of how many days, and which access it grants. Never price an offer.

### The model

- An **access** is what a customer gets under one slug (`pro`), and its `aliases`. It groups plans and offers.
- An **offer** sells it once: `lifetime`, or a `pass` of `access_days` days. `available`: a buyer can pay it now.
- A **purchase**: `open`, then `paid`, or `expired` after 30 minutes unpaid.
- `hasAccess(customer, 'pro')` answers yes for either. One call, never two.

### Make the offer

In the dashboard (One-time offers), or `POST /v1/offers` with `name`, `token` (`SOL`, `USDC`, `USDT`, `PYUSD`; `mint` for another), `amount` in the token's smallest unit as a string (`"200000000"` is 200 USDC), `access_kind`, `access_days` on a pass, and `access` (an access's slug or alias; a plan's own access wears its slug) or `new_access`. A plan's ladder: `GET /v1/plans/{slug}/offer-variants`, then `POST /v1/plans/{slug}/offers`. An offer an agent prepared (`prepare_offer`) is not in `/v1` until activated in the dashboard. Unsold, `PATCH` moves it to another access; sold, merge instead. A prepared offer is deleted in the dashboard, any other archived; `POST /v1/offers/{id}/activate` puts a stopped or archived one on sale again, same payout. More: `references/offers.md`.

### Send the buyer to pay

From a server route of the signed-in user: `POST /v1/offers/{id}/checkouts` with `external_id` (that user's id), or `email` alone for a customer known by email only (neither: `customer_required`), optional `success_url` and `cancel_url`, then redirect to its `url`. Copy `assets/checkout-route.ts`. Details: `references/checkout.md`.

### Rules

- **`external_id` comes from the verified session**, never from the request or the wallet. Why: access goes to the customer named, never the paying wallet.
- **The API key stays on the server.** Make the link in a server route; a buy button calls it.
- **Gate with the access slug, on the server**: a guard or `await mesub.hasAccess(customer, 'pro')`. Never one call per source.
- **Never store "has bought" as the gate.** Mesub knows which passes ran out: ask it. On `subscription.access_revoked`, `detail.still_has_access` true keeps a buyer in.
- **`purchase.paid` is for side effects**: provisioning, an email. Sent once; deduplicate on the event id. `@mesub/node` 0.2.0 `webhooks.verify` types it (`PurchasePaidEvent`); 0.1.7 throws: `references/checkout.md`.
- **Never twice.** A paid lifetime offer is refused again (`offer_already_paid`); a pass bought again stacks its days (`access_until` is that end). Lifetime access bars its plans, passes and other lifetimes (`lifetime_already_held`). So show "you own it", not a buy button, when `source` is `purchase` and `access_until` is null.
- **Lifetime beside a running subscription**: Mesub cancels nothing; the success page offers to cancel.
- **The payout wallet needs an account for the token**, or the offer is refused (`receiver_account_missing`, `_frozen`, `_confidential_only`); the dashboard opens it. Lost while selling: buyers are refused, the Owner and Admins mailed.
- **Mails**: a receipt to the buyer when `email` is known, a new sale to the Owner and Admins. Neither turns off.
- **The link never expires.** Make one per click: Mesub hands back the open purchase.
- **Tell the buyer the cost**: the price plus a network fee, 0.01 USDC, USDT or PYUSD in those tokens, else a little SOL. Mesub takes no fee on sales.
- **Mind the tier.** Free holds 1 offer and 30 paid purchases in total, Dev 3 and 150, Business no limit. Variants and prepared offers count. `offer_cap_reached` (403): archive one or move up; `purchase_cap_reached` (409) on a link: move up.
- **Branch on the error code, never the message**: the offers and checkout references.

### Show where a customer stands

`mesub.access(customer, 'pro')` carries `source` (`subscription` or `purchase`, null without access) and `access_until` (null for life). `@mesub/node` 0.2.0 types it (`AccessSource`); keep a default branch. More: `references/access.md`.

### The check

Go through `checks/verification.md`. You cannot pay from where you run: say what was checked and what was not.

## Related skills

<!-- related:start -->
<!-- Rendered from catalog.yaml by `pnpm render`. Do not edit. -->
This skill works alone: never assume another is installed. A task outside it: name its owner, from `references/kit-directory.md`. Not installed: install it only on the user's yes, else stop and say so. Going on without it is the user's call, keeping its rule:

- `mesub-quickstart`: never ask for the API key; `customer` from the verified session.
- `mesub-gate-access`: gate on the server; an error is never "not subscribed".
- `mesub-subscribe-and-manage`: the widget subscribes; never hand-make that flow.
- `mesub-webhooks`: verify the raw body's signature; deduplicate on the event id.
- `mesub-testing`: never mock `@mesub/node`: a seam and `FakeMesub`.
- `mesub-errors`: branch on `apiCode`, never a message; never loop on `retryable`.
- `mesub-mcp`: ask before any change; never an API key.
<!-- related:end -->

## References

- `references/offers.md`: accesses, offers, a plan's variants, statuses, edits, archive, caps and refusals.
- `references/checkout.md`: the checkout link, what the buyer sees and pays, purchases and their events.
- `references/access.md`: one slug for both sources, `source`, `access_until`, passes and lifetime.
- `references/docs.md`: the docs pages behind this skill.
- `references/kit-directory.md`: every skill, its install and docs.

## Assets

- `assets/checkout-route.ts`: a server route that makes a checkout link for the signed-in user, Express and Next.js.

## Scripts

None.

## Checks

- `checks/verification.md`: the runbook before saying it is done.
