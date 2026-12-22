# Free trials

A plan can give new subscribers days of access before the first payment. The wallet signs the subscription at the start and pays nothing of the price; Mesub takes the first payment when the trial ends. The example below: 10 USDC every 30 days, a 7-day trial. Day 0 is when the subscription lands on Solana.

## Before the plan gets a trial

- **Install and deploy `@mesub/node` 0.3.0 and `@mesub/react` 0.2.0, or later, first.** With an older one nobody new can subscribe to that plan: Mesub refuses the checkout with `trial_client_outdated`, and never charges in place of the trial. Read the installed versions; if they are older, say so to the user before anything else.
- An app that calls the REST API without `@mesub/node` sends `Mesub-Client-Features: trial` on `create` and `transaction`, once its page shows the trial and its first charge date.
- `subscription.created` no longer means "paid": check every handler that books revenue on it.
- The user sets the trial on the plan, in the dashboard. No code sets it.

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
- `trial_days` (another length for one checkout, 0 for none) and `reopen` are fields of `POST /v1/subscriptions`. `subscriptions.create` of `@mesub/node` 0.3.0 does not send them and drops them silently: search the installed types first, else call the route from the server with the API key and `Mesub-Client-Features: trial`.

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

## Stopped by the merchant

The merchant can stop a subscription, in its trial or later, with access ending now or at the end of the trial or paid period. It reads `stopped` with `stop_reason` `merchant`, kept once cancelled or ended. The customer cannot come back alone: a resume or a checkout answers `stopped_by_merchant`, for that wallet and for the same `external_id`. Do not offer Subscribe or Resume: say to contact the merchant, and offer Cancel, since the plan's owner could still charge on Solana until the customer cancels.

`reopen: true` on `POST /v1/subscriptions`, from the merchant's server, lets them back in. **Only on the user's explicit wish for that customer, never as a retry of the refusal.** While what they held is not over, they pay nothing now and keep their dates.

## Refusals

| Code | What to do |
|---|---|
| `trial_client_outdated` | Update both packages, or announce `trial` |
| `trial_length_unavailable` (400) | The length leaves no room for a retry, or ends too late for the plan. `shorterTrialDays` and `longerTrialDays` on the `MesubError` are the nearest that work, or `null` |
| `trial_not_available` | A wallet that comes back: ask again without `trial_days` |
| `resume_undated` (retryable) | Mesub does not know yet whether a resume beat the trial's end: ask again in a moment, nothing to sign |

On `submit`, `reason_code` `trial_unverified` leaves the subscription `pending` though the trial is on Solana: submit the same body again in a moment, never a second checkout. On `confirmResume`, `trial_over` means it landed too late: the subscription is `stopped`, and the customer subscribes again.
