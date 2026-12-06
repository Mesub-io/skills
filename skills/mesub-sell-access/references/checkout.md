# The checkout link, the buyer, the purchase

## Make a link for one customer

`POST /v1/offers/{id}/checkouts`, with the API key, from a server route of the signed-in user:

| Field | Required | What it is |
|---|---|---|
| `external_id` | always send it | Your own id for the user, from the verified session. Access goes to this customer |
| `email` | no | Where Mesub sends its receipt. Never verified by Mesub |
| `success_url` | no | Where the buyer lands once paid |
| `cancel_url` | no | Where the buyer goes when they leave the page |

The answer is the purchase, `open`, with `url`, its checkout page: redirect the buyer there. Check the field in the installed SDK or the API reference before writing the call.

- **A link without `external_id` is not refused**, and that is the trap: the purchase gets paid, but no customer your app can name gets the access, and each call opens a new purchase instead of handing back the open one.
- **One receipt or two.** Given `email`, Mesub mails the buyer a receipt once paid. A thank-you mail of the app's own on `purchase.paid` makes two: leave `email` out to send only the app's.

- **Asking again is safe.** For the same customer, email and URLs, Mesub hands back their open purchase rather than a new one. Make the link when the buyer clicks, not ahead.
- **The link never expires.** It always opens and always lets the buyer pay. An open purchase abandoned for a day is closed (`expired`) behind the scenes, with no event: the link then opens a fresh one for the same offer.
- **The page shows no `external_id` and no email in clear.**
- **An offer that is not `active` takes no purchase.** Check the offer before showing a buy button.

## What the buyer sees and pays

1. The page shows the merchant, the offer, the price, the token, the chain (Solana) and what they get.
2. They connect a Solana wallet. Mesub checks it holds the price plus the network fee, and says so before building anything if not.
3. They sign. Mesub checks the transaction, sends it, waits for it to be final, and marks the purchase `paid`.
4. They land on `success_url`, with a receipt by email when `email` was given.

- **The network fee** is 0.01 USDC, USDT or PYUSD on a price in those tokens; on a price in SOL, the few lamports the transaction costs. The buyer pays it in the same transaction. A buyer paying in a token needs no SOL.
- **Mesub takes no fee on sales.** The merchant's wallet receives the whole price, and Mesub never holds the money.
- **Never twice.** A customer who paid an offer cannot pay it again: the page tells them they have it, and Mesub builds and signs nothing more for them, on an old tab, a second device or a double click alike. A pass can be bought again while it runs: the new days start at the end of the current pass.
- **A subscriber who buys lifetime access** keeps their subscription: the success page offers to cancel it, nothing is automatic.

## A purchase

| Field | What it says |
|---|---|
| `id` | The purchase's id |
| `status` | `open`, `paid`, `expired` or `canceled`. Mesub may add one: keep a default branch |
| `offer_id` | The offer it buys |
| `slug` | The slug of the offer's access: what `hasAccess` answers for |
| `external_id`, `email` | As given when the link was made |
| `wallet` | The wallet that paid; null until paid. Never the one access goes to |
| `chain`, `asset`, `decimals` | The chain (CAIP-2), the token (CAIP-19) and its decimals |
| `amount` | The price, in the token's smallest unit, as a string |
| `amount_to_merchant` | What the merchant's wallet received; null until paid |
| `tx_id` | The transaction that paid it; null until paid |
| `access_kind` | `lifetime` or `pass` |
| `access_until` | On a pass, when this purchase's access ends; null for lifetime, and until paid |
| `paid_at`, `created_at` | ISO 8601 dates |

## The events

Two, signed and retried like every Mesub webhook. An endpoint receives only the events it subscribed to: tick them in the dashboard.

| Event | When | `data` |
|---|---|---|
| `purchase.paid` | The transaction is final with the exact amount. Sent once per purchase | The purchase, `paid` |
| `purchase.canceled` | The merchant canceled it before it was paid. Nothing was paid, no access given | The purchase, `canceled` |

`detail` is empty on both, and a purchase event carries no `sequence`: a purchase tells one event. No event is sent for an abandoned purchase.

**`@mesub/node` 0.1.7 cannot read purchase events.** `mesub.webhooks.verify` checks the signature, then reads `data` as a subscription, and throws `unexpected` on a purchase. Until a release whose README or changelog names `purchase.paid`, verify purchase deliveries by hand, as the webhooks reference describes (`references/docs.md`): an HMAC-SHA256 of `webhook-id.webhook-timestamp.body`, keyed with the bytes of the secret after `whsec_` decoded from base64, compared in constant time with each `v1,` signature of `webhook-signature`, and a timestamp within 5 minutes. Then parse the raw body yourself. Upgrade once such a release ships. Never answer 500 on an event the handler cannot parse: Mesub retries for three days, then disables the endpoint, and its subscription events stop with it. Log it and answer 2xx.

```ts
// Inside the app's verified webhook handler, after the signature check.
switch (event.type) {
    case 'purchase.paid':
        await onPaid(event.data); // ADAPT: a receipt, provisioning, an email. Not the gate.
        break;
    case 'purchase.canceled':
        break;
    default:
        break; // Mesub adds events: ignore the ones you do not handle.
}
```

The gate never reads these: it asks `hasAccess`, which already knows.

## Refusals

| Code | Status | When |
|---|---|---|
| `offer_not_found` | 404 | No offer of the project under that id |
| `purchase_in_flight` | 409, retryable | A payment of the purchase was sent and has no outcome yet: it cannot be canceled. Retry in a minute |
| `purchase_held` | 409 | A payment landed but is held for Mesub to look at |
| `purchase_paid` | 409 | A paid purchase is never canceled |
