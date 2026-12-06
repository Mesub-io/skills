# Where the docs are

This skill holds what selling access once needs. The docs hold the rest, and the installed package is what actually runs.

| Page | Read it for |
|---|---|
| [Offers](https://docs.mesub.io/docs/offers) | Accesses, offers, a plan's variants, statuses and caps |
| [Checkout links](https://docs.mesub.io/docs/checkout) | The link per customer, what the buyer pays, purchases |
| [Check access](https://docs.mesub.io/docs/access) | The access check, the guards and the answer, for plans and offers alike |
| [Webhooks](https://docs.mesub.io/docs/webhooks) | Receiving events: the signature, retries, which events an endpoint gets |
| [Webhook events](https://docs.mesub.io/reference/webhooks/overview) | The signature check by hand: headers, HMAC, timestamp |
| [API reference](https://docs.mesub.io/reference/introduction) | The base URL, the API key header, `Mesub-Version`, and every route of offers, accesses and checkouts |

- If a page cannot be read, say so and work from the installed package: `node_modules/@mesub/node/README.md` and its type declarations. Do not guess what a page said.
- When the docs and the installed package disagree, the package wins: it is the code that answers the request.
- Before using a route, a field or a function this skill does not show, check it there. Never write a call from memory.

## Calling the API without a method in the SDK

- Base URL `https://api.mesub.io`, or `MESUB_BASE_URL` when the user set one.
- `Authorization: Bearer` and the API key from `MESUB_API_KEY`, on the server only.
- `Mesub-Version: 2026-10-02`, the version this skill is written against.
- An error answers JSON with `code`: branch on it, never on the message.

## Where the package comes from

`@mesub/node` is on the public npm registry, under that exact name. When it is missing, tell the user and install it only on their yes. Never install a package with a similar name, a tarball or a folder of unknown origin.
