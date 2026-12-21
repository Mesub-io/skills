# Offers, sales and accesses through the server

What the server does with things sold once, and with accesses. The tools describe their own arguments: when a tool's description disagrees with this page, the tool is right. A server without `prepare_offer` or `list_sales` in your tool list is an older one: say so, and send the merchant to the dashboard. The same for `prepare_access_change`: without it, changes to the accesses are made in the dashboard only.

## The model in four lines

- An **access** is what a customer gets under one slug (`pro`). Plans and offers grant it. Every plan with a slug has its own access from the moment it is prepared, wearing the plan's slug: a plan still waiting in To sign (`PENDING`) has it already, `list_accesses` shows it with the plan, and `prepare_offer` takes its slug as `access`.
- An **offer** sells an access once: `LIFETIME`, or a `PASS` of some days. The server's tools spell kinds and states in upper case (`LIFETIME`, `PREPARED`), the merchant's API in lower case (`lifetime`, `active`): the same values.
- A **sale** is a paid purchase of an offer, by one customer.
- `check_access` on the slug answers for both: `source` says `subscription` or `purchase`.
- **Passes stack**: a pass bought while another of the same access runs starts at its end, so `access_until` is the stacked end. A customer with lifetime access cannot buy a pass or another lifetime of it (`lifetime_already_held`). A customer is named by `external_id`, or by `email` alone when the merchant knows them by email only: ask `check_access` with the same name.

## Preparing an offer

`prepare_offer` fills an offer in. It sells nothing: it waits as `PREPARED` until the Owner or an Admin opens the result's `review_url` and activates it in the dashboard. The merchant's server does not see it either until then: the API key's routes leave prepared offers out.

1. **Ask, never guess**: the project (on a connection to the whole organization), the name, the price, the token, the kind (lifetime, or a pass and how many days), and which access it grants. Optional: a description, and whether it stops selling when the plans of its access stop (`stops_with_plans`).
2. **The access** is one of three, and never a slug you make up:
   - an existing one, by its slug or an alias from `list_accesses` (`access`);
   - a new one, by the name the merchant gives (`new_access_name`), whose slug Mesub derives;
   - neither: a new access named after the offer.
   To sell a plan once, `access` is the plan's slug: the plan's own access wears it.
3. **Read first**: `get_project` shows `usage.offers` and `usage.purchases` against the tier's caps; `list_offers` shows the names in use (a name is refused while another offer that is not archived has it).
4. **The token** is SOL, USDC, USDT or PYUSD, by its symbol. Another mint: the merchant creates the offer in the dashboard. The price is a decimal string as a person writes it (`"49.99"`), never the smallest unit, never 0.
5. **`prepare_offer`, once.** Say before calling that it needs the Owner's or an Admin's role: a Member's agent is refused (`role_required`).
6. **Show what came back**, from the result and not from your request: the project, the name, the price as its display value, the kind and days, the access. Give `review_url`. Say it is prepared and waits for the Owner or an Admin to activate it: never "on sale", "live" or "created".
7. **Say where it pays**: the organization wallet as it stands at activation, even when the plan of the same access pays a wallet of its own list. No tool changes that. Activation needs that wallet to hold an account for the offer's token (SOL needs none): without one it is refused (`receiver_account_missing`), and the dashboard opens it, the wallet paying its rent once.

What no tool chooses: where an offer pays, its slug, a mint off the list. No tool activates, edits, archives or deletes an offer, puts a stopped or archived one on sale again, or makes a checkout link: the dashboard does, by the Owner or an Admin, and the merchant's own server with its API key (`mesub-sell-access`). A prepared offer nobody activated is deleted there (it frees its place); an active or sold one is only archived, its buyers keeping their access, and can be put on sale again with the same payout. While nobody paid an offer and no payment of it is on its way, the merchant may move it to another access (the dashboard, or `PATCH /v1/offers/{id}` with `access`); once sold it keeps its access (`offer_access_fixed`), and merging the accesses is the way.

A prepared offer holds one of the tier's offer places, and keeps it once activated, until it is deleted or archived, like a prepared plan holds a plan place. In a later conversation, a prepared offer carries `prepared_by` and its `review_url` in `list_offers`: give that link back, never prepare it again.

## Selling a new plan once too

The order, every time: ask the plan's questions and this one together, before `prepare_plan`; call `prepare_offer` after it. Ask once whether the merchant also wants to sell the plan once: a lifetime access, or passes. At most two passes and a lifetime, from the plan's period:

| Plan period | What can be sold once |
|---|---|
| 1 day | a 1 day pass, a 7 day pass, lifetime |
| 7 days | a 7 day pass, a 30 day pass, lifetime |
| 30 days | a 30 day pass, a 365 day pass, lifetime |
| 365 days | a 365 day pass, lifetime |
| any other whole number of days | a pass of one period, lifetime |
| not a whole number of days | lifetime only |

Once `prepare_plan` answered, prepare each one the merchant wants with `prepare_offer`, `access` set to the `slug` its result carries (the plan's own access exists already, before signing), each at a price the merchant gives. The offer sits in that access: grouping them is not needed. Renamed before signing, the plan takes its access's slug along, the offers with it: give the merchant the slug again once it is signed (`list_plans`). Mesub never prices lifetime access, and neither do you; for a pass, the plan's price times the periods it holds is a suggestion to show, not to send.

Before preparing, say what a sale does beside the plan:

- **Bought access outlives the plan.** A plan's end date ends its subscriptions, not purchases: a lifetime buyer keeps access after the end, and a pass runs its days. The offer stops selling once no plan of its access is open (`stops_with_plans`, true by default). Say it before preparing a lifetime on a plan with an end.
- **Lifetime bars subscribing.** A customer with lifetime access is refused a plan of that access and the same offer again.
- **On Free, this offer fills the only offer place**, prepared or active.

**Say the tier's caps before asking which ones.** Counted apart from plans and subscribers, prepared offers included:

| Tier | Offers (active and prepared) | Paid purchases, in all |
|---|---|---|
| Free | 1 | 30 |
| Dev | 3 | 150 |
| Business | no limit | no limit |

On Free, say it plainly: only one fits, and 30 paid purchases in all, not a month; past them a checkout link is refused (`purchase_cap_reached`). Dev holds three offers and 150 purchases. Moving up is the merchant's, in the dashboard. `offer_cap_reached`: nothing was prepared; relay it, the merchant archives an offer, deletes a prepared one, or moves up.

## Sales

- **`list_sales`**: the paid purchases, newest first, a page at a time (`has_more`, then `starting_after`). Filter by `offer_id` or a customer's `external_id`. Each row: the offer, the access slug, `external_id` (null when the checkout named nobody), the wallet that paid, `amount_paid_display`, `amount_refunded_display`, the transaction, `paid_at`. Open and expired purchases are not sales; a purchase is never cancelled. No email, ever.
- **Totals** are not in `list_sales`. `get_overview` carries `sales`: `current` (`count`, `amount_usd`, `unpriced`, `by_token` with each token's `amount_display`) and `previous` (`count`, `amount_usd`) for the window before. `sales` null: the API does not serve it yet. `unpriced` above zero: the dollar sum is partial. Quote the figures; never add rows of `list_sales` up yourself.
- **No calendar month.** `get_overview`'s window is 7, 30 or 90 whole days in UTC, today included; `list_sales` has no date filter. Asked for "this month", quote the 30 days and say it is that window, not the calendar month.
- **Which projects.** Without `project`, on a connection to the whole organization, `sales` is one total over every project it reaches, not split by project: pass `project` for one. With `plan_id`, only the offers of that plan's access count.
- **"Sold" may mean both.** A merchant with plans may mean their subscriptions too: give `collected` and `sales` apart, never summed.

## Whether a buyer has access

`check_access` takes the slug as `plan`: the access slug, an alias, or a plan's slug. It is optional: left out, the answer lists every plan and access the customer has. The answer's `source` is `subscription` or `purchase` (null without access), and `access_until` is a pass's end, null for a lifetime. A purchase belongs to the customer it names, by `external_id` or email, never to the wallet that paid: asked by wallet, `check_access` finds no purchase. A buyer with no access: `list_sales` with their `external_id` shows whether a sale exists under the id the app sends. Found only under another id: the gate cannot see it, say so.

"Did they pay?" is not "do they have access": a cancelled subscriber keeps access with no payment due, and a pass can have run out after a payment. Read the payments themselves: `get_subscription` (each charge) or `list_sales`. Nothing found under one id is not "did not pay": try the code's id, the bare name, the email.

## Grouping plans and offers in one access

The agent prepares a change, the merchant applies it. `prepare_access_change` takes one of three kinds: `merge`, `take_out` (a plan leaves an access) or `rename`. It moves nothing: the change waits `PENDING` until the Owner or an Admin applies or dismisses it on the dashboard's **Access** page, from the result's `review_url`. No tool applies or dismisses one. Creating an access stays in the dashboard.

**When to suggest it.** Several plans or offers that should open the same thing: a monthly and a yearly plan of the same tier, a lifetime sold beside them. Grouped, the merchant's server checks one slug instead of one per plan. Read `list_accesses` first: it shows which plans and offers each access holds. An offer prepared with `access` the plan's slug is in the plan's access already: nothing to group, say so.

**What it changes, said before they do it:**

- Put a plan in an access (in practice, merge the plan's access into the other): every subscriber of that plan answers to the access's slug at once.
- A merge has a direction: one access is kept, the other merged into it. The kept one keeps its slug and its name; the merged one leaves the lists, its plans and offers move over, and its slug stays as an alias of the kept one (`aliases`), so code that checks it keeps working, and whoever held either holds both. To keep a plan's slug, keep the plan's access and merge the other into it: for "Pro" and a lifetime sold in an access of its own, merge the offer's access into the plan's. Buyers holding an access do not stop a merge.
- A plan can be taken out again, except the one whose slug the access wears (`fixed_reason` `gives_slug`). Buyers holding the access do not stop it: they keep the access and lose only the plan's slug. Taken out, its subscribers keep the plan's own slug and lose only what the grouping gave them. Taking a plan out never stops an offer.
- Nobody sets or chooses a slug, the merchant included: Mesub derives it from the name. Renaming an access changes its name, never its slug. The one move: a plan waiting in To sign, renamed before signing, takes its own access's slug along while no customer holds it. `slug_fixed` true means a customer holds it: from then on it never changes.

**Preparing it, step by step:**

1. **`list_accesses`** for the ids: each access's `id`, and its plans' `id`, `fixed` and `fixed_reason`. Never make an id up.
2. **Explain and ask.** Say what applying it changes, from the rules above: on a merge which slug is kept (the target's, `access_id`) and that the other access's slug and aliases answer for it as aliases; on a take-out that its subscribers keep the plan's own slug and lose the access's; on a rename that the slug stays. Prepare it only on the merchant's yes.
3. **Never prepare what cannot apply**: a plan `fixed` (the one giving the access its slug, `gives_slug`) cannot be taken out, and an access never merges into itself.
4. **Call once**: `kind`, `access_id`, and `from_access_id` (merge), `plan_id` (take-out) or `new_name` (rename, the name the merchant gave). On a connection to the whole organization, `project` too.
5. **Show what came back**, from the result: the change in its words, `preview` (who gains or loses which slug, counts of subscribers and buyers), and `review_url`. Say nothing changed yet. A result unlike the request is `prepared_access_change_mismatch`: no link, tell the merchant to dismiss it.
6. **Later, `list_access_changes`**: `PENDING` still waits; `STALE` no longer applies (the accesses moved since), with its `reason` in words and `stale_code`, and waits for the merchant to dismiss it; gone from the list means applied or dismissed, which `list_accesses` tells apart. Never prepare the same change again while one waits.

| `stale_code` | What happened | What to say or do |
|---|---|---|
| `merged_elsewhere` | The access, or the one to merge in, was merged since | `list_accesses` for where it went; prepare again against the kept access, on a yes |
| `plan_gone` | The plan to take out is no longer in the access | Nothing to take out: `list_accesses` shows where it is |
| `slug_given` | The access wears the plan's slug: the plan stays | Cannot apply. To part them, merge the other way or leave it |
| `buyers_hold_slug` | Only on a change gone stale before Mesub let a plan leave while buyers hold the access | It would apply now: prepare it again, on the merchant's yes, and they dismiss the stale one |
| `slug_taken` | The slug the plan would take back answers for another access, or names another plan or access | Cannot apply as is: show `reason`, the merchant decides in the dashboard |
| `other` or null | Another rule, or a change gone stale before codes | Relay `reason` as it is |

In every case the merchant dismisses the STALE change from its review page; a server without `stale_code` gives the `reason` only.

**"I want the slug `premium`."** Say plainly that a slug cannot be chosen or changed, by the agent or the merchant. What the dashboard does: a new access the Owner or an Admin creates on the Access page (no tool creates one) gets a slug Mesub derives from its name, `premium` for "Premium" when no plan or access of the project uses it, else with a suffix (`premium-2`). Merging the current access into it (a merge the agent may prepare, the new access as `access_id`) keeps the new access's slug, and the current slug stays as an alias, so the old code keeps working. Say that `premium` is not guaranteed, and read `list_accesses` after for the slug it got.

Tell the merchant which slug their code should check afterwards, and that it is their code's change, not the server's.
