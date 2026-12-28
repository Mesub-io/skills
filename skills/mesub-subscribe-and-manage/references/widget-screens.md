# What the window does, state by state

The widget has a screen for every case below and words it itself. Do not rebuild these in the app, and do not wrap the buttons in the app's own error handling: nothing is thrown to the app. Use this page to recognise what a user reports.

Each screen says whether anything moved: "Nothing was charged." or "Nothing changed." appear only when nothing can have landed.

## Subscribing

The window goes through `plan`, `wallet`, `review`, `approve`, `confirming` and `subscribed` (its `data-mesub-step`).

| What happens | What the window does | What it means for the app |
|---|---|---|
| Nobody is signed in on the site (the routes answer 401) | Says to sign in first, offers nothing to sign | Send signed-out visitors to the login before showing the button, or let the window say it |
| No wallet is installed | Links to two wallets, and Reload. On a phone, from `@mesub/react` 0.1.4: "Open this page in your wallet", a link each for Phantom and Solflare that reopens the page in the wallet's browser, or leads to the app | Nothing to fix in code. `openInWalletUrl` on the provider picks the page reopened |
| A wallet cannot sign a message, or a transaction without sending it | Leaves it out of the list and names what it lacks | Nothing to fix in code |
| The wallet refuses to connect or to sign | Nothing is submitted. Try again asks the server anew and shows the review again | `subscribe()` resolves `null` if the visitor closes there |
| The terms expired before or between the two signatures | Asks the server again and shows the review with fresh terms | Stale terms are never signed nor submitted |
| The customer reads the terms for a while | Once the terms are signed, asks the server for a fresh transaction and has that one signed. A transaction lives about half a minute, the terms five | Nothing to add in the app. It needs builds of both packages that have the route: see the routes reference |
| The plan is unknown (404) | "Plan not found" | The slug, or the `plans` list of the routes |
| The plan has a free trial | From `@mesub/react` 0.2.0: the price reads "Free for 7 days", the button "Start free trial", and the second approval takes no payment | `onSubscribed` gets a `trialing` subscription: `free-trials.md` in this folder |
| The customer's own subscription to the plan is cancelled (409 `subscription_cancelled` with its id) | From `@mesub/react` 0.1.5: Resume it while it runs, ending on the manage done screen; or Close it and subscribe, then the review with fresh terms. Otherwise Mesub's message, as below | Nothing to add in the app. It needs `@mesub/node` 0.1.7 for the routes to hand on the fields |
| Mesub refuses (409: already subscribed, not enough to pay the first period, too little SOL for the deposits and fee (`insufficient_sol`), plan closed) | Shows Mesub's message as written. For `insufficient_sol` it says how much SOL the wallet holds and needs | Do not translate or replace it |
| A return asked while its billing period turns over (`comeback_period_rolling`) | "Almost there": "Your billing period is turning over. Try again in N seconds.", and Try again | A wait, not a refusal. Nothing to add in the app |
| 403 `wallet_mismatch` | Asks for another wallet | The routes name the customer by wallet, and the visitor picked a different one |
| 429 | Says how long to wait | The API key's rate limit |
| Nothing landed (`reason` on submit) | "Payment did not go through", Mesub's reason, Try again | |
| No answer on what became of the payment (90 s passed, or a 5xx) | "Still confirming", and Check again | Check again sends the same request: it never pays twice. See the host limit in the routes reference |
| Mesub is busy at submit (503 `unavailable` with `Retry-After`) | Waits (2 seconds, 10 at most) and sends the same request once more. Still busy: says how long to wait, and Check again | Nothing was signed or sent. A 503 without `Retry-After` is "Still confirming" |
| Double click | One window, one subscription prepared, the wallet asked once | |

### A plan with an end date

The window words it itself, from the plan's `ends_at` and then from the terms the wallet signs. Nothing to add in the app, and nothing to reword.

| Screen | The plan ends after a second charge | The plan ends before a second charge can run |
|---|---|---|
| The plan | The price and its period, then "Ends on" with the date | The price, then `once`: "Access until ..., when the plan ends. Nothing more is charged." |
| The review | "Next charge" and "Plan ends" | No "Next charge": "Access until", and "Nothing more is charged." in place of "Cancel anytime." |
| The second approval | "Step 2 of 2: ... now, then ... every ..." | "Step 2 of 2: ... now, a single charge." |
| The receipt | "Next charge" | "Access until", and no next charge |

- **The last period is charged in full**, even when the plan ends inside it, and access stops at the plan's end all the same. The terms under "The terms you sign" say both: `server-subscribe.md` has the lines.
- From the review on, the terms decide whether it is a single charge (`Amount: ..., a single charge`), not the page.
- Once the plan has ended Mesub refuses the subscription (409 `plan_ended`) and the window shows its message. The plan's `available` is false by then: do not offer the button.

## Cancelling, resuming, closing

The window goes through `confirm`, `wallet`, `approve`, `confirming` and `done`.

| What happens | What the window does |
|---|---|
| The action is asked | Says what it does first: "You keep access until ..." for a cancellation that is paid up, "It stops now" otherwise, and that closing returns its deposit (the subscription account's). A resume on a plan that ends before another charge says "It runs again until ..., when the plan ends. Nothing more is charged." |
| The paying wallet is already connected to the site | It is found without a prompt |
| Another wallet, or another account of it, is picked | "Wrong wallet": which account the wallet is on and which one pays. Nothing is built or signed |
| The wallet refuses | "Not approved". Nothing changed |
| Mesub refuses the action | "Cannot cancel it" (or resume, close) with Mesub's message |
| The transaction did not land (`reason` on the confirm) | "It did not go through", with the reason, and Try again |
| No answer on the confirm | "Still confirming", and Check again, which sends the same confirm and no new transaction |

A subscription in the last period of a plan with an end date has no next charge. The lists and the manage window show "Access until" with the date where they show "Next charge" on any other active one, and the action stays Cancel.

Only the wallet that pays a subscription can sign for it. A subscriber who lost that wallet cannot cancel from the app, and neither can the app: the API key alone changes nothing.

## Pay now

`ManageSubscriptions` offers **Pay now** on a late row whose `payable` is true: nothing to sign, no window. Its outcome is one line under the button. An app's own list gets the same words from `payNow(id)`.

| What happens | What the button and its line say |
|---|---|
| Sent | "Payment sent. It shows here once the network confirms it." The list reads again |
| The wallet holds too little | Mesub's message, then "Add funds, then pay again: no retry was spent." |
| Too soon after the last one | "You can pay again in N minutes." |
| No retries left, or too late for this period (Free) | "No retries are left for this period.", or "It is too late to pay this period: the subscription stops at its end." |
| Mesub is busy (503 `unavailable` with `Retry-After`) | "Mesub can't take the payment right now. Nothing was charged." The button reads "Pay again in N s" and counts down, then can be pressed again |
| Any other refusal | Mesub's message, as written |

## Timings

- Reads and builds: 15 seconds, then "No answer" with Try again.
- Submit and the confirms: 90 seconds, since they wait for the chain.
- A plan read is shared by slug for the life of the provider; a failed one is asked again next time.
