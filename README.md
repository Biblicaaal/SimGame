# Elsewhere

A text-based life and financial simulator. Wake up in a place you choose or roll a new start. Write what you want to attempt, take local work, meet people, and decide how to spend the next hour or the next decade.

## Play locally

Use Node.js 22 or newer. There are no application dependencies to install.

```sh
node preview.mjs
```

Open [Elsewhere on this computer](http://127.0.0.1:4173). **New life** changes your name, age, background, starting cash and location. Choose **Offline** explicitly for an immediate rules-based session. **Settings** lets you choose a narrator and save a life to one of three slots.

For free-form hosted play, create a [free OpenRouter key](https://openrouter.ai/keys). Put it in the server environment as `OPENROUTER_API_KEY`. You can also put the assignment in a local, untracked `.env` file and run the following command.

```sh
node --env-file=.env preview.mjs
```

Run the server in a terminal with outbound network access. If the game reports blocked network access, the server process needs permission to contact the provider. A truncated response means the model ran out of output space. The game rejects incomplete turns. The [OpenRouter response budget](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens) can include reasoning tokens, so the narrator requests a larger allowance and disables optional reasoning.

Select **OpenRouter** in Settings and use `openrouter/free`. Test the connection and save the narrator. Never place credentials in dist/, saved lives, chat messages, source control or the browser. Reconnect by restarting the server after changing the environment. The game does not silently switch an AI player to offline actions.

### Model choices

- [OpenRouter](https://openrouter.ai/docs/guides/routing/routers/free-router) is the default. The server accepts the free router or a catalog identifier ending in `:free`. The [free model guide](https://openrouter.ai/collections/free-models/) lists 20 requests per minute and 50 per day on the no-purchase tier, with failed requests counting. See [authentication](https://openrouter.ai/docs/api/reference/authentication) and [terms](https://openrouter.ai/terms). Availability varies.
- [Ollama](https://docs.ollama.com/openai) uses your own running local server. Install a model separately and choose its exact installed tag. The default is `llama3.2:3b`. Small models may have trouble following a structured contract. The game checks the installed list, disallows cloud tags and does not download models. The [local API](https://docs.ollama.com/api/authentication) requires no provider key.
- [Openference](https://openference.com/free-ai-api) supports an optional streaming DeepSeek promotion using `OPENFERENCE_API_KEY`. Its guide lists an eligible plan or at least $1 in account credit and a promotional end date of January 31, 2027. This route is unsuitable if you need a guaranteed no-deposit option.
- Offline is a limited deterministic keyword engine. Mock is a small set of scripted provider fixtures for testing. Neither provides open-ended language understanding.

Provider documentation reviewed December 12, 2026. No paid fallback is configured. Hosted narration sends the current intention, character information and selected fictional records to the chosen provider. The local server holds credentials and binds only to the loopback interface. Keep it private.

## First session

- **Overview** displays the latest scene. Enter sends an intention and Shift+Enter makes a line break. In an AI mode, typed actions and story suggestions go to the narrator first. Management forms operate directly on accounts and schedules and require no inference.
- **World** shows the settlement reference and routes. **Inventory** offers actions for food, water and shelter. **Relationships** stores contacts, history and ties.
- **Career** supports custom occupations. Apply, interview, negotiate and accept. Work manually or turn on weekday shifts in **Calendar**. Missing shifts can cost a job.
- **Businesses** lets you start or acquire a company. Transfer working capital to it, buy supplies and open for customers. Hire and delegate for daily operations. Weekly draws can move surplus to your wallet. Running out of cash can suspend production even when a company owns expensive equipment.
- **Finances** includes separate accounts, credit, exchange, a monthly budget, reports and a CSV ledger. **Properties** supports housing, upkeep and rental income. **Investments** tracks a fictional market index.
- **Calendar** advances time on demand. The daily care routine consumes supplies or cash. The work routine runs during daily care. Payroll and bills continue at dawn. Interruptions appear as alerts. Check your health before a long skip.
- **Journal** searches action and dialogue history. **Settings** holds save, recovery, export and import controls. Browser data is specific to an origin. Use JSON export before moving between computers or addresses.

## Project

Run `node --test tests/*.test.mjs` for the automated suite. See [TESTING.md](TESTING.md) for optional browser checks. The code in dist/ is the source and runs without a build step. See [ARCHITECTURE.md](ARCHITECTURE.md), [PROGRESS.md](PROGRESS.md), [KNOWN_ISSUES.md](KNOWN_ISSUES.md), [the design directive](DEVELOPMENT_DIRECTIVE.md) and [GeoNames attribution](CREDITS.md).
