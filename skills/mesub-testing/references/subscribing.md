# Subscriptions and payments in the fake

How the fake answers `mesub.subscriptions` and what a test can set: for an app that subscribes or manages from its own server, or that shows a customer's subscriptions and payments. Every code below was run against the fake of `@mesub/node` 0.1.0, whose subscription calls are the same in 0.1.7.

## Put a subscription there

```ts
const wallet = '7EcDhSYGxXyscszYEp35KHN8vvw3svAuLKTzXwCFLtV'; // a base58 address: the fake refuses any other on a call

const subscription = fake.addSubscription({ wallet, plan: 'pro', external_id: 'user_42' });
fake.setAttempts(subscription.id, [{}, { outcome: 'skipped', reason: 'insufficient_balance' }]);
```

- `addSubscription(fields)` needs `wallet` and `plan`, and throws for a wallet that is not a base58 address (32 to 44 characters), as Mesub refuses one. Its plan may be one `plans` leaves out: Mesub serves the rows of a plan it no longer has. The rest is dated by `status`, `active` by default: active, paid for a period ending in 30 days and charged then (`access_until` and `next_charge_at` at that end); `unpaid`, that period just over, `late`, with access to its one retry tomorrow, or on `free` no access and a `retry_deadline`; `cancelled`, access to the end of the period; `stopped` (`out_of_retries`) and `ended` (`closed`), no access. Id `sub_fake_1` and up, `external_id` and `email` null. `retrieve` and `list` then answer it. A copy older than these dates gives an active row no period end, which a cancel then reads as over: set `current_period_end` and `access_until` by hand there.
- From `@mesub/node` 0.3.0, `status: 'trialing'` is a free trial of 7 days: access and the first charge at its end, `payment_status` `none`, no period yet. `new FakeMesub({ plans: [{ slug: 'pro', trial_days: 7 }] })` makes a `submit` on that plan land `trialing`.
- **It does not change the access answer.** A subscription added this way is not let through a guard until `fake.grant(...)` says so. The two are set apart on purpose.
- `setAttempts(id, attempts)` gives it its charges. Each defaults to `outcome` `paid`, `amount` `"9990000"`, `reason` null, `retry` false. An attempt Mesub answers also carries `amount_usd` (a decimal string, null until priced): check the installed types for whether the fake's attempts take it before setting it. `subscriptions.attempts(id)` answers them newest first with `paid: { count, amount }` over all of them. It throws for an id the fake does not hold.
- Outcomes: `paid`, `skipped`, `rejected`, `blocked`.

## The whole subscribe flow

No wallet and no chain: the fake accepts any signed transaction and lands it at once.

```ts
const created = await mesub.subscriptions.create({ plan: 'pro', wallet, external_id: 'user_42' });
// created.subscription.status === 'pending'; created.transaction and created.terms.message are made up

// the terms are signed first, then the app asks for the transaction the wallet signs
const fresh = await mesub.subscriptions.transaction(created.subscription.id);

const { subscription } = await mesub.subscriptions.submit(created.subscription.id, {
    transaction: fresh.transaction,
    terms_signature: 'signed-by-the-test',
});
// subscription.status === 'active'; the customer now has access by wallet, external_id and email
```

| Call | The fake answers | Refusals |
|---|---|---|
| `create` | A `pending` subscription, a made-up `transaction`, zero `costs`, `terms` that expire in five minutes | 400 `invalid_request` without `plan` and `wallet`, or with a wallet that is not a base58 address. 404 `plan_not_found`. 409 `plan_ended` once the plan's end date has passed. 409 when that wallet holds the plan, by the status of what it holds: `already_subscribed` (`active`), `payment_pending` (`unpaid`), `subscription_cancelled` (`cancelled`, or `ended` by a cancellation and not closed yet; from `@mesub/node` 0.1.7, with `subscription_id`, `can_resume` and `closable_from`: the id only for the same customer, `closable_from` always `null` since the fake closes one as soon as its period is over), `subscription_stopped` (`stopped` with `stop_reason` `authority_closed`) |
| `create` again, same customer, wallet and plan | The same pending subscription | |
| `transaction(id)` | For a `pending` subscription, what `create` answers: the subscription, a made-up `transaction`, `terms`, `costs` | `not_awaiting_signature` once it is no longer `pending`, `plan_ended`, the 409s of `create` for what the wallet holds, `subscription_not_found` for an unknown id |
| `submit` | `active`, paid, a period of 30 days, and access granted under each name the subscription carries. On a plan that ends inside those 30 days: `access_until` at the plan's end and `next_charge_at` null | 400 `invalid_request` without `transaction` (base64) or a non-empty `terms_signature`. 409 `not_awaiting_signature` when it is not `pending`, `plan_ended` once the plan's end date has passed |
| `retrieve`, `list` | What was added or created, newest first | 404 `subscription_not_found`. 400 `invalid_request` for a `limit` outside 1 to 100 |

### A transaction that expired

On Mesub a transaction lives about half a minute, and a submit that comes later answers 409 `transaction_expired`: the app must then ask `transaction(id)` again, under the same id, and never `create` a new subscription. The fake's transactions never expire, so a test sets the refusal itself:

```ts
fake.fail({ status: 409, code: 'transaction_expired' });
// call the app's submit route: assert what it answers the page
fake.fail(null);
// call the app's fresh-transaction route, then submit again: the same subscription lands
expect(fake.requests.filter((call) => call.method === 'POST' && call.path === '/v1/subscriptions')).toHaveLength(1);
```

`fail` applies to every call until `fail(null)`, the transaction call included: lift it before the app asks for the new one. The last line is the one that matters: one `create`, whatever the number of transactions.

`@mesub/node` has `subscriptions.transaction` since 0.1.0, and the fake serves its route.

`fake.endPlan(plan)` ends every subscription the fake holds on that plan, as it ends the access answers: `plan_ended` for an `active` or `unpaid` one, `cancelled` for a cancelled one. Giving a plan an end date: `fake-mesub.md` in this folder.

## Cancel, resume, close

Each is two calls: one builds a transaction, the other confirms the signature the wallet got. The fake takes any non-empty signature.

```ts
await mesub.subscriptions.cancel(id);
await mesub.subscriptions.confirmCancel(id, { signature: 'any' });
```

| Step | After the confirm | Refused with (409) |
|---|---|---|
| `cancel` / `confirmCancel` | `cancelled`, access kept to the end of the period, `cancelled_at` set on the access answer | `subscription_cancelled` when it already is. `subscription_not_active` unless `active`, `unpaid` or `stopped` |
| `resume` / `confirmResume` | `active` again | `subscription_not_cancelled`. `subscription_ended` once the period paid for is over |
| `close` / `confirmClose` | `ended`, `end_reason` `closed`, no access | `subscription_not_cancelled` unless cancelled or `stopped`. `close_too_early` before `access_until` has passed. `subscription_not_on_chain` when closed already |

A confirm before its step was built answers 400 `nothing_to_confirm`.

To test a close, add a subscription whose paid period is over:

```ts
const over = fake.addSubscription({
    wallet,
    plan: 'pro',
    status: 'cancelled',
    access: false,
    access_until: new Date(Date.now() - 1000).toISOString(),
});
```

## Pay now

`subscriptions.retry(id)` answers 202 with the row still `unpaid`: the fake pulls nothing. It refuses as Mesub does from what it holds: `subscription_paused` (a seat parked with `park`), `subscription_not_late`, `plan_ended`, and `retry_too_soon` with `retryAfter` (on `dev` and `business` the first at once, then 20 minutes doubling; on `free` 10 minutes apart), and on `free` `retry_deadline_passed` and `retries_spent` after three. What only the chain decides (`insufficient_balance`, `retry_cannot_succeed`) is set with `fake.fail(...)`, which answers every call: test it on the SDK call, or on a route that makes no other.

```ts
const late = fake.addSubscription({ wallet, plan: 'pro', status: 'unpaid' });
await mesub.subscriptions.retry(late.id); // 202, still unpaid
await mesub.subscriptions.retry(late.id); // 409 retry_too_soon
```

## Asserting a refusal

A refusal is a `MesubError`. `code` is the kind (`conflict` for every 409, `not_found`, `plan_not_found`, `invalid_request`), `apiCode` is Mesub's own code from the tables above, `status` the HTTP status. Assert on `apiCode`:

```ts
await expect(mesub.subscriptions.resume(over.id)).rejects.toMatchObject({
    status: 409,
    apiCode: 'subscription_ended',
});
```

## What was sent

`fake.requests` holds every call. To check that the app ties a subscription to the right customer, read the body of the POST:

```ts
expect(fake.requests.find((call) => call.method === 'POST')?.body).toMatchObject({
    plan: 'pro',
    external_id: 'user_42',
});
```
