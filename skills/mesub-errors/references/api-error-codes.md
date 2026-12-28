# The error codes of the Mesub API

The lookup table of every code a call with an API key can meet, and of the dashboard's that a user may report. Find the code, read what it means and what to do. Mesub has a few more, on the routes of its agent server and of the dashboard's sign-in: no call with an API key answers them.

- **API code**: the `code` of Mesub's error body. In `@mesub/node` it is `error.apiCode`; in a refusal of the widget routes it is `error.code` of the JSON body.
- **SDK code**: the coarser `error.code` of a `MesubError`. It follows the status: 400 `invalid_request`, 401 `unauthorized`, 403 `forbidden`, 404 `not_found` (`plan_not_found` keeps its own), 409 `conflict`, 429 `rate_limited`, 500 and above `unavailable`, anything else `unexpected`.
- **Wait**: "yes" means `retryable` is true: the same request, unchanged, may succeed later. Everything else is final until something changes.
- **`request_id`**: every error body carries it (`req_` and 24 letters or digits), and every answer, errors included, carries it in the `Mesub-Request-Id` header. Log it beside the code, and quote it to Mesub support: it finds the request in Mesub's logs. It names the HTTP request, nothing else.

New codes are added. None is renamed, save two before the first integrator: `plan_deleted` became `plan_removed` and `plan_rebuilt` became `plan_replaced`. Mesub no longer answers the old names, so a branch on them never matches. An unknown code is handled by its status and its `retryable`, never as a crash.

## General

| API code | Status | Wait | What it means | What to do |
|---|---|---|---|---|
| `invalid_request` | 400 | no | A parameter is missing, malformed, or not one the route knows | Read `message` (a validation error lists every fault; the SDK joins them with `; `) and fix the call |
| `unsupported_version` | 400 | no | `Mesub-Version` names a version the API does not serve. The message lists the ones it does | Send a version the message lists, or no header at all |
| `missing_api_key` | 401 | no | No `Authorization: Bearer` header carried a key | Only seen with raw HTTP: the SDK refuses to build a client without a key. Send the header |
| `invalid_api_key` | 401 | no | Not a key Mesub issued, or one rotated since | The user checks the key in the dashboard and the server's environment. Never show it as "signed out" |
| `forbidden` | 403 | no | The request is understood and refused | Treat as a broken integration, not as the customer's doing |
| `not_found` | 404 | no | Nothing at that address | Check the path and the base URL. See "404" in `sdk-errors.md` |
| `conflict` | 409 | no | The request does not fit the current state | Read the subscription back and decide from its `status` |
| `payload_too_large` | 413 | no | The body is too large | Send only what the route asks for. The SDK reads this status as `unexpected` |
| `rate_limited` | 429 | yes | Too many calls this minute | Wait for `Retry-After`. Then find the loop: per API key and per route, every read (access, plans, subscriptions, attempts, events) is limited to 1,000 a minute, every write (create, transaction, submit, cancel, resume, close, their confirms, retry) to 60 |
| `internal_error` | 500 | yes | A failure on Mesub's side | Wait and send again later. Nothing to fix in the app |
| `unavailable` | 503 | yes | Mesub cannot answer right now | Same |
| `network_unavailable` | 503 | yes | The Solana network does not answer, on any call that reaches it: create, transaction, submit, retry, cancel, resume, close and their confirms. On create and transaction, also an earlier payment or free trial of this customer, on this wallet or on another of the same `external_id`, that Solana has not confirmed yet: `message` says "Do not pay again", or names the trial | Wait for `Retry-After`, about ten seconds, then the same request. `submit` already does it. Never say that nothing was charged, ask to pay again or offer another wallet: it would be a second payment |

## Plans

| API code | Status | Wait | What it means | What to do |
|---|---|---|---|---|
| `plan_not_found` | 404 | no | No plan of the project under that slug | Fix the slug, or the key is another project's. A broken integration, never "not subscribed" |
| `plan_not_on_chain` | 409 | no | The plan was never signed: it is still waiting in To sign | Whoever holds the organization wallet signs it in the dashboard (Sign and publish, or To sign) |
| `plan_removed` | 409 | no | The plan is gone from the chain (was `plan_deleted`) | Nothing to resume: the customer subscribes to a plan that exists |
| `plan_sunset` | 409 | no | The plan takes no new subscribers | Stop offering it: show "Subscribe" only when the plan's `available` is true |
| `plan_ended` | 409 | no | The plan is past its end date. With an API key, the answer of `create`, `subscriptions.transaction(id)`, `submit` and `subscriptions.retry` | Stop offering it, as for `plan_sunset`. Its subscriptions ended with it: `end_reason` `plan_ended` in `reasons.md`. The dashboard answers the same code elsewhere: see below |
| `plan_replaced` | 409 | no | Another plan now stands at its address, not the one a subscription was signed for (was `plan_rebuilt`) | The user checks the plan in the dashboard |
| `plan_mismatch` | 409 | no | The plan on chain is not the one Mesub recorded | The user checks the plan in the dashboard |
| `receiver_account_missing` | 409 | no | Nobody the plan pays has an account for its token | The user opens a token account for the receiving wallet |
| `lifetime_access_held` | 409 | no | `create`, `transaction` or `submit` for a customer, by `external_id`, who bought lifetime access to what the plan grants: they would pay for what they own | Not a failure: show that they own it, not the plan |
| `receiver_account_frozen` | 409 | no | The account the plan pays for its token is frozen, so the first charge would fail | The user, with whoever froze it. Nothing the customer can do |
| `mint_not_on_chain` | 400 | no | The plan's token does not exist on chain | The user fixes the plan's token |

`plan_ended` in the dashboard: the same code refuses closing that plan to new subscribers, changing its names, and retrying one of its payments by hand. Nothing can be charged on it any more, so none of the three is to be tried again.

### A plan's end date (the dashboard only)

Answered when the user creates a plan with an end date in the dashboard. No call made with an API key answers them, so app code has no branch to write for them: when the user reports one, the fix is the date.

| API code | Status | Wait | What it means | What to do |
|---|---|---|---|---|
| `end_date_too_soon` | 400 | no | The end date is less than one billing period, plus five minutes, away | The user picks a later date, or no end date |
| `end_date_too_far` | 400 | no | The end date is more than 100 years away | Almost always a date sent in milliseconds: an end date is counted in Unix seconds |
| `end_date_stale` | 409 | no | The plan was left unsigned until its end date no longer held | The user changes the date, then signs the creation |

### A plan and the project's tier (the dashboard only)

Answered when the user creates or edits a plan in the dashboard, or a Mesub agent prepares one. No call made with an API key answers them. None is retried as it is: the way out is the user's, in the dashboard.

| API code | Status | Wait | What it means | What to do |
|---|---|---|---|---|
| `plan_cap_reached` | 403 | no | The project is at its tier's plan limit (Free 1, Dev 3). The message says when a prepared plan still unsigned holds the slot | The user frees a slot in the dashboard (a prepared plan deleted, a live one sunset), or moves the project up |
| `retries_not_on_tier` | 403 | no | A retry policy was set on Free, which does not retry | No policy on Free, or the project moves up |
| `period_too_short` | 403 | no | The period is shorter than the tier allows: on Free and Dev a plan bills at most once a day; Business takes any period. "Plans on the Free tier bill at most once a day: give this plan a period of a day or more." | A period of a day or more, or the project moves to Business. A plan already live keeps its period |

### Where a draft pays, and deleting its project (the dashboard only)

Answered in the dashboard when the user publishes a plan, signs one from To sign, or deletes a project. No call made with an API key answers them. Both are cleared in the dashboard, never by sending the same request again.

| API code | Status | Wait | What it means | What to do |
|---|---|---|---|---|
| `destinations_unsigned` | 403 | no | The draft pays a wallet other than its own plan wallet, and that wallet has not approved where it pays. A wallet signs the creation as raw instructions, which do not show who it pays, so it approves the list first by signing a message | Whoever holds the plan wallet approves it: the dashboard asks for that signature in Publish and in To sign, then builds the creation |
| `draft_handed_out` | 409 | no | The project has drafts whose creation was sent to their wallet to sign, and that wallet can still put them on chain without Mesub. The message names them | The user deletes each named draft from Plans first. That checks the chain, and takes a plan found there as it stands |

## Subscribing (`create`, and `submit` where noted)

`subscriptions.transaction(id)` builds the same transaction again, so it answers the 409s of this table too, save `seat_cap_reached` and `subscription_changed`, and never `pending_cap_reached`. `submit` reads the plan, its token, its receiving account and the wallet's approval once more before it signs: the rows that say so are answered there too.

| API code | Status | Wait | What it means | What to do |
|---|---|---|---|---|
| `already_subscribed` | 409 | no | This wallet already holds a running subscription to this plan | Not a failure to fix: show the subscription the customer has |
| `insufficient_balance` | 409 | no | The wallet holds less of the plan's token than the first period costs. On a checkout with a free trial: the wallet has no account for that token | The customer adds funds, then create again |
| `insufficient_sol` | 409 | no | The wallet holds too little SOL for what the transaction needs: the rent of the accounts it opens, the network fee, and the reserve an emptied account must keep. Nothing was signed | Show Mesub's `message`, which says how much the wallet holds and needs. The customer adds SOL to that wallet, then tries again |
| `approval_too_low` | 409 | no | The wallet approves its subscriptions in this token for less than one payment of this plan: a cap it set itself. Also on `submit`. Nothing was signed | Show Mesub's `message`. The customer raises that approval cap in their own wallet, then tries again. Mesub never raises it for them: approved again in full, every subscription under it would be uncapped |
| `comeback_approval_revoked` | 409 | no | A return to this plan over the wallet's stopped subscription, and the wallet no longer approves this token for its subscriptions. Also on `submit` | Subscribing again over it cannot work: the customer cancels the stopped subscription, closes it once `closable`, then subscribes again |
| `mint_paused` | 409 | no | The plan's token is paused by its issuer: no payment in it can move. Also on `submit`, and on a new plan in the dashboard | Nothing the customer can do. Stop offering the plan until the issuer lifts the pause, and tell the user |
| `mint_transfer_hook` | 409 | no | The plan's token now runs its issuer's own program on every transfer, which Mesub does not support. Also on `submit`, and on a new plan in the dashboard | Nothing the customer can do. Stop offering the plan until the issuer removes it, and tell the user |
| `receiver_account_needs_memo` | 409 | no | The token account the plan pays requires a memo on every transfer in, which a charge carries none of. Also on `submit` | The user turns the memo requirement off on that account, or picks another. Nothing the customer can do |
| `receiver_account_confidential_only` | 409 | no | The token account the plan pays takes confidential transfers only. Also on `submit` | The user picks another receiving account. Nothing the customer can do |
| `seat_cap_reached` | 409 | no | The project is at its tier's subscriber limit | The user frees a seat or changes tier. Nothing the customer can do |
| `pending_cap_reached` | 429 | yes | Too many subscriptions wait for a signature, in the project or for this customer | `Retry-After` says when one frees up, and may be most of an hour: tell the customer, do not hold the request |
| `wallet_mismatch` | 403 | no | Never answered by the API to an API key: the widget routes of `@mesub/node` answer it when the customer is named by wallet and another wallet tries to subscribe | Ask for the wallet the customer signed in with: see `where-it-failed.md` |
| `payment_pending` | 409 | no | This wallet's subscription to the plan is `unpaid`: a payment failed | No new subscription: the late one is paid or cancelled. Read `late_reason` (`reasons.md`). On `insufficient_balance` the customer adds funds; on Dev and Business the next automatic retry then pays, on Free nothing retries by itself, so someone pays it now (the customer's Pay now, or the user's retry from the dashboard) before `retry_deadline`. On `approval_revoked` adding funds does not help: the customer cancels, closes once `closable`, then subscribes again |
| `subscription_cancelled` | 409 | no | On a subscribe (`create`, `transaction`, `submit`): this wallet's subscription to the plan is cancelled. From API v0.1.10 (`@mesub/node` 0.1.7) the body adds `subscription_id`, `can_resume` and `closable_from`, see below. On `cancel`: cancelled already | `can_resume` true: resume that subscription rather than subscribe again. Else close it (from `closable_from` when set), then subscribe again. `subscription_id` null: it is another customer's on this wallet, show Mesub's `message` |
| `subscription_stopped` | 409 | no | The wallet's subscription is stopped, and this route cannot start it again: after missed payments and a cancellation; let back by the merchant with paid days left, once it is over on Solana; or, on `resume`, resumed after its free trial had ended | Show Mesub's `message`: it says what to do, and from when |
| `subscription_terms_changed` | 409 | no | The plan's terms changed since the wallet's subscription stopped | Create again so the customer reads and signs the terms as they are now |
| `comeback_in_flight` | 409 | yes | A return to this plan may still land, or a checkout signed before the merchant stopped this customer | Ask again in a minute, and read the subscription back first: a new one could be a second payment |
| `comeback_landed` | 409 | no | A return to this plan landed and is being confirmed | Read the subscription: it is there |
| `comeback_period_rolling` | 409 | yes | A return asked within about two minutes of the end of a billing period | Wait for `Retry-After`, then **create again**: a transaction built before the wait is not taken |
| `subscription_changed` | 409 | yes | Another call took the waiting subscription over meanwhile | Ask again: it settles |
| `trial_client_outdated` | 409 | no | The plan has a free trial, and the caller does not say it can show one. Nothing was signed or charged | Update to `@mesub/node` 0.3.0 and `@mesub/react` 0.2.0, or later. A REST caller sends `Mesub-Client-Features: trial` |
| `trial_length_unavailable` | 400 | no | The free trial leaves no room to retry its first charge, ends too late for the plan, or is longer than 730 days | The body adds `shorter_trial_days` and `longer_trial_days`, the nearest lengths that work, or `null` (`shorterTrialDays`, `longerTrialDays` on the `MesubError`). The user picks one |
| `trial_not_available` | 409 | no | `trial_days` was asked for a wallet that comes back to its subscription | Ask again without a trial |
| `stopped_by_merchant` | 409 | no | The merchant stopped this customer. Also on `resume`. It holds for the wallet and for the same `external_id`, even once closed | Say to contact the merchant. Only they let the customer back, from the dashboard, `POST /v1/subscriptions/{id}/reopen` or `reopen: true` on `POST /v1/subscriptions`: never as a retry, only on the user's wish |

### `subscription_cancelled` on a subscribe

From API v0.1.10, the 409 carries three more fields at the top level of the body. `@mesub/node` reads them from 0.1.7, as `subscriptionId`, `canResume` and `closableFrom` on the `MesubError`; on an older version, read them from `error.body`.

| Field | What it holds |
|---|---|
| `subscription_id` | The cancelled subscription in the way, only when it is held by the customer this subscribe is for: the same `external_id` when one is given, else the same `email`, else no customer on either side. `null` for another customer's on the same wallet, or when one side names a customer and the other none |
| `can_resume` | `true` while it can be resumed. Always `false` when `subscription_id` is `null` |
| `closable_from` | When it can be closed (ISO, UTC), while that is still ahead. `null` when it can close now, when it resumes, or with no id |

What to do, in this order:

1. `subscription_id` is `null`: nothing to act on from this customer. Show Mesub's `message`.
2. `can_resume` is `true`: resume it (`resume(id)` then `confirmResume`), never a second subscription.
3. `closable_from` is set: close it from that date, then subscribe again.
4. Otherwise: close it now (`close(id)` then `confirmClose`), then subscribe again.

Resume and close are signed by the wallet that pays. From 0.1.5, `@mesub/react` does this in the widget: Resume it, or Close it and subscribe.

## Signing and sending (`submit`)

| API code | Status | Wait | What it means | What to do |
|---|---|---|---|---|
| `terms_missing` | 403 | no | No terms were handed out for this subscription, or none are left unsigned | Create again and sign what it answers |
| `terms_expired` | 403 | no | The terms ran out, five minutes after `create` | Create again and sign the fresh terms |
| `invalid_terms_signature` | 403 | no | The signature is not the subscription's wallet's, over the terms Mesub handed out | Sign `terms.message` as it came, with the wallet given to `create` |
| `terms_used` | 403 | no | The terms were already spent by another submit | Read the subscription back: an earlier submit may have landed |
| `terms_changed` | 409 | no | Newer terms were handed out, or the plan changed since they were signed. Also when the terms name a second charge and the plan's end date has since come too close for it | Create again: the new terms say what is charged now, a single charge in that last case |
| `not_our_transaction` | 400 | no | The transaction is not the one Mesub built, or the wallet's signature on it is missing or wrong | Send back the last transaction Mesub handed out (`create`, or `subscriptions.transaction(id)` after it), signed and not rebuilt |
| `transaction_not_built` | 409 | no | Submitted before any transaction was built | Call `create` first |
| `transaction_expired` | 409 | no | The transaction was signed too late: it lives about half a minute. Nothing was sent | Ask for a new transaction with `subscriptions.transaction(id)`, have the wallet sign it at once, and the terms again if `terms.message` changed, then submit under the same id. Never create a new subscription for it |
| `transaction_refused` | 409 | no | On `submit`: the network's simulation refused the transaction. On `create` and `transaction`: the wallet already has a subscription to this plan, made without Mesub. Nothing was sent | On `submit`: create again; if it repeats, give the user Mesub's `message` as written. On `create`: do not create again. The customer cancels that subscription in their wallet, closes it, then subscribes |
| `not_awaiting_signature` | 409 | no | The subscription is no longer waiting for a signature: settled, expired or failed. Or the merchant stopped the customer while the call ran | Read it back: its `status` says which |

## Managing (`cancel`, `resume`, `close` and their confirms)

| API code | Status | Wait | What it means | What to do |
|---|---|---|---|---|
| `subscription_not_found` | 404 | no | No subscription of the project under that id | Check the id, and that the key is the project's |
| `subscription_not_active` | 409 | no | Cancel: it is not `trialing`, `active`, `unpaid` or `stopped`. On the merchant's stop: it is over, is still a checkout, or the customer came back with a new one | Read its `status`: there is nothing to cancel or stop. Stop the new one |
| `subscription_not_stopped` | 409 | no | Reopen: the merchant did not stop it, or the customer is back already | Nothing: one stopped after missed payments subscribes again alone |
| `subscription_not_cancelled` | 409 | no | Resume or close: nothing cancelled it | Cancel first, or do nothing |
| `subscription_ended` | 409 | no | Resume: the paid period or the free trial is over | Too late to resume: subscribe again |
| `resume_undated` | 409 | yes | Resume: it was resumed around the end of its free trial, and Mesub does not know yet if it came in time | Nothing to sign: ask again in a moment |
| `close_too_early` | 409 | no | Close: its end has not passed yet | Offer Close only when the subscription's `closable` is true; `closable_from` says from when |
| `subscription_not_on_chain` | 409 | no | It is closed already, or gone from the chain | Nothing left to do |
| `nothing_to_confirm` | 400 | no | A confirm before any transaction was built | Call `cancel`, `resume` or `close` first, and confirm with the signature of that transaction |
| `retry_deadline_passed` | 409 | no | A retry by hand after the deadline, on the Free tier | Raised by a retry by hand: the user's from the dashboard, or the customer's Pay now (`subscriptions.retry`). Past the deadline the subscription turns `stopped` |

## Paying a late payment now (`subscriptions.retry`, Pay now)

`POST /v1/subscriptions/{id}/retry` charges the missed period at once, with nothing for the wallet to sign: the customer's Pay now in the widget, or the app's own call. The user's retry from the dashboard follows the same rules: on Free it is one of the missed period's three, whoever fires it. It answers 202 with the subscription, still `unpaid`: the outcome comes with the charge, as `subscription.renewed` or `subscription.payment_failed`. Mesub refuses it first when it cannot succeed, so a refusal spends no retry: it reads the wallet on chain before queuing it, here and on a retry an agent fires through the Mesub MCP server, but not on the user's own click in the dashboard.

| API code | Status | Wait | What it means | What to do |
|---|---|---|---|---|
| `subscription_not_late` | 409 | no | It is not `unpaid`: nothing to pay | Offer Pay now only on an `unpaid` one (the widget's `payable`) |
| `subscription_paused` | 409 | no | A late seat parked over the project's tier cap: nothing may charge it | The user frees a seat or raises the tier. Nothing the customer can do |
| `insufficient_balance` | 409 | no | The wallet holds less than the period costs. No retry was spent | The customer adds funds, then pays again |
| `retry_too_soon` | 409 | yes | The wait since the last retry by hand is not over: 10 minutes on Free, doubling on Dev and Business | Wait for `Retry-After` (`error.retryAfter`) |
| `retries_spent` | 409 | no | On Free, the missed period's three retries by hand are spent | It stops at `retry_deadline`. The customer subscribes again once it is `stopped` |
| `pull_running` | 409 | yes | A charge of this subscription runs now | Read the subscription back in a moment: it may be paid already |
| `retry_cannot_succeed` | 409 | no | The wallet no longer approves the subscription, its token account is frozen, its authority is closed, or the plan's token no longer exists: the message says which, and `late_reason` names a revoked approval or a closed authority | Adding funds does not help, and subscribing again is refused while it is `unpaid` (`payment_pending`). The customer cancels it, closes it once `closable` (at once on a closed authority), then subscribes again |
| `subscription_changed` | 409 | yes | Two retries met, or a charge moved the subscription on | Read it back before asking again |
| `plan_ended` | 409 | no | The plan is past its end date | Nothing can be charged on it |
| `unavailable` | 503 | yes | The charge could not be queued. Nothing changed | Wait for `Retry-After`, about 20 seconds |

Sent once and never retried by the SDK: a second call is a second retry.

### A plan's token (the dashboard only)

Answered when the user creates a plan in the dashboard (or a Mesub agent prepares one). A plan can be in any SPL Token or Token-2022 mint, save these. No call made with an API key answers them. Two more refuse a new plan here and a subscription too, so they are under Subscribing: `mint_paused` and `mint_transfer_hook`. `insufficient_sol` with an API key is the subscriber's wallet, under Subscribing too.

| API code | Status | Wait | What it means | What to do |
|---|---|---|---|---|
| `mint_not_a_token` | 400 | no | The address is no token program's mint | The user checks the token's address |
| `mint_frozen_by_default` | 400 | no | Every new account of the token is born frozen: the receiver's could take no payment | Another token |
| `mint_non_transferable` | 400 | no | The token can never be transferred | Another token |
| `mint_confidential_only` | 400 | no | The token moves in confidential balances only | Another token |
| `mint_extension_unknown` | 400 | no | The token carries a Token-2022 extension Mesub does not know a payment goes through | Another token |
| `mint_display_scaled` | 400 | no | The token's amounts show scaled in wallets (interest-bearing or scaled UI amount), so the price would read one way here and another there | Another token |
| `insufficient_sol` | 409 | no | The user's wallet holds too little SOL to publish the plan: its rent, the receiving accounts it opens, the fee and the reserve | The user adds SOL to that wallet, then signs again |

A token with a transfer fee is accepted: the subscriber pays the plan's amount and the receiver gets it less the issuer's fee (an attempt's `amount_received` when Mesub serves it). If the issuer later pauses the token or adds a transfer hook, charges are held with `blocked_reason` `mint_paused` or `mint_transfer_hook`: `reasons.md`.

## Events (`GET /v1/events/{id}`)

| API code | Status | Wait | What it means | What to do |
|---|---|---|---|---|
| `event_not_found` | 404 | no | No event of the project under that id in the last 30 days, or one from before `available_since` | Nothing to catch up on that id: read the subscription for its state now |

## Offers and checkout links (`/v1/offers`)

A few of the codes selling once adds; the whole list is with the `mesub-sell-access` skill and the API reference.

| API code | Status | Wait | What it means | What to do |
|---|---|---|---|---|
| `customer_required` | 400 | no | A checkout link with neither `external_id` nor `email` | Name the customer: `external_id` from the session, or `email` for one known by email only |
| `offer_already_paid` | 409 | no | The customer paid this lifetime offer already | Not a failure: show that they own it |
| `lifetime_already_held` | 409 | no | The customer holds lifetime access to what the offer grants, through any offer of the access | Nothing to buy: show that they own it, not the offer |
| `purchase_cap_reached` | 409 | no | The project took the paid purchases its tier allows (Free 30, Dev 150, in total) | Not the buyer's: the merchant moves the project up |
| `offer_stopped`, `offer_archived` | 409 | no | The offer sells nothing more | Take the buy button down |
| `offer_access_fixed` | 409 | no | `access` on `PATCH /v1/offers/{id}`, and someone paid the offer or a payment of it is on its way | Its access stays: the user merges the accesses in the dashboard instead |
| `offer_cap_reached` | 403 | no | The project holds all the active offers its tier carries (Free 1, Dev 3), on a new offer or `activate` | The user archives one or moves the project up |
| `offer_plans_stopped` | 409 | no | `POST /v1/offers/{id}/activate` on an offer that stops with its plans, and its access has no live plan | Turn `stops_with_plans` off with `PATCH`, or the user adds a live plan |
| `receiver_approval_required` | 409 | no | An offer's payout address is not the team wallet nor a payee it approves on a live plan, on creation or `activate`. The payout never changes | The user approves it in the dashboard, or creates a new offer |
| `receiver_account_missing`, `receiver_account_frozen`, `receiver_account_confidential_only` | 409 | no | On a new offer, a change of token or `activate`: the payout wallet's account for the token is missing, frozen or confidential only, so the offer could take no payment | The user opens the account from the offer in the dashboard, or picks another token. Nothing in the app to change |

A code that is not in this file: fall back on its status and on `retryable`, and read the errors page named in `docs.md`.
