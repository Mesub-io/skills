// A checkout link for the signed-in user, made on the server. Copy to a server-only module.
// If the installed @mesub/node has a method for checkouts (read its README), use it instead.
const BASE_URL = process.env.MESUB_BASE_URL ?? 'https://api.mesub.io';

export class CheckoutRefused extends Error {
    constructor(
        readonly status: number,
        readonly code: string,
        readonly retryable: boolean,
    ) {
        super(`Mesub refused the checkout: ${code}`);
    }
}

export interface Buyer {
    externalId: string; // from the verified session, never from the request
    email?: string;
}

// Answers the URL of the checkout page. Asked again for the same buyer and URLs,
// Mesub hands back their open purchase rather than a new one.
export async function checkoutUrl(offerId: string, buyer: Buyer, urls: { success: string; cancel: string }) {
    const response = await fetch(`${BASE_URL}/v1/offers/${encodeURIComponent(offerId)}/checkouts`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${process.env.MESUB_API_KEY}`,
            'Content-Type': 'application/json',
            'Mesub-Version': '2026-10-02',
        },
        body: JSON.stringify({
            external_id: buyer.externalId,
            ...(buyer.email && { email: buyer.email }),
            success_url: urls.success,
            cancel_url: urls.cancel,
        }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new CheckoutRefused(response.status, body.code ?? 'unknown', body.retryable === true);
    // `url`: the checkout page, as the docs name it. ADAPT if the installed SDK or the API reference says otherwise.
    return body.url as string;
}

// Express: the buy button posts here, signed in.
// ADAPT: `currentUser` is the app's own way of reading the verified session.
//
// app.post('/buy/:offer', async (req, res) => {
//     const user = currentUser(req);
//     if (!user) return res.status(401).json({ reason: 'unauthenticated' });
//     const offerId = OFFERS[req.params.offer]; // a list written in code, never the request's text
//     if (!offerId) return res.status(404).end();
//     const url = await checkoutUrl(offerId, { externalId: user.id, email: user.email }, {
//         success: 'https://example.com/thanks',
//         cancel: 'https://example.com/pricing',
//     });
//     res.redirect(303, url);
// });
//
// Next.js, app/buy/[offer]/route.ts: the same body in `export async function POST(request, { params })`,
// ending with `return Response.redirect(url, 303)`.
//
// const OFFERS: Record<string, string> = { lifetime: 'ADAPT: the offer id from the dashboard' };
