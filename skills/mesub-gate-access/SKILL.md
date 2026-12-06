---
name: mesub-gate-access
description: Use this skill when a route, an API or a page must be reserved to the subscribers or buyers of a Mesub plan or access, even if the user just says "only paying users should see this" or "why do subscribers get a 402". Covers hasAccess, access, accessList, source and access_until, the guards requirePlan, withMesub and RequirePlan of @mesub/node, several plans, onDenied, answering 401, 402 and 503 with Retry-After, the outage fallback (maxStaleMs, guardTimeout) and the cache store.
compatibility: Node 22 or later, with @mesub/node set up (check package.json and node_modules/@mesub/node/package.json). Express 4 or 5, Next.js 14+ (App Router) or NestJS 10+.
license: Apache-2.0
---

# Mesub Gate Access

## Overview

This skill makes an agent gate a route or a page on a slug: the right question, the right guard, three refusals kept apart, and a gate that neither locks paying customers out during an outage nor lets a stranger in.

## When to use this skill

- A route, an API or a page must be reserved to the subscribers or buyers of one or several slugs.
- A paid route answers 401, 402, 503 or 500 and you must find why.
- A refusal must become a redirect, a page or your own JSON.
- The outage behaviour or the cache must be chosen.

## Do not use this skill when

- The project has no Mesub code yet: the setup comes first.
- The task is subscribing, selling access once, receiving events, or tests.

## Core guidance

### Start here

1. Check what is installed: `package.json`, the lockfile, `node_modules/@mesub/node/package.json`. If it is missing, stop and tell the user how it is installed (`references/docs.md`). Never install a lookalike.
2. Find the code already there: the `customer` function the widget routes use, and any `new Mesub(`. Reuse both.
3. Ask the user for the slug, as the dashboard shows it. Never guess one from the name.

### Pick the question

A slug names a plan, or an access grouping plans and one-time offers.

| Need | Use |
|---|---|
| A route refused to anyone without access | A guard: `requirePlan` (`@mesub/node/express`), `withMesub` (`@mesub/node/next`, route handlers only), `RequirePlan` (`@mesub/node/nest`) |
| A page, a server component, a server action, or a route that serves less instead of refusing | `await mesub.hasAccess(customer, 'pro')` |
| Showing a customer where they stand | `mesub.access(customer, 'pro')`, or `mesub.accessList(customer)` for every plan |

`hasAccess` and the guards fall back during an outage. `access` and `accessList` throw instead: they are for screens, never the gate. Details: `references/guards.md`.

### The three refusals

| Status | `reason` | It means | The client should |
|---|---|---|---|
| 401 | `unauthenticated` | `customer` returned nothing | sign in |
| 402 | `no_access` | Mesub said no, for every slug asked | offer the product |
| 503, `Retry-After` Mesub's or 30 | `unavailable` | Mesub did not answer and nothing is known about this customer | retry later |

Anything else is thrown and ends as a 500: a refused API key, an unknown slug, a malformed customer. That is on purpose. More: `references/refusals.md`.

### Rules

- **`customer` comes from a session the app verified**, never from the query, the body, a header or a wallet the page sends. Why: whoever types a customer's id would get their access. Name them as the widget routes do, or nothing is found.
- **Gate on `access`, never on `status`.** A `cancelled` subscription still grants until its paid period ends, an `unpaid` one may or may not, a buyer has no subscription status: `references/answer-and-statuses.md`.
- **One call per slug, never one per source.** `source` (`subscription` or `purchase`) and `access_until` (null for life, passes stacked) are for a screen.
- **Always `await hasAccess`.** An unawaited promise is truthy: everyone gets in.
- **Never turn an error into "not subscribed".** No `try` that returns `false`, no `.catch(() => false)`. Why: the SDK already answers for an outage; what is left is a broken integration, which would lock every customer out.
- **Keep 402 and 503 apart, in the front too.** A 503 shown as "please subscribe" tells a paying customer they are not.
- **`onDenied` takes over the answer.** In Express and Next.js it replaces all of it, `Retry-After` included: branch on `denial.reason`. In NestJS it answers by throwing, and returning keeps the default.
- **One client, built at module level, used everywhere.** A guard given no `client` builds a default one with its own cache: pass the app's `new Mesub({...})` to every guard and the widget routes (`assets/mesub-client.ts`). Why: a subscription made through another client leaves this one's cached "no".
- **Three slugs at most per guard, written in code**, never read from the request: each is a call to Mesub.
- **Add no cache, never store "is subscribed" or "has bought".** The SDK keeps each answer as long as Mesub says it holds.
- **Leave `maxStaleMs` and `guardTimeout` alone unless the user decides.** `maxStaleMs: 0` makes an outage keep everyone out. With several servers or short-lived processes, plug a shared store instead: `references/outage-and-cache.md`.
- **`hasAccess` called by hand** ignores `guardTimeout`, and answers `false` both for "no" and for "Mesub is down and never saw them": word the page for both.
- **Gate on the server.** Hiding a component is not a gate, and `@mesub/react` has none.
- **Before using an option this skill does not show, read it in the installed package** (`node_modules/@mesub/node/README.md`, its types). Never write from memory.

### The check

From the project root:

```bash
node "<skill-dir>/scripts/check-gates.mjs"
```

`<skill-dir>` is this skill's folder, as an absolute path: do not change into it. Then `checks/verification.md`. You cannot produce a real outage or a real customer: say what was checked and what was not.

## Related skills

<!-- related:start -->
<!-- Rendered from catalog.yaml by `pnpm render`. Do not edit. -->
This skill works alone: never assume another is installed. A task outside it: name its owner, from `references/kit-directory.md`. Not installed: install it only on the user's yes, else stop and say so. Going on without it is the user's call, keeping its rule:

- `mesub-quickstart`: never ask for the API key; `customer` from the verified session.
- `mesub-subscribe-and-manage`: the widget subscribes; never hand-make that flow.
- `mesub-sell-access`: a checkout link per customer, from the verified session.
- `mesub-webhooks`: verify the raw body's signature; deduplicate on the event id.
- `mesub-testing`: never mock `@mesub/node`: a seam and `FakeMesub`.
- `mesub-errors`: branch on `apiCode`, never a message; never loop on `retryable`.
- `mesub-mcp`: ask before any change; never an API key.
<!-- related:end -->

## References

- `references/guards.md`: the guards, options, several slugs, one per request, pages.
- `references/refusals.md`: each refusal's body, `onDenied` per framework, what is thrown, the front's side.
- `references/outage-and-cache.md`: freshness, the fallback, options, a shared store.
- `references/answer-and-statuses.md`: every field of an answer, each status, and access from a purchase.
- `references/docs.md`: the docs pages behind this skill.
- `references/kit-directory.md`: every skill, its install and docs.

## Assets

- `assets/mesub-client.ts`: the one client, with an optional shared store.
- `assets/express-gates.ts`: one plan, several, `onDenied`, and `hasAccess` by hand.
- `assets/next-gates.ts`: route handlers with several plans and with `onDenied`.
- `assets/next-paid-page.tsx`: a paid page as a server component.
- `assets/nest-gates.controller.ts`: a controller with several plans and its own refusal.

## Scripts

- `scripts/check-gates.mjs`: lists every gate and its routes, and reports the mistakes above. Read-only, no network, never shows a key.

## Checks

- `checks/verification.md`: the runbook before saying it is done.
