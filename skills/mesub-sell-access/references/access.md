# One slug, two sources

## The question

`hasAccess(customer, 'pro')`, a guard, and `access(customer, 'pro')` take the slug of an access. They answer yes when the customer has either:

- an active subscription to a plan of `pro`, or
- a paid purchase of an offer of `pro`, still running.

One call per product, never one per source. An offer sold alone (an access with no plan) is gated the same way, with its access's slug.

`customer` is `{ external_id }`, as the checkout link was made for it. A purchase made for another id, or for none, is not this customer's.

## What the answer adds

| Field | What it says |
|---|---|
| `access` | Whether to let them in. The only field a gate reads |
| `source` | What grants it: `subscription` or `purchase`; null without access. Mesub may add one: keep a default branch |
| `access_until` | Until when. `null` with `access: true` means for life |

When both exist, access runs to the later of the two dates, and lifetime wins.

`@mesub/node` 0.1.7 hands `source` back as served but does not type it: read it as an optional string. Before relying on any other field of an answer granted by a purchase, read it in the installed package and the API reference.

## Passes and lifetime

- **A pass** runs `access_days` from its payment. Bought again before it ends, the new days start at the end of the current pass, so `access_until` moves out.
- **Lifetime** never ends: `access_until` is null.
- Access starts the moment the purchase is `paid`, and goes to the customer named in the purchase, never to the wallet that paid.
- An offer archived or stopped later takes nothing away from paid purchases.

## What to show

```ts
const answer = await mesub.access({ external_id: user.id }, 'pro');
const source = (answer as { source?: string | null }).source; // untyped in @mesub/node 0.1.7

if (!answer.access) showBuyOrSubscribe();
else if (source === 'purchase' && answer.access_until === null) showOwned(); // for life: no buy button
else showUntil(answer.access_until); // a pass or a subscription
```

- A customer with lifetime access is not offered the same offer again, nor a plan of that access: Mesub refuses both.
- A pass holder may be offered to extend: buying again adds the days at the end.
- `access` throws when Mesub cannot answer: it is for a screen. The gate uses `hasAccess` or a guard, which fall back during an outage, a lifetime answer included.
