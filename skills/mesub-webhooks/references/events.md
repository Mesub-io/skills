# The events Mesub sends

What a handler receives once `verify` handed the event back. Field names are as the API serves them, in snake case.

## The event object

Every delivery is a `POST` of this body, the same one `GET /v1/events` serves (`delivery.md`, "Catching up"):

```json
{
    "id": "evt_cmg1x0evt0001",
    "object": "event",
    "type": "subscription.renewed",
    "created_at": "2026-01-31T00:01:00.000Z",
    "network": "...",
    "api_version": "2026-10-02",
    "sequence": 3,
    "data": { "id": "cmg1x0abc0001", "status": "active", "access": true, "stop_reason": null },
    "detail": { "amount": "9990000", "amount_received": "9990000", "mint": "...", "period_start": "...", "period_end": "...", "signature": "..." }
}
```

| Field | What it holds |
|---|---|
| `id` | **The event's id**: the same on every retry, on every endpoint, and in `GET /v1/events/{id}` |
| `webhook-id` header | **The delivery's id**: one per event and per endpoint, the same on every retry of that delivery. Not in the body |
| `object` | Always `event` |
| `type` | The event's name |
| `created_at` | When Mesub wrote the event, not when it was sent. On the two access events, `detail.changed_at` says when access changed |
| `network` | The Solana cluster the subscription is on: `mainnet-beta`, where Mesub runs |
| `api_version` | The version of the contract `data` and `detail` are written in, as `Mesub-Version` names it. Kept with the body: a retry days later carries the version it was written in |
| `sequence` | Its place among **this subscription's** events: 1, 2, 3..., two events of one change included. Absent on a body written before Mesub numbered events, or one it could not number. See "Order and access" |
| `data` | The subscription as it stood right after the change that raised the event, as `mesub.subscriptions.retrieve` would have answered then |
| `detail` | The event's own fields, **at the top of the body**, not inside `data`. An empty object on most events |
| `test` | `true` on a test delivery (**Send test** in the dashboard, or `send_test_webhook`), absent otherwise |

`data` is the subscription at the event, however late the delivery: on a retry hours later it is hours old, so read `mesub.subscriptions.retrieve` or ask `hasAccess` for the state now. Events raised by the same change share it: a last retry that fails raises `subscription.payment_failed` and `subscription.stopped`, both with `status: stopped`, the failure's cause in `payment_failed`'s `detail`.

### What `verify` hands back

The body above is the contract since `api_version` `2026-10-02`, and `WebhookEvent` of `@mesub/node` (0.1.0 to 0.1.7) types it, every subscription event type above included; `purchase.paid` is typed from 0.2.0 (`PurchasePaidEvent`). `amount_received` is typed on `first_payment` from 0.1.2 (the first on npm with it), and on `subscription.renewed` from 0.1.6. On an older version, read it only when present.

- **`event.id`** is the event's `id`, typed `string | null`: null on a body written before `available_since`. `event.delivery_id` holds the `webhook-id` header. Deduplicate on `event.id ?? event.delivery_id`: only the event's id matches `GET /v1/events` and the other endpoints.
- **`event.detail`** is the event's own fields, checked for the known types. On a body written before `available_since`, the SDK moves the `detail` it finds under `data` to the top, so the handler reads one place.
- `event.sequence` and `event.test` are typed too: no cast is needed.

### Bodies written before `available_since`

`GET /v1/events` says from when Mesub keeps bodies in this shape (`available_since`). A body written before it, and the few written during the deploy that brought the shape, keep the older one when retried or resent: `{ type, created_at, data }`, `detail` inside `data`, no `id`, no `network`, no `api_version`, and `data` as it was at the delivery's first attempt. Such a body is sent unchanged: deduplicate it on the `webhook-id` header.

## The types

| `type` | Sent when | `detail` |
|---|---|---|
| `subscription.created` | It landed on Solana: with its first payment, or at the start of a free trial (`data.status` `trialing`) | `first_payment`, null in a free trial, `trial_ends_at` on a trial, and `previous_id` on a wallet coming back after a stop |
| `subscription.renewal_upcoming` | A renewal is near, and whether it can pay | see below |
| `subscription.renewed` | A period was paid | `amount`, `amount_received`, `mint`, `period_start`, `period_end`, `signature` |
| `subscription.payment_failed` | A charge missed | `reason`, `amount`, `mint`, `period_start`, `period_end`, `next_retry_at`, `retry_deadline`, `retries_left`, `retry_mode` |
| `subscription.stopped` | Mesub stopped charging, after missed payments or because the merchant stopped it. `data.stop_reason` says why | `reason` |
| `subscription.cancelled` | The customer cancelled. Access runs to the period's end | empty |
| `subscription.resumed` | A cancellation was undone | empty |
| `subscription.ended` | It is over. `data.end_reason` says why: `cancelled` when a cancellation reached its end, `closed` when the account is closed, `plan_ended` at the end date of its plan, `plan_removed` or `plan_replaced` when the merchant removed or replaced the plan, `closed_elsewhere` when the account was closed outside Mesub | empty; on a cancellation's end, `changed_at` and `end_reason` `cancelled` |
| `subscription.expired` | A checkout was started and never signed | empty |
| `subscription.access_granted` | Access started: the subscription grants access now and did not just before. See "Order and access" | `changed_at`, `blocked_reason`, `access_until` |
| `subscription.access_revoked` | Access ended: it grants none now and did just before | `changed_at`, `blocked_reason`, `access_until`, `still_has_access`, `source` |
| `subscription.paused` | A seat was parked: the project holds more subscribers than its tier allows | empty |
| `subscription.unpaused` | A parked seat is back: the tier has room again | empty |
| `subscription.trial_ending` | A free trial ends in three days, and whether its first charge can pay | as `renewal_upcoming` |
| `subscription.trial_converted` | The first payment after a free trial landed, right after its `renewed` | empty |
| `subscription.trial_not_converted` | A free trial will never lead to a payment | `reason` |
| `purchase.paid` | A one-time purchase is paid: its transaction is final with the exact amount. Once per purchase. `data` is the purchase, not a subscription, and there is no `sequence`. See "A purchase" | empty |
| `test` | A test that names no event, as the Mesub MCP server's `send_test_webhook` sends without `event`. The dashboard's **Send test** always sends one of the endpoint's events | empty |

Things that are easy to get wrong:

- **A cancellation reaching its end is told late.** `subscription.cancelled` arrives when the customer cancels, while access still runs until `data.access_until`. At the expiry, `subscription.access_revoked` is sent first; `subscription.ended` with `end_reason: cancelled` follows once Mesub reads the chain, usually within half an hour, `detail.changed_at` the expiry. Closing the account later sends `ended` again, with `closed`. An app that does not keep access from the access events asks `hasAccess` on each request instead.
- **`subscription.paused` is not the subscriber's choice.** The project went over its tier's cap (a smaller tier, or a late confirmation filled it) and Mesub stopped charging the newest seats. Nothing changed on chain, the status stays, `data.paused` is true and `data.next_charge_at` null; access runs to the end of the paid period, then `subscription.access_revoked` follows. Tell the merchant (a bigger tier brings the seats back, with `subscription.unpaused`), never mail the customer as if they paused.
- **Mesub may add a type.** The SDK hands back a type it does not know, with its subscription checked. Keep a `default` branch that acknowledges it.
- **An endpoint receives only the events selected for it** in the dashboard. A missing event is first a selection to check, not a bug in the handler. Events missed while the endpoint was down or disabled are in `GET /v1/events` for 30 days.

## A purchase

`purchase.paid` is the one event of a one-time sale: no event is sent when a purchase is opened or expires, and none cancels one. Its `data` is the purchase: `id`, `offer_id`, `slug` (the access it grants), `external_id`, `email`, `wallet` (the one that paid, never the one access goes to), `amount`, `amount_to_merchant`, `access_kind`, `access_until` (a pass's stacked end, null for a lifetime), `tx_id`, `paid_at`. `detail` is empty and there is no `sequence`: deduplicate on the event's `id`, as for any event.

- **Narrow on `event.type` before reading `data`.** `@mesub/node` 0.2.0 hands it back typed; 0.1.7 reads every `data` as a subscription and throws `unexpected` on it. On 0.1.7, upgrade, or leave `purchase.paid` unselected for the endpoint: a handler that answers 500 on it gets the endpoint disabled after three days, subscription events included.
- **It is for side effects**: provisioning, a thank-you. Whether the buyer has access is `hasAccess` on the access slug, which knows when a pass runs out (no event says it).
- **An endpoint receives it only when it is selected** in the dashboard.

## Order and access

Deliveries arrive in any order: a retry of an old event can land after a newer one.

- **Apply one subscription's events in the order of `sequence`**, and skip one lower than or equal to the last you applied for that subscription. Keep that number per subscription (`data.id`), next to what it set, with one conditional write (`UPDATE ... WHERE last_sequence < $1`), never a read then a write.
- **An event without `sequence` cannot be placed.** Do not apply its `data`: read the state now with `mesub.subscriptions.retrieve`, or ask `hasAccess`.
- **Keep access per subscription (`data.id`), never one flag per customer.** A customer the merchant lets back before their days are over gets `access_revoked` for the old subscription and `access_granted` for the new one together, in any order. They have access while one of their subscriptions does.
- `sequence` counts per subscription only. Two subscriptions' numbers say nothing about each other, and `created_at` is no substitute.

### `subscription.access_granted` and `subscription.access_revoked`

Sent exactly when the access a subscription grants changes (`data.access`), whatever made it change, a date passing included. One event per change, never two, and every change sends one.

- **Drive the customer's access from these two alone**, applied by `sequence`: the access of the highest one applied stands. The other events say why (a payment, a cancellation, a stop), never whether.
- `detail.changed_at`: when access changed. For a date that passed (the end of a paid period, of a cancellation, of the plan) it is that date to the millisecond, though the event is written seconds or hours later.
- `detail.blocked_reason`: why the charges were held when access changed, in the words of `data.blocked_reason`; null when they were not. Keep a default branch: Mesub may add a value.
- `detail.access_until`: on `access_granted`, the date access ends if a held subscription collects nothing by then, null otherwise (a charge renews it). On `access_revoked`, the date access ended (a paid period, a cancellation, the plan, or a held subscription's access), never after `changed_at`; null when it ended with no date of its own, a stop for example.
- `detail.still_has_access`, on `access_revoked`: true when the customer still holds the same access through a paid purchase (a lifetime, or a pass not ended at `changed_at`), matched on `data.external_id`, else `data.email`, never the wallet; `detail.source` is then `purchase`, null otherwise (keep a default branch). **Keep that customer's access**: this subscription no longer grants it, the purchase does. A pass running out sends no event, so from then on ask `hasAccess` for that customer rather than keeping a flag.
- These are absent on an event written before Mesub added them: read them as optional, never require them; without `still_has_access`, ask `hasAccess` before cutting a customer who may have bought.
- `data` is the subscription at that moment: `data.access`, `data.access_until`, and on a collection blocked on Mesub's or the merchant's side, `data.blocked_since` and `data.blocked_reason`.
- Granted: the first access, a payment that gives access back after it ended, a comeback, a resume after a cancellation ended. Revoked: stopped, ended, a failed payment on Free, a cancellation or a plan reaching its end, a blocked collection reaching `access_until`.
- **A renewal paid on time, or a resume while the period runs, sends neither**: access did not change.
- **Sent on every project**, to an endpoint that selected them in the dashboard. An endpoint created before they existed may not have them selected: check. An app may also leave them unselected and ask `hasAccess` on each request: both are right, never a mix of the two for one decision.
- Once they drive access, a row kept from them is the app's own answer: still ask `hasAccess` for an event without `sequence`, and after a catch-up with `GET /v1/events` apply what it returns by `sequence` too.

## The details

`subscription.created`: `first_payment`, `{ amount, amount_received, mint, signature }`, what the subscriber's own transaction paid; null when nothing was paid at the start (a free trial, a customer let back with days left, or a period paid only in part, which the next charge collects); absent on events written before Mesub added it. Sent with or without the access events.

`amount_received`, on `first_payment` and on `subscription.renewed`: what the merchant's wallet got of `amount`. Less than `amount` on a Token-2022 token with a transfer fee, the same on any other. **Book revenue from `amount_received`, not `amount`**: `amount` overstates it on a fee-bearing token. Null when Mesub could not tell, which leaves the received amount unknown on a fee-bearing token: on a token with no transfer fee it equals `amount`. Absent on events written before Mesub added it.

Amounts are strings, in the token's smallest unit: never read them as floats. Dates are ISO 8601.

`subscription.renewed`:

| Field | What it holds |
|---|---|
| `amount`, `mint` | What was paid, and the token |
| `amount_received` | What the merchant's wallet got of it: the revenue to book. Null when Mesub could not tell, absent on older events |
| `period_start`, `period_end` | The period it paid for |
| `signature` | The transaction that paid it |

`subscription.payment_failed`:

| Field | What it holds |
|---|---|
| `reason` | Why, for example `insufficient_balance` (`insufficient-balance` from an older Mesub) |
| `amount`, `mint` | What was due |
| `period_start`, `period_end` | The period it was for, null when unknown |
| `next_retry_at` | When Mesub retries. Null when it will not (the plan ends before the retry, among others), or when retries are by hand |
| `retry_deadline` | When retries by hand close, on the Free tier only. The plan's end when that comes first |
| `retries_left` | Charges still to come before the subscription stops, the next one included. 0 with `next_retry_at` null when the plan ends before any |
| `retry_mode` | `scheduled` (Mesub retries), `manual` (a retry by hand: the user's from the dashboard, or the customer's Pay now) or null once none is left |

`subscription.stopped`: `reason`, the last charge's reason when its retries ran out (for example `insufficient_balance`), or `retry_deadline_passed` on Free. An older Mesub hyphenated the first and said `grace-ended` for the second. To decide what the customer can do, branch on `data.stop_reason` instead:

| `data.stop_reason` | What follows |
|---|---|
| `out_of_retries` | The retries ran out. The customer can come back by subscribing again |
| `retry_deadline_passed` | On Free, the last day to pay the missed period passed. The same |
| `authority_closed` | The wallet closed the account that lets Mesub charge it, for good. It cannot come back: the customer can close it at once (`data.closable` is true) to get the deposit back |
| `merchant` | The merchant stopped it: only they can let the customer back. `data.access` can stay true to the end of the trial or paid period |
| `trial_over` | Resumed in the wallet after the free trial had ended. The customer can subscribe again |
| `null`, or another | Stopped before Mesub recorded why, or a reason newer than this file: keep a default branch |

A missed charge does not end access at once: read `data.access` and `data.access_until`, or ask `hasAccess`.

## subscription.renewal_upcoming

Sent once per period, when a subscription enters the last quarter of it and three days before the charge at most, whether the charge can pay or not. Mesub reads the customer's wallet at that moment:

```json
{
    "can_pay": false,
    "renewal_issue": "balance",
    "amount": "9990000",
    "mint": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    "due_at": "2026-03-02T00:00:00.000Z"
}
```

| Field | What it holds |
|---|---|
| `can_pay` | Whether the charge would go through as the wallet stood when it was read |
| `renewal_issue` | `balance`, `authority`, or null when it can pay |
| `amount`, `mint` | What will be charged, and the token |
| `due_at` | When the charge is due |

- `balance`: the wallet holds less than the amount, or has no account for the token. The customer adds funds.
- `authority`: Mesub can no longer move the tokens (the approval was replaced or is too small, or the account is frozen). Subscribing again gives a new approval.
- **It is a reading, not a promise.** A wallet topped up or emptied afterwards changes the outcome. The charge itself answers with `subscription.renewed` or `subscription.payment_failed`: never record a payment, or a failure, from this event.
- Mesub already mails the customer when the charge cannot pay and the subscription carries an email. Do not send a second mail saying the same thing without asking the user.
- It must be selected for the endpoint in the dashboard. An endpoint created before the event existed does not get it by itself.
- **It is never sent for a charge that cannot happen.** A subscription in the last period of a plan with an end date has no renewal: no event, and no mail from Mesub. A reminder built on this event never reaches those customers.

`@mesub/node` (0.1.0 to 0.1.7) types the event and checks its detail (`RenewalUpcomingDetail`): a `case` in the typed `switch` reads `event.detail.can_pay` directly.

## A free trial

Needs `@mesub/node` 0.3.0 for the types; an older one hands the three events back untyped. Select them on the endpoint.

| What happens | Events, in order |
|---|---|
| The trial starts | `created`, `access_granted` |
| Three days before its end (at the start on a trial of 3 days or less) | `trial_ending` |
| It pays, at its end or on a retry | `renewed`, `trial_converted` |
| Cancelled in the trial | `cancelled`, then `access_revoked` and `trial_not_converted` at the trial's end |
| The merchant stops it | `stopped`, `trial_not_converted`, and `access_revoked` when the access ends |

- **`subscription.stopped` with `merchant` can come twice for one stop.** The second is about another `data.id`: a checkout the customer signed just before the stop, whose payment was found after. Its `created` comes with it, and `first_payment` says what was paid. Mesub charges it no more, and access runs to `data.access_until` unless the merchant stops that one too.
- **`subscription.created` does not mean paid.** Count payments on `subscription.renewed`, and on `detail.first_payment` of `created` when it is not null.
- `trial_ending` replaces `renewal_upcoming` for the first charge. It is not sent when the plan ends before that charge.
- A trial gets `trial_converted` or `trial_not_converted`, once, never both. Neither moves access: the two access events do.
- `trial_not_converted` carries `detail.reason`: `cancelled`, `out_of_retries`, `retry_deadline_passed`, `authority_closed`, `merchant`, `plan_ended`, `plan_removed`, `plan_replaced` or `closed_elsewhere`. Keep a default branch.
- A customer stopped then let back in has two subscriptions. To count trials, leave out the lost trial of the one `detail.previous_id` names.

## At a plan's end

A plan can have an end date (`ends_at` on the plan). Nobody has access after it, and the last period is charged in full even when the plan ends inside it. Three events read differently around it:

| Event | What changes |
|---|---|
| `subscription.renewal_upcoming` | Not sent in the last period: the plan ends before the next charge |
| `subscription.payment_failed` | Can carry `next_retry_at: null` and `retries_left: 0` in `detail` |
| `subscription.ended` | Sent at the plan's end, with `data.end_reason` at `plan_ended` |
| `subscription.access_revoked` | At the plan's end, `detail.changed_at` the end itself |

- A charge that misses when the plan ends before the next retry has no retry to announce: `next_retry_at` is null, `retries_left` is 0 and `retry_mode` is null. The subscription stays `unpaid` until the plan's end, then ends. Do not word that event as "we will try again on", and do not read `retries_left: 0` as `stopped`: `subscription.stopped` is its own event.
- `subscription.ended` arrives within a few minutes of the plan's end, for a subscription that was still `active` or `unpaid`.
- **Access stopped at the end itself, before the event.** A delivery in between can carry `data.status: "active"` with `data.access: false`. Read `data.access`, never `data.status`, and ask `hasAccess` before granting anything.
- On `data` of any event in the last period, `next_charge_at` is null and `access_until` is never later than the plan's end.

## Test deliveries

A delivery sent with **Send test** in the dashboard is signed like a real one, in the same body. It carries `"test": true` at the top of its body and a made-up subscription whose id is `sub_test`. It has the type of the event chosen, one the endpoint takes, so the type alone does not tell a test from a real event.

- Ignore it before any side effect: `assets/handle-event.ts` checks both the flag and the id.
- The SDK types it as `test?: true` on `WebhookEvent`.
- Never look up `sub_test` in the app's database or mail its made-up address.
- Its event `id` is made up as well: it is not in `GET /v1/events`.
