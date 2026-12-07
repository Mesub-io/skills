# Verification: Mesub Sell Access

Go through every check before saying the work is done. Say which ones you could not run.

## 1. The key stays on the server

Search the project for `MESUB_API_KEY` and for the checkout call (`/checkouts`, or the SDK's method).

Pass: every hit is in server code (a route, a server action, a server-only module). None in a component, a page sent to the browser, or a variable the bundler ships (`NEXT_PUBLIC_`, `VITE_` and the like).

## 2. The buyer is the signed-in user

Read the route that makes the link.

Pass: `external_id` is read from the session the app verified, the same way the gate names the customer. Not from the query, the body, a header or a wallet. The offer is picked from a list written in code, never from the request's text. Signed out, the route answers 401 and makes no link.

## 3. The gate asks Mesub, with the access slug

Read each gated route or page.

Pass: one call per product, `hasAccess` (awaited) or a guard, with the access's slug. No second call for purchases, no "has bought" flag in the app's database used as the gate, no error turned into "no access".

## 4. Never twice, in the front

Pass: a customer with lifetime access (`source` `purchase`, `access_until` null) is shown that they own it, not a buy button nor that access's plans. A pass holder may be offered to extend, never a lifetime holder a pass. A buy button shows only for an offer whose `available` is true. A link made by `email` alone is for a customer the app knows by email only, and the gate asks with that same `{ email }`.

## 5. It compiles

Run the project's own typecheck and build.

Pass: no new error. Do not silence a type error with a cast. On `@mesub/node` 0.1.7 only, the one read of `source` may take one.

## 6. The link opens

With the server running and signed in as a test user, call the buy route.

Pass: a redirect (303) to a Mesub checkout page that shows the offer, its price and token. A 404 `offer_not_found` is an offer id of another project or a typo; a 401 from Mesub is a missing or wrong API key in this process's environment.

If you cannot sign in from where you run, say so and leave this check to the user.

## 7. A purchase

This needs a person with a Solana wallet and the token. Ask the user whether one can pay.

Pass: after paying, the gated route answers 200 for that user, `access` shows `source: "purchase"`, and an endpoint subscribed to `purchase.paid` receives it once.

## What you cannot verify

- **A real payment**, unless the user makes one.
- **The tier's caps**: a project near its cap refuses a new offer (`offer_cap_reached`).
- **The tier's paid purchases**: past them a new checkout link is refused (`purchase_cap_reached`, 409); the app says the offer cannot be bought now, never that the buyer did wrong.
- **The API key in production.**

## What to report

- The offers used (ids, access slug, kind, price) and that the user chose each value.
- The route that makes the link, and every gate with the slug it asks.
- Each check above as passed, failed or not run, with the reason for any not run.
