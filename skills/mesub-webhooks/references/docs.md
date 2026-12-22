# Where the docs are

This skill holds what a webhook handler needs. The docs hold the rest, and they are the reference when the two disagree: the skill is written from them and may be a version behind.

| Page | Read it for |
|---|---|
| [Webhooks](https://docs.mesub.io/docs/webhooks) | The guide, written for a person: setting the endpoint up in the dashboard, the handler, testing |
| [Webhook events](https://docs.mesub.io/reference/webhooks/overview) | The request, its three headers, how it is signed, and one page per event with a full payload |
| [subscription.renewal_upcoming](https://docs.mesub.io/reference/webhooks/subscription-renewal-upcoming) | A full payload of that event |
| [test](https://docs.mesub.io/reference/webhooks/test) | A full payload of a test delivery |
| [Free trials](https://docs.mesub.io/docs/free-trials) | What each trial event means, and how to count trials |
| [Stop a customer](https://docs.mesub.io/docs/stop-a-customer) | What a stop and a return send, and why `subscription.stopped` can come twice |
| [Test your integration](https://docs.mesub.io/docs/testing) | Everything else the fake of `@mesub/node/testing` does |

- **The installed package decides what compiles.** Before using an event name, a field or an option, search the `.d.ts` files of `node_modules/@mesub/node/dist` and `node_modules/@mesub/node/README.md`. Never write a call from memory.
- `@mesub/node` (0.1.0 to 0.1.7) types every event the docs list, the `test` flag and `sequence` included.
- `subscription.access_granted` and `subscription.access_revoked` are sent, on every project, to an endpoint that selected them: `references/events.md`, "Order and access". If the docs page still says they are not sent yet, it is behind: they are.
- If a docs page cannot be reached, say so and work from the installed package. Do not guess what the page said.
- When you finish, give the user the Webhooks link, so they can check the work against it.

## Where the package comes from

`@mesub/node` is on the public npm registry, under that exact name: `npm install @mesub/node` with the project's own package manager, in `dependencies`. When it is missing, tell the user that and install it only on their yes. If the registry answers that it does not exist, check the name and stop: never install a package with a similar name, a tarball or a folder of unknown origin, and never copy the SDK's source into the project.
