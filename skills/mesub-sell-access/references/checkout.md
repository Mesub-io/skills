# The checkout link, the buyer, the purchase

## Make a link for one customer

`POST /v1/offers/{id}/checkouts`, with the API key, from a server route of the signed-in user:

| Field | Required | What it is |
|---|---|---|
| `external_id` | one of the two | Your own id for the user, from the verified session. Access goes to this customer |
| `email` | one of the two | Where Mesub sends its receipt. Without `external_id`, the customer too. Never verified by Mesub |
| `success_url` | no | Where the buyer lands once paid |
| `cancel_url` | no | Where the buyer goes when they leave the page |

The answer is the purchase, `open`, with `url`, its checkout page: redirect the buyer there. `@mesub/node` 0.1.8 calls it `mesub.offers.checkout(offerId, { external_id, email, success_url, cancel_url })`, answering `{ url, purchase }`; its `mesubRoutes` also serves `POST /offers/:id/checkout` for `BuyButton` and `useBuy` of `@mesub/react` 0.1.6, which word the price and say "Not available" when the offer cannot be bought. Check the installed package or the API reference before writing the call.

- **Name the customer.** Neither `external_id` nor `email` is refused, `400 customer_required`. Prefer `external_id`, from the session. A customer known by email only (no account of the app's) is named by `email` alone: their access, their lifetime paid once and their passes then go by that email, among the purchases carrying no `external_id`. A purchase made with an `external_id` is never an email-only customer's, whatever email it carries: ask `hasAccess` with the same name the link was made with.
- **The mails.** Once paid, Mesub mails the buyer a receipt when the purchase carries an `email`, and the project's Owner and Admins a new sale. Neither can be turned off. A thank-you mail of the app's own on `purchase.paid` makes two for the buyer: leave `email` out to send only the app's.

- **Asking again is safe.** For the same customer, email and URLs, Mesub hands back their open purchase rather than a new one. Make the link when the buyer clicks, not ahead.
- **The link never expires.** It always opens and always lets the buyer pay. An open purchase abandoned for 30 minutes is closed (`expired`) behind the scenes, with no event: the link then opens a fresh one for the same offer. A payment that lands after that still pays the expired purchase.
- **The page shows no `external_id` and no email in clear.**
- **An offer that is not `available` takes no purchase**: stopped, archived, or the project past its tier's paid purchases. Check it before showing a buy button.
- **No cancel.** There is no route to cancel a purchase and no event for it: an unpaid one expires.

## What the buyer sees and pays

1. The page shows the merchant, the offer, the price, the token, the chain (Solana) and what they get.
2. They connect a Solana wallet. Mesub checks it holds the price plus the network fee (in SOL too when the fee is in SOL), and says so before building anything if not.
3. They sign. Mesub checks the transaction, sends it, waits for it to be final, and marks the purchase `paid`.
4. They land on `success_url`, with a receipt by email when `email` was given.

- **The network fee** is 0.01 USDC, USDT or PYUSD on a price in those tokens; on a price in SOL or in any other token, the few lamports the transaction costs, in SOL. The buyer pays it in the same transaction. A buyer paying in USDC, USDT or PYUSD needs no SOL; one paying in another token needs a little SOL beside it.
- **Mesub takes no fee on sales.** The merchant's wallet receives the whole price, and Mesub never holds the money.
- **Never twice.** A customer who paid an offer cannot pay it again: the page tells them they have it, and Mesub builds and signs nothing more for them, on an old tab, a second device or a double click alike. A pass can be bought again while it runs: the new days start at the end of the customer's passes of that access still running (an alias's included), and the page says until when. A customer holding lifetime access to what an offer grants, through any offer of the access, cannot buy a pass or another lifetime of it: the link is refused `409 lifetime_already_held`, and an old link's page says they have it.
- **The page checks the offer again at payment.** An offer stopped or archived since it opened cannot be paid, nor one whose payout wallet lost its account for the token (the Owner and Admins are mailed, the dashboard flags the offer). An open purchase follows the offer: after a change of price or token it is closed and reopened at the new terms, unless a payment of it is already on its way.
- **The tier's paid purchases** (Free 30, Dev 150, in total, a payment on its way counted): past them a new link is refused `409 purchase_cap_reached` and an open page says the offer cannot be bought now. Only moving the project up frees room.
- **A subscriber who buys lifetime access** keeps their subscription: the success page offers to cancel it, nothing is automatic.

## A purchase

| Field | What it says |
|---|---|
| `id` | The purchase's id |
| `status` | `open`, `paid` or `expired`. Mesub may add one: keep a default branch |
| `offer_id` | The offer it buys |
| `slug` | The slug of the offer's access: what `hasAccess` answers for |
| `external_id`, `email` | As given when the link was made |
| `wallet` | The wallet that paid; null until paid. Never the one access goes to |
| `chain`, `asset`, `decimals` | The chain (CAIP-2), the token (CAIP-19) and its decimals |
| `amount` | The price, in the token's smallest unit, as a string |
| `amount_to_merchant` | What the merchant's wallet received; null until paid |
| `tx_id` | The transaction that paid it; null until paid |
| `access_kind` | `lifetime` or `pass` |
| `access_until` | On a pass, when this purchase's access ends, stacked: a pass paid before the customer's current one ends starts at that end, so it is not `paid_at` plus the days. Null for lifetime, until paid, and once refunded in full |
| `paid_at`, `created_at` | ISO 8601 dates |

## Find a customer's purchases

`GET /v1/purchases`, paid ones by default (`status`: `paid`, `open`, `expired`, `all`), newest first, paged with `limit` and `starting_after`. Filters: `offer` (an id), `access` (a slug or alias), `external_id` (exactly), `email` (exactly, any case: every purchase carrying it, with an `external_id` or not), `from` and `to`. `GET /v1/purchases/{id}` reads one. Each also carries `offer_name`, `token`, `amount_usd` and `expires_at`. For a gate, never these: `hasAccess` already adds the passes up.

## The events

One, signed and retried like every Mesub webhook. An endpoint receives only the events it subscribed to: tick it in the dashboard.

| Event | When | `data` |
|---|---|---|
| `purchase.paid` | The transaction is final with the exact amount. Sent once per purchase | The purchase, `paid` |

`detail` is empty, and a purchase event carries no `sequence`: a purchase tells one event. No event is sent for an abandoned purchase.

**`@mesub/node` 0.1.8 reads purchase events.** `mesub.webhooks.verify` checks the signature and hands back `purchase.paid` typed (`PurchasePaidEvent`, `data` a `Purchase`): narrow on `event.type` before reading `data`. 0.1.7 reads `data` as a subscription and throws `unexpected` on a purchase: upgrade, or verify those deliveries by hand as the webhooks reference describes (`references/docs.md`). Never answer 500 on an event the handler cannot parse: Mesub retries for three days, then disables the endpoint, and its subscription events stop with it. Log it and answer 2xx.

```ts
// Inside the app's verified webhook handler, after the signature check.
switch (event.type) {
    case 'purchase.paid':
        await onPaid(event.data); // ADAPT: a receipt, provisioning, an email. Not the gate.
        break;
    default:
        break; // Mesub adds events: ignore the ones you do not handle.
}
```

The gate never reads these: it asks `hasAccess`, which already knows.

## Refusals

| Code | Status | When |
|---|---|---|
| `customer_required` | 400 | Neither `external_id` nor `email`: name the customer |
| `offer_not_found` | 404 | No offer of the project under that id |
| `offer_already_paid` | 409 | The customer paid this lifetime offer already: show "you own it" |
| `lifetime_already_held` | 409 | The customer holds lifetime access to what the offer grants, through any offer of the access: nothing to buy |
| `purchase_cap_reached` | 409 | The project took the paid purchases its tier allows (Free 30, Dev 150): the merchant moves up |
| `offer_archived`, `offer_stopped` | 409 | The offer sells nothing more |

The checkout page's own routes answer more, to the buyer on Mesub's page, never to the merchant's server: `purchase_in_flight` (a payment sent, no outcome yet; retryable), `purchase_held` (a payment held for Mesub to look at), `purchase_paid`, `purchase_terms_changed` (the offer's price or terms moved: the page reopens it), and `receiver_account_missing` or `receiver_account_frozen` when the payout's account is gone. Nothing in the app handles them.
