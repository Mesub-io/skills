# Free trials, and stopping a customer

The last part, "A customer the merchant stops", is for any plan, with a trial or not.

A plan can give new subscribers days of access before the first payment. The wallet signs the subscription at the start and pays nothing of the price; Mesub takes the first payment when the trial ends. The example below: 10 USDC every 30 days, a 7-day trial. Day 0 is when the subscription lands on Solana.

## Before the plan gets a trial

- **Install and deploy `@mesub/node` 0.3.0 and `@mesub/react` 0.2.0, or later, first.** With an older one nobody new can subscribe to that plan: Mesub refuses the checkout with `trial_client_outdated`, and never charges in place of the trial. Read the installed versions; if they are older, say so to the user before anything else.
- An app that calls the REST API without `@mesub/node` sends `Mesub-Client-Features: trial` on `create` and `transaction`, once its page shows the trial and its first charge date.
- `subscription.created` no longer means "paid": check every handler that books revenue on it.
- The user sets the trial on the plan, in the dashboard: the plan's **Settings** tab, **Free trial**. No code sets it. 730 days at most.
- **Check that every checkout sends `external_id`** (what `customer` returns, or the field of `create`). Without it, a customer the merchant stopped comes back with another wallet, and "One trial per person" below cannot work.
- Tell the user what a customer's wallet needs: some SOL, and an account for the plan's token ("In the app", below).
- **The plan's trial is once per wallet, not per person.** The same customer with a second wallet gets a second trial, with the same `external_id` too. Never promise one trial per customer.

## The dates

| Day | What happens | Access runs to |
|---|---|---|
| 0 | The subscription lands, `trialing` | Day 7 |
| 7 | First charge: 10 USDC | Day 37 |
| 37 | 10 USDC | Day 67 |
| 67 | 10 USDC | Day 97 |

| Field | During the trial | After the first payment |
|---|---|---|
| `status`, `payment_status` | `trialing`, `none` | `active`, `paid` |
| `access` | true | true |
| `trial_days`, `trial_ends_at` | 7, day 7 | The same: they stay |
| `next_charge_at`, `access_until` | Day 7 | Day 37 |
| `current_period_start`, `current_period_end` | `null` | Day 7, day 37 |
| `confirmed_at` | Day 0: it landed, it did not pay | The same |

- `trial_ends_at` never proves a payment: `current_period_start` does.
- Show the customer `access_until`. On a plan that ends before the trial does, access stops at the plan's end and no first charge comes.
- A first charge that fails is a late payment like any other: `unpaid`, `late`, retried. The next charge stays on day 37.

## In the app

- **With the widget there is nothing to build.** It says "Free for 7 days", "For new subscribers", and its button reads "Start free trial". `onSubscribed` then gets a `trialing` subscription: grant on `access`, never on `status === 'active'`.
- On a page of the app's own, `plan.trial_days` is the plan's trial and `trial_days` on what `create` answers is this checkout's. They can differ: a wallet that already had this plan gets no trial. Word the button from the second.
- The wallet pays the deposit and the network fee itself: Mesub never pays them for a trial (`sponsor_declined.reason` is `trial`).
- **A wallet that never received the plan's token cannot start a trial**: the Solana program needs its token account. The refusal is `insufficient_balance`. The customer receives any amount of the token, then tries again.
- **`trial_days` in the body of `POST /v1/subscriptions` sets one customer's trial**: a length, or `0` for none. Left out, the plan's own applies. Decide it on the server, never from the browser.
- **Never send the same `trial_days` for everybody.** Mesub gives the length asked for each time it is asked: a customer who closes their subscription and subscribes again gets another trial. Send it for chosen customers who have not subscribed yet, and leave it out for the others. Over a stopped subscription it is refused with `trial_not_available`.
- `subscriptions.create` of `@mesub/node` 0.3.0 does not send `trial_days` or `reopen`, and drops them silently. Search the installed types first. When they are not there, call the route from the server with the API key and `Mesub-Client-Features: trial`.

## One trial per person

Mesub does not do it: the app's server can, on its own checkout call. The widget routes of `@mesub/node` 0.3.0 send no `trial_days`, so with the widget the trial stays once per wallet. Say so to the user.

```ts
let subscribedBefore = false;
for await (const past of mesub.subscriptions.listAll({ external_id: user.id, plan: 'pro' })) {
    if (past.confirmed_at !== null) subscribedBefore = true; // null: a checkout never finished
}
const trial_days = subscribedBefore ? 0 : undefined; // 0: no trial, they pay now
```

- Trials, paid, stopped and closed subscriptions all count. Without `plan`, those of every plan do.
- Not found: a subscription made without `external_id`. Not prevented: two checkouts opened at the same time on two wallets.

## Cancel and resume

**Offer Resume until `resume_until`**, not while `access` is true:

| Cancelled | Access until | `resume_until` | Close from |
|---|---|---|---|
| Day 3, in the trial | Day 7 | Day 7 | Day 30 |
| Day 15, paid once | Day 37 | Day 30 | Day 37 |
| Day 33, paid once | Day 37 | Day 37 | Day 60 |

- `null`: it can no longer be resumed. Absent: an older Mesub, and it resumes until `access_until`.
- Resumed in time, the trial goes on with the same end. After the trial's end the customer subscribes again: no new trial, and the first payment is taken at once. From day 30 the cancelled one is closed first.
- Word a cancellation in the trial as **"Mesub will charge you nothing."** Never promise more: on Solana, the wallet that owns the plan can still take one payment until the billing period ends, day 30 here. The same is true of a cancellation on day 33, until day 60.

## A customer the merchant stops

**Stop or let back only on the user's explicit wish for that customer, and never as a retry of a refusal.** They can do both in the dashboard, on the subscription: **Stop the subscription**, then **Let them come back**. From the server, with the API key, when the installed types have no method for it:

| Call | Body | What it does |
|---|---|---|
| `POST /v1/subscriptions/{id}/stop` | `{ "access": "period_end" }` | Mesub charges nothing more. Access runs to the end of the paid period or of the trial |
| the same | `{ "access": "now" }` | The same, and access ends at once, days already paid included |
| `POST /v1/subscriptions/{id}/reopen` | none | The customer may subscribe to this plan again. Nothing starts by itself |

- Ask the user which `access` they want: `now` takes paid days away. Mesub refunds nothing. The answer's `cut` (`kind`, `from`, `until`) names the days taken, `null` for none.
- It reads `stopped`, `stop_reason` `merchant`, kept once cancelled or ended. A resume or a checkout answers `stopped_by_merchant`, for that wallet and for the same `external_id`. Do not offer Subscribe or Resume: say to contact the merchant, and offer Cancel, since the plan's owner could still charge on Solana until the customer cancels.
- `@mesub/react` 0.2.0 words a stop right. Letting someone back needs 0.2.1: an older one says "Sign and pay" to a customer who pays nothing. On a page of the app's own, a `no_charge_until` on the checkout means "no payment now", and is the date of the next charge.
- `reopen: true` on `POST /v1/subscriptions` lets back and creates the checkout in one call, or hands back the one they had open and never sent. It never comes from the browser.

- **A payment signed before can still be on its way when they come back.** `create` then answers 409 `comeback_in_flight`, or 503 `network_unavailable` with "Do not pay again". Handle both: wait, then create again. Never ask to pay again, and never offer another wallet meanwhile: only the wallet that signed is held back, and another one would pay twice.

What they pay when they come back, at 10 USDC every 30 days. With another wallet they start over, as a new subscriber:

| Plan | Stopped | Back on | Pays now | Next charge |
|---|---|---|---|---|
| No trial, paid day 0 | Day 8 | Day 20, same wallet | Nothing | Day 30 |
| | Day 8 | Day 20, another wallet | 10 USDC | Day 50 |
| 7-day trial | Day 3 | Day 5, same wallet | Nothing | Day 7 |
| | Day 3 | Day 5, another wallet | Nothing: a trial of its own. `trial_days: 0` on that checkout makes them pay | Day 12 |
| | Day 8, paid day 7 | Day 20, same wallet | Nothing | Day 37 |
| | Day 8, paid day 7 | Day 40, same wallet | 10 USDC | Day 70 |

## Refusals

| Code | What to do |
|---|---|
| `trial_client_outdated` | Update both packages, or announce `trial` |
| `trial_length_unavailable` (400) | The length leaves no room for a retry, ends too late for the plan, or is over 730 days. `shorterTrialDays` and `longerTrialDays` on the `MesubError` are the nearest that work, or `null` |
| `trial_not_available` | A wallet that comes back: ask again without `trial_days` |
| `plan_sunset`, on a plan with a trial | Its trial cannot start for now. The merchant removes the trial to take new subscribers, who then pay at once |
| `insufficient_balance`, on a trial | The wallet has no account for the token: it receives any amount, then tries again |
| `pull_running` (retryable), on a stop | It is being charged or stopped: again after `Retry-After` |
| `subscription_not_active`, on a stop | It is over, is still a checkout, or the customer came back with a new one: stop that one |
| `subscription_not_stopped`, on a reopen | The merchant did not stop it, or the customer is back |
| `comeback_in_flight`, or 503 `network_unavailable` with "Do not pay again" (retryable) | A payment signed before may still land: wait, ask again, never pay again |
| `subscription_stopped` | Let back, but paid days are left and the old subscription is over on Solana. Mesub's `message` says from when to subscribe |
| `transaction_refused`, on `create` | The wallet has this plan already, made without Mesub: it cancels and closes that one first |
| `resume_undated` (retryable) | Mesub does not know yet whether a resume beat the trial's end: ask again in a moment, nothing to sign |

On `submit`, `reason_code` `trial_unverified` leaves the subscription `pending` though the trial is on Solana: submit the same body again in a moment, never a second checkout. `return_unverified` is the same for a customer who comes back. On `confirmResume`, `trial_over` means it landed too late: the subscription is `stopped`, and the customer subscribes again.
