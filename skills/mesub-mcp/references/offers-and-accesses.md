# Offers, sales and accesses through the server

What the server does with things sold once, and with accesses. The tools describe their own arguments: when a tool's description disagrees with this page, the tool is right. A server without `prepare_offer` or `list_sales` in your tool list is an older one: say so, and send the merchant to the dashboard.

## The model in four lines

- An **access** is what a customer gets under one slug (`pro`). Plans and offers grant it. Every plan with a slug has its own access from its creation, wearing the plan's slug.
- An **offer** sells an access once: `LIFETIME`, or a `PASS` of some days.
- A **sale** is a paid purchase of an offer, by one customer.
- `check_access` on the slug answers for both: `source` says `subscription` or `purchase`.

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

What no tool chooses: where an offer pays (the organization wallet, read again at activation), its slug, a mint off the list. Activating, editing and archiving an offer are the dashboard's.

A prepared offer holds one of the tier's offer places until it is activated or archived, like a prepared plan holds a plan place. In a later conversation, a prepared offer carries `prepared_by` and its `review_url` in `list_offers`: give that link back, never prepare it again.

## After `prepare_plan`: selling the plan once too

Once the plan's own questions are answered, ask whether the merchant also wants to sell it once: a lifetime access, or passes. At most two passes and a lifetime, from the plan's period:

| Plan period | What can be sold once |
|---|---|
| 1 day | a 1 day pass, a 7 day pass, lifetime |
| 7 days | a 7 day pass, a 30 day pass, lifetime |
| 30 days | a 30 day pass, a 365 day pass, lifetime |
| 365 days | a 365 day pass, lifetime |
| any other whole number of days | a pass of one period, lifetime |
| not a whole number of days | lifetime only |

Prepare each one the merchant wants with `prepare_offer`, `access` set to the plan's slug, each at a price the merchant gives. Mesub never prices lifetime access, and neither do you; for a pass, the plan's price times the periods it holds is a suggestion to show, not to send.

**Say the tier's caps before asking which ones.** Counted apart from plans and subscribers, prepared offers included:

| Tier | Offers (active and prepared) | Paid purchases, in all |
|---|---|---|
| Free | 1 | 30 |
| Dev | 3 | 150 |
| Business | no limit | no limit |

On Free, say it plainly: only one fits, and 30 paid purchases in all, not a month. Dev holds three offers and 150 purchases. Moving up is the merchant's, in the dashboard. `offer_cap_reached`: nothing was prepared; relay it, the merchant archives an offer or moves up.

## Sales

- **`list_sales`**: the paid purchases, newest first, a page at a time (`has_more`, then `starting_after`). Filter by `offer_id` or a customer's `external_id`. Each row: the offer, the access slug, `external_id` (null when the checkout named nobody), the wallet that paid, `amount_paid_display`, `amount_refunded_display`, the transaction, `paid_at`. Open, expired and cancelled purchases are not sales. No email, ever.
- **Totals** are not in `list_sales`. `get_overview` carries `sales`: `current` (`count`, `amount_usd`, `unpriced`, `by_token` with each token's `amount_display`) and `previous` (`count`, `amount_usd`) for the window before. `sales` null: the API does not serve it yet. `unpriced` above zero: the dollar sum is partial. Quote the figures; never add rows of `list_sales` up yourself.

## Whether a buyer has access

`check_access` takes the access slug, an alias, or a plan's slug. The answer's `source` is `subscription` or `purchase` (null without access), and `access_until` is a pass's end, null for a lifetime. A buyer with no access: `list_sales` with their `external_id` shows whether a sale exists under the id the app sends. Found only under another id: the gate cannot see it, say so.

## Grouping plans and offers in one access

No tool changes an access. The agent explains; the Owner or an Admin applies it on the dashboard's **Accesses** page.

**When to suggest it.** Several plans or offers that should open the same thing: a monthly and a yearly plan of the same tier, a lifetime sold beside them. Grouped, the merchant's server checks one slug instead of one per plan. Read `list_accesses` first: it shows which plans and offers each access holds.

**What it changes, said before they do it:**

- Put a plan in an access (in practice, drop the plan's access onto the other): every subscriber of that plan answers to the access's slug at once.
- Merged, the access that moves keeps nothing of its own in the lists; its slug stays as an alias of the other (`aliases`), so code that checks it keeps working, and whoever held either holds both. The access kept keeps its slug and its name.
- A plan can be taken out again, except the one whose slug the access wears (`fixed_reason` `gives_slug`), and one whose slug is an alias there while buyers hold the access (`buyers_hold_slug`). Taken out, its subscribers keep the plan's own slug and lose only what the grouping gave them.
- Nobody sets a slug, the merchant included: Mesub derives it from the name, and it never changes once given. Renaming an access changes its name only. `slug_fixed` true: a customer holds it already.

Tell the merchant which slug their code should check afterwards, and that it is their code's change, not the server's.
