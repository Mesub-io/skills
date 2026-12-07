# One slug, two sources

## The question

`hasAccess(customer, 'pro')`, a guard, and `access(customer, 'pro')` take the slug of an access. They answer yes when the customer has either:

- an active subscription to a plan of `pro`, or
- a paid purchase of an offer of `pro`, still running.

One call per product, never one per source. An offer sold alone (an access with no plan) is gated the same way, with its access's slug.

`customer` is `{ external_id }`, as the checkout link was made for it, or `{ email }` for a link made by email alone. A purchase made for another id is not this customer's, and one carrying an `external_id` never answers for `{ email }`.

## What the answer adds

| Field | What it says |
|---|---|
| `access` | Whether to let them in. The only field a gate reads |
| `source` | What grants it: `subscription` or `purchase`; null without access. Mesub may add one: keep a default branch |
| `access_until` | Until when. `null` with `access: true` means for life |

When both exist, access runs to the later of the two dates, and lifetime wins.

`@mesub/node` 0.1.8 types `source` (`AccessSource`, `subscription` or `purchase`, null without access); a source newer than the installed release is handed back as served, so keep a default branch. On 0.1.7 it is untyped: read it as an optional string. Before relying on any other field of an answer granted by a purchase, read it in the installed package and the API reference.

## Passes and lifetime

- **A pass** runs `access_days` from its payment. Passes of the same access (an alias's included) stack: bought again before the running one ends, the new days start at its end, so `access_until`, on the answer and on the purchase, is the stacked end.
- **A lifetime holder cannot buy a pass nor another lifetime** of that access, through any of its offers: the checkout refuses it (`lifetime_already_held`).
- **Lifetime** never ends: `access_until` is null.
- Access starts the moment the purchase is `paid`, and goes to the customer named in the purchase, never to the wallet that paid.
- An offer archived or stopped later takes nothing away from paid purchases.

## What to show

```ts
const answer = await mesub.access({ external_id: user.id }, 'pro');
const source = answer.source; // typed from @mesub/node 0.1.8

if (!answer.access) showBuyOrSubscribe();
else if (source === 'purchase' && answer.access_until === null) showOwned(); // for life: no buy button
else showUntil(answer.access_until); // a pass or a subscription
```

- A customer with lifetime access is not offered the same offer again, nor a plan of that access: Mesub refuses both (`offer_already_paid` or `lifetime_already_held` on the link, `lifetime_access_held` on `POST /v1/subscriptions` for a customer named by `external_id`).
- A pass holder may be offered to extend: buying again adds the days at the end.
- `access` throws when Mesub cannot answer: it is for a screen. The gate uses `hasAccess` or a guard, which fall back during an outage, a lifetime answer included.

## A buyer whose subscription ends

An app that drives access from the subscription events must not cut a customer who also bought: on `subscription.access_revoked`, `detail.still_has_access` true (and `detail.source` `purchase`) means a paid purchase of the same access still grants it. Keep them in, and let `hasAccess` say when the purchase ends: a pass running out sends no event. Absent on an older event: ask `hasAccess`.
