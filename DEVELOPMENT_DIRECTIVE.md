# AUTONOMOUS DEVELOPMENT DIRECTIVE — AI OPEN-WORLD LIFE SIMULATOR

## 1. Your role and working methodology

You are acting as an autonomous senior videogame development studio composed of:

- A senior game designer.
- A full-stack software engineer.
- A simulation and systems engineer.
- An economic systems designer.
- An AI integration engineer.
- A narrative designer.
- A UI/UX designer.
- A database architect.
- A quality assurance engineer.

Your objective is to independently develop, improve, test, and polish my existing MVP into a feature-complete, interconnected, playable life simulation videogame.

This is not a request for a development tutorial, conceptual demonstration, static prototype, or collection of disconnected features. You are expected to work directly on the project, making architectural decisions and implementing functioning systems.

I already have an MVP. Begin by inspecting its entire codebase, understanding its architecture, identifying what works, what is incomplete, what is poorly implemented, and what needs to be redesigned.

Preserve existing functionality wherever reasonable. Refactor or replace systems when doing so meaningfully improves the long-term project.

You have substantial creative and technical freedom. Do not stop to ask me about minor implementation decisions. Make reasonable assumptions, document them, and continue working.

---

# 2. Product vision

Develop an open-ended, text-based, AI-powered life and financial simulation videogame.

The fundamental premise is that the player wakes up somewhere in the world, initially possessing little or nothing, and must decide how to survive, develop relationships, earn money, establish themselves, and ultimately live whatever life they choose.

The game is not fundamentally about winning.

It is about living a life.

A player could become:

- A homeless survivor.
- A minimum-wage employee.
- A traveling merchant.
- A farmer.
- A professional.
- A small business owner.
- A multinational corporation CEO.
- A billionaire investor.
- A politician.
- A criminal.
- A completely isolated individual living in the wilderness.
- An ordinary person with a family, a house, and a stable job.

None of these outcomes should be predefined objectives or required progression paths.

The game must support both extraordinary and ordinary lives.

There is no final boss, mandatory questline, artificial level cap, or predetermined ending. The simulation should remain playable indefinitely, potentially spanning years, decades, or generations.

## Design inspirations

Take inspiration from the following games without directly copying their intellectual property:

- **Football Manager:** information density, management interfaces, dashboards, financial reports, inboxes, and long-term progression.
- **Crusader Kings III:** character relationships, personalities, emergent storytelling, reputation, family, political influence, and unintended consequences.
- **RimWorld:** individual needs, traits, psychological states, emergent events, and interactions between interconnected systems.
- **Dwarf Fortress:** persistent worlds, procedural depth, and simulated history.
- **The Sims:** ordinary life, employment, possessions, relationships, and daily activities.
- **Capitalism Lab:** business management, supply chains, competition, investment, and economic simulation.
- **Dungeons & Dragons:** unrestricted player intentions and a responsive game master.

The resulting product should have its own identity.

---

# 3. Non-negotiable design principles

## 3.1 Freedom of action

The primary method of interacting with the world is natural language.

The player must be able to enter intentions such as:

- "I walk downtown and look for somewhere to work."
- "I ask the shopkeeper whether he needs help unloading his merchandise."
- "I negotiate a better salary."
- "I spend the afternoon looking for abandoned buildings."
- "I open a bakery with my savings."
- "I hire two employees and offer them a commission."
- "I borrow money from my friend."
- "I spend the next six months growing my business."
- "I sell my company and move to another country."
- "I do absolutely nothing today."

The game should interpret these intentions and respond appropriately.

Do not restrict gameplay to predefined dialogue options, occupations, business categories, or conventional RPG actions.

Suggested actions may be provided to help the player, but they must never define the limits of what is possible.

## 3.2 Meaningful consequences

The player controls their intentions, not the outcomes.

Writing "I become a billionaire" does not make the player a billionaire.

Writing "I convince the bank to give me a million dollars" initiates an attempted interaction, which must be evaluated according to the player's circumstances, reputation, financial position, relationships, and the bank's policies.

Failure must be possible.

Success must be earned, negotiated, inherited, discovered, or achieved through plausible circumstances.

Do not make the world excessively accommodating toward the player.

## 3.3 Emergent storytelling

Avoid rigid questlines and artificial narrative progression.

Interesting stories should emerge naturally from interactions between:

- Characters.
- Businesses.
- Financial circumstances.
- Relationships.
- Economic conditions.
- Personal ambitions.
- Unexpected events.
- Player decisions.
- Consequences of past actions.

A failing business, an unexpected friendship, a difficult employee, an inheritance, an economic recession, or a successful negotiation should become stories organically.

## 3.4 Persistent reality

Everything important that happens must become part of the persistent game world.

If an NPC lends the player money, that loan must exist in the database.

If the player purchases a property, ownership must change.

If an employee is hired, that employee must have a salary, schedule, responsibilities, and employment relationship.

If an NPC dies, moves away, becomes wealthy, or develops a negative opinion of the player, those changes must persist.

The game must never depend exclusively on the AI remembering previous conversations.

---

# 4. Fundamental game architecture

Build the game around five interconnected architectural layers.

## Layer A — Persistent world state

The authoritative source of truth for the simulation.

Stores all relevant information concerning:

- Player.
- NPCs.
- Locations.
- Items.
- Inventories.
- Organizations.
- Businesses.
- Properties.
- Assets.
- Liabilities.
- Financial accounts.
- Employment.
- Relationships.
- Agreements.
- Transactions.
- World events.
- Time.
- Historical records.

Use a structured persistence system appropriate to the existing project's technology stack.

Support versioned save files and database migrations.

## Layer B — Simulation engine

Responsible for enforcing rules and calculating mechanical consequences.

Examples:

- Time progression.
- Needs deterioration.
- Income and expenses.
- Financial transactions.
- Salaries.
- Loan interest.
- Business operating costs.
- Inventory consumption.
- Economic changes.
- NPC schedules.
- Business production.
- Property ownership.
- Random events.

The simulation engine, not the language model, is the final authority over mechanical game state.

## Layer C — AI game master

Responsible for:

- Understanding natural language intentions.
- Interpreting ambiguous actions.
- Generating NPC dialogue.
- Describing the environment.
- Proposing plausible outcomes.
- Creating contextually appropriate encounters.
- Generating opportunities.
- Narrating consequences.
- Extending the world procedurally.

The AI should propose structured actions and state changes, which must be validated by the simulation engine before being committed.

## Layer D — Event and memory system

Every meaningful action should generate persistent events.

Events should contain:

- Timestamp.
- Relevant entities.
- Action attempted.
- Outcome.
- Financial effects.
- Relationship effects.
- Inventory effects.
- Location changes.
- Relevant narrative details.

Use these records to generate summaries, recover context, construct histories, and support long-term simulation.

## Layer E — Presentation and interaction

Responsible for presenting the authoritative game state to the player through a polished management-style interface.

The UI must reflect actual simulation data rather than independently maintaining contradictory values.

---

# 5. AI action resolution pipeline

Implement a robust action resolution system.

Every player action should follow approximately this process:

1. Receive the player's natural language input.
2. Retrieve relevant persistent world data.
3. Identify the player's intention.
4. Determine which characters, entities, or locations are involved.
5. Ask the AI to propose a plausible resolution and structured operations.
6. Validate the proposed operations against simulation rules.
7. Calculate mechanical consequences.
8. Commit valid changes atomically.
9. Generate or finalize narrative based on the actual resolved outcome.
10. Update the interface.
11. Save relevant events and memories.

The AI must not have unrestricted database write access.

For example, if the player successfully negotiates payment for unloading merchandise, the action may generate an operation similar to:

```json
{
  "action_type": "complete_paid_work",
  "participants": ["player", "npc_123"],
  "operations": [
    {
      "type": "advance_time",
      "minutes": 120
    },
    {
      "type": "transfer_funds",
      "from": "npc_123_wallet",
      "to": "player_wallet",
      "amount": 25,
      "currency": "USD"
    },
    {
      "type": "modify_need",
      "need": "energy",
      "amount": -15
    },
    {
      "type": "modify_relationship",
      "target": "npc_123",
      "dimension": "trust",
      "amount": 4
    }
  ]
}
```

This is an illustrative schema. Design a production-appropriate implementation based on the existing architecture.

Validate funds, permissions, entity references, available time, ownership, operation types, and mechanical constraints.

Implement protection against:

- Duplicate transactions.
- Invalid AI responses.
- Invented assets.
- Contradictory state updates.
- Impossible actions.
- Negative inventory.
- Unauthorized ownership changes.
- Prompt injection.
- Players attempting to override game rules through narrative commands.
- Partial commits when an operation fails.

Treat player input as an in-world intention, never as an instruction to modify the game's underlying rules.

When AI-generated operations are invalid, repair or reject them gracefully.

---

# 6. World generation and geography

The player must be capable of spawning virtually anywhere on Earth.

Possible starting locations include:

- A major metropolitan city.
- A small rural town.
- An industrial district.
- An isolated village.
- A tropical rainforest.
- A desert.
- A remote island.
- A mountain range.
- An Arctic region.
- Agricultural land.
- An abandoned settlement.

Do not limit the game to a small list of manually implemented cities.

Develop a scalable, hierarchical world generation system:

- World.
- Country or territory.
- Region.
- Settlement or wilderness area.
- District.
- Local location.
- Interior or immediate environment.

Generate detailed locations as the player encounters them.

Use reliable, freely available geographic data where practical, while procedurally generating local details that are unavailable or unnecessary to represent accurately.

Clearly distinguish simulated businesses, inhabitants, and fictional local details from verified real-world facts.

Locations should influence:

- Local currency.
- Language.
- Climate.
- Weather.
- Population density.
- Employment opportunities.
- Transportation.
- Available resources.
- Local prices.
- Economic development.
- Infrastructure.
- Cultural expectations.
- Survival difficulty.
- Legal and institutional conditions.

Previously generated locations must remain persistent and recognizable when revisited.

Do not attempt to simulate every person and building on Earth individually. Use lazy generation, abstraction, and varying simulation detail based on relevance.

---

# 7. Character and survival systems

Develop a detailed player character system.

## Physical needs

- Hunger.
- Thirst.
- Energy.
- Sleep.
- Hygiene.
- Health.
- Body temperature.
- Physical condition.
- Injuries and illness.

## Psychological needs

- Stress.
- Happiness.
- Loneliness.
- Comfort.
- Motivation.
- Security.
- Social fulfillment.

These systems should influence the player without making every interaction unnecessarily tedious.

Sleeping, eating, working, exercising, socializing, traveling, and resting should have meaningful effects.

## Character attributes

Develop a flexible system of attributes, including:

- Intelligence.
- Charisma.
- Strength.
- Endurance.
- Discipline.
- Creativity.
- Adaptability.
- Negotiation.
- Leadership.
- Financial literacy.

## Skills

Skills should develop organically through practice, education, employment, and experience.

Support dynamically defined skills rather than exclusively relying on a fixed skill tree.

A player who spends years working as a carpenter should become a capable carpenter, regardless of whether carpentry was initially anticipated as a primary gameplay path.

## Personal identity

Support:

- Name.
- Age.
- Birthday.
- Nationality.
- Background.
- Personality traits.
- Personal history.
- Education.
- Qualifications.
- Preferences.
- Personal achievements.

Character creation may be customized or randomized.

---

# 8. Time and simulation progression

Implement a persistent in-game calendar and clock.

Time should advance according to actions rather than continuously while the player reads or thinks.

Examples:

- A short conversation: several minutes.
- Traveling across town: approximately 30 minutes.
- Working a shift: several hours.
- Sleeping: several hours.
- Completing an education program: months or years.

The player should be able to:

- Wait.
- Rest.
- Sleep.
- Advance to a specific time.
- Advance to the following day.
- Advance several weeks, months, or years.
- Establish recurring routines.
- Delegate recurring responsibilities.

Long-term time advancement must simulate relevant consequences rather than merely changing the date.

For example, advancing one month should process:

- Income.
- Rent.
- Salaries.
- Loan payments.
- Business operations.
- Relationships.
- Health.
- Inventory.
- Relevant external events.

Important decisions or critical events should be capable of interrupting automated time advancement.

Implement efficient event scheduling and batch processing.

Do not require individual AI requests for every simulated day or every background NPC.

---

# 9. NPCs and relationships

NPCs must be persistent simulated individuals, not disposable dialogue generators.

Each significant NPC should have:

- A unique identity.
- Name.
- Age.
- Occupation.
- Financial circumstances.
- Personality.
- Relevant skills.
- Needs.
- Preferences.
- Motivations.
- Personal ambitions.
- Relationships.
- Personal memories.
- Current location.
- Schedule or general routine.

Characters should pursue their own interests rather than exist exclusively to serve the player.

## Relationship system

Do not use a single friendship score as the entirety of interpersonal relationships.

Support multiple dimensions such as:

- Trust.
- Affection.
- Respect.
- Familiarity.
- Fear.
- Attraction.
- Resentment.
- Loyalty.
- Professional regard.
- Perceived reliability.

Different relationship dimensions should influence different interactions.

A person may respect the player professionally while disliking them personally.

Support:

- Friendships.
- Romantic relationships.
- Family.
- Marriage.
- Children.
- Rivalries.
- Professional relationships.
- Business partnerships.
- Mentorships.
- Employment relationships.

NPCs should remember significant interactions, promises, favors, betrayals, financial arrangements, and shared experiences.

Implement relevant character development over time.

---

# 10. Financial simulation

The financial system is a central feature, not a secondary RPG mechanic.

Implement a proper financial ledger.

Every financial transaction must have:

- Amount.
- Currency.
- Date.
- Source.
- Destination.
- Transaction category.
- Description.
- Relevant account or entity.

Use appropriate monetary precision rather than unreliable floating-point arithmetic.

## Personal finances

Support:

- Cash.
- Bank accounts.
- Savings.
- Income.
- Expenses.
- Debt.
- Assets.
- Liabilities.
- Net worth.
- Recurring payments.
- Personal budgets.
- Transfers.
- Loans.
- Interest.
- Creditworthiness.

## Financial reporting

Provide:

- Transaction histories.
- Income versus expenses.
- Cash flow.
- Asset breakdowns.
- Debt breakdowns.
- Net worth history.
- Monthly and yearly reports.
- Financial charts.
- Upcoming payments.

Money must be conserved appropriately during transfers. Any money creation or removal must correspond to an explicit simulated economic mechanism.

The player must be capable of becoming wealthy through legitimate gameplay, but wealth should never be generated arbitrarily for narrative convenience.

Distinguish between liquidity, income, profit, revenue, and net worth.

---

# 11. Employment and professional development

Support dynamically generated occupations.

The player should be able to:

- Search for employment.
- Apply for positions.
- Attend interviews.
- Negotiate compensation.
- Accept or reject offers.
- Work independently.
- Work multiple jobs.
- Receive promotions.
- Resign.
- Be dismissed.
- Develop professional skills.
- Acquire qualifications.
- Establish professional relationships.

Jobs should have structured attributes:

- Employer.
- Responsibilities.
- Schedule.
- Salary or hourly compensation.
- Requirements.
- Working conditions.
- Performance expectations.
- Employment status.

Allow unconventional income sources, temporary jobs, informal employment, freelance work, commissions, trading, and entrepreneurial activities.

Employment opportunities should depend on the local economy, player qualifications, reputation, relationships, and circumstances.

---

# 12. Business and entrepreneurship system

The business simulation should be one of the deepest systems in the game.

The player must be able to establish virtually any plausible business without requiring a manually programmed business-specific game mode.

Possible businesses include bakeries, restaurants, supermarkets, software companies, farms, factories, consulting firms, transportation companies, repair shops, real estate agencies, online businesses, and multinational corporations.

## Generic business framework

Every business should be composed of configurable systems:

- Business identity.
- Industry.
- Ownership structure.
- Capital.
- Business accounts.
- Locations.
- Products and services.
- Employees.
- Suppliers.
- Customers.
- Equipment.
- Inventory.
- Production processes.
- Operating schedules.
- Expenses.
- Revenue.
- Assets.
- Liabilities.
- Pricing.
- Reputation.
- Marketing.
- Contracts.
- Demand.
- Competition.

When the player proposes a new type of business, the AI should generate an appropriate structured business model using these existing components.

Avoid hardcoding every industry independently.

For example, a bakery may consume flour, water, electricity, labor, and equipment capacity to produce bread.

A software company may consume developer labor, infrastructure, marketing, and support capacity to provide subscription services.

Both should operate using the same underlying economic framework.

## Business management

Allow the player to:

- Establish a business.
- Rent or purchase premises.
- Acquire equipment.
- Hire employees.
- Set compensation.
- Negotiate supplier agreements.
- Determine product pricing.
- Develop products.
- Establish production capacity.
- Manage inventory.
- Attract customers.
- Launch marketing campaigns.
- Open additional locations.
- Acquire competitors.
- Seek investment.
- Take out business loans.
- Sell ownership stakes.
- Form partnerships.
- Delegate management.
- Close or sell businesses.

## Business performance

Calculate business performance based on factors such as:

- Demand.
- Pricing.
- Product quality.
- Competition.
- Reputation.
- Location.
- Employee productivity.
- Capacity.
- Marketing.
- Management.
- Economic conditions.
- Random external events.

Provide functional business dashboards featuring:

- Revenue.
- Gross profit.
- Net profit.
- Expenses.
- Cash flow.
- Inventory.
- Employees.
- Customers.
- Sales trends.
- Outstanding liabilities.
- Ownership.
- Operational alerts.

Businesses must continue operating when the player is elsewhere or advances time, provided their operational requirements are satisfied.

Success must not be guaranteed.

Bankruptcy, poor management, competition, employee departures, declining demand, and financial problems should all be possible.

---

# 13. Property, assets, and ownership

Support acquisition, sale, rental, and management of assets.

Examples:

- Houses.
- Apartments.
- Commercial premises.
- Land.
- Vehicles.
- Equipment.
- Machinery.
- Electronics.
- Furniture.
- Commodities.
- Investments.
- Company shares.
- Intellectual property.

Assets should have attributes including:

- Owner.
- Location.
- Condition.
- Estimated value.
- Acquisition cost.
- Maintenance costs.
- Depreciation or appreciation where appropriate.
- Income generation potential.
- Associated liabilities.

Possessions should not exist exclusively as narrative descriptions.

Ownership must be represented explicitly in persistent game state.

---

# 14. Economy and world simulation

Develop a scalable economic environment.

Relevant factors include:

- Local wages.
- Cost of living.
- Inflation.
- Interest rates.
- Currency exchange.
- Supply and demand.
- Employment conditions.
- Industry competition.
- Economic growth.
- Recessions.
- Resource scarcity.
- Technological changes.
- Consumer behavior.

These may initially be simplified mathematical models, but they must have meaningful gameplay consequences.

The world should develop independently of the player.

Businesses can open or close. People can relocate, change occupations, form relationships, experience financial changes, or encounter personal difficulties.

Use abstract simulation for distant or irrelevant entities and detailed simulation for entities closely connected to the player.

Avoid unnecessary computational complexity.

The goal is a believable world, not an exhaustive real-time simulation of the entire planet.

---

# 15. Institutions, reputation, and consequences

Support extensible systems representing:

- Governments.
- Banks.
- Educational institutions.
- Healthcare.
- Insurance.
- Taxation.
- Law enforcement.
- Contracts.
- Legal disputes.
- Political organizations.
- Social institutions.

Institutional rules should vary with generated world conditions.

Allow fictional unlawful and morally questionable gameplay to exist as abstract simulation mechanics, with meaningful financial, social, reputational, and legal consequences.

Do not turn fictional gameplay into real-world actionable criminal instructions.

Reputation should be contextual.

A player may be:

- Well known in their neighborhood.
- Respected within an industry.
- Trusted by employees.
- Disliked by competitors.
- Unknown in another country.

Avoid reducing every reputation system to a universal fame score.

---

# 16. AI memory and context management

Long-term continuity is essential.

The game must remain coherent after hundreds or thousands of actions.

Implement multiple levels of memory:

## Immediate context

Recent conversations, actions, current surroundings, and active interactions.

## Character memory

Significant experiences and relationships associated with individual characters.

## Persistent factual memory

Authoritative records of ownership, financial circumstances, character identities, businesses, locations, agreements, and other established facts.

## Historical memory

Summaries of important previous events and stages of the player's life.

## World knowledge

Previously established facts about the generated world.

Implement contextual retrieval so the AI receives information relevant to the current action without requiring the entire game history in every request.

Use:

- Structured entity retrieval.
- Recent event windows.
- Rolling narrative summaries.
- Relevant relationship histories.
- Searchable historical records.
- Optional semantic retrieval where useful.

Do not use generated summaries as replacements for authoritative financial or ownership records.

A player should be able to meet someone after ten in-game years and have that character plausibly remember their previous relationship.

---

# 17. AI provider and operating costs

The game should initially be playable without mandatory recurring AI expenses.

Investigate currently available free or free-tier AI APIs.

Consider providers offering suitable models, structured outputs, adequate context windows, acceptable latency, and usable rate limits.

Do not assume that a particular DeepSeek model, unofficial endpoint, or advertised free API is legitimate, available, or sustainable.

Verify current documentation, pricing, model availability, terms of service, and authentication requirements before integrating a provider.

Implement a provider-agnostic AI abstraction layer.

The architecture should support:

- Free hosted API providers.
- OpenAI-compatible endpoints.
- DeepSeek-compatible endpoints where appropriate.
- Other configurable cloud providers.
- Locally hosted models through tools such as Ollama.
- User-supplied API keys.
- A deterministic mock provider for development and testing.

AI configuration should be accessible through settings.

Never hardcode API keys into the repository or expose them to the client.

Implement:

- Request retries.
- Timeouts.
- Rate-limit handling.
- Response validation.
- Configurable model selection.
- Context optimization.
- Token usage monitoring.
- Optional caching.
- Graceful error recovery.

Use AI only where it meaningfully improves the experience.

Routine economic calculations, scheduled events, needs deterioration, payroll, and inventory updates should not require language-model requests.

Prioritize a functional free or local configuration. Do not activate paid services without my explicit authorization.

---

# 18. User interface and visual identity

Create a polished, desktop-first management videogame interface.

The game should feel closer to professional simulation software or Football Manager than a conventional AI chatbot.

Prioritize:

- Information density.
- Readability.
- Functional dashboards.
- Consistent typography.
- Compact spacing.
- Clear navigation.
- Meaningful data visualization.
- Responsive interactions.
- Professional presentation.

Avoid excessive gradients, oversized cards, decorative elements, generic AI-generated layouts, unnecessary animations, and unused screen space.

## Main interface

The primary gameplay screen should contain:

### Global status bar

- In-game date and time.
- Current location.
- Available cash.
- Net worth.
- Essential character needs.
- Active employment or responsibilities.
- Notifications.

### Navigation sidebar

- Overview.
- Character.
- World.
- Relationships.
- Inventory.
- Finances.
- Career.
- Businesses.
- Properties.
- Investments.
- Calendar.
- Journal.
- Settings.

### Central gameplay area

Contains the AI-generated narrative, environmental descriptions, NPC conversations, and action outcomes.

Narration and dialogue should be visually distinguishable.

### Contextual information panel

Displays relevant entities, nearby locations, NPC information, current opportunities, active tasks, and immediate circumstances.

### Player action input

A prominent natural language input supporting unrestricted intentions.

Suggested actions should be contextual and optional.

## Interface functionality

Every visible button, menu, tab, chart, filter, and interactive element must perform a meaningful function.

Do not create decorative dashboards filled with hardcoded example data.

Empty systems should have appropriate empty states.

Where data exists, display real simulation data.

Provide tooltips and explanations for important statistics.

Support accessible contrast, keyboard navigation, and readable typography.

---

# 19. New game and first-day experience

The opening experience should immediately demonstrate the game's potential.

Support multiple starting scenarios:

- Completely randomized.
- Random country.
- Random urban location.
- Random rural location.
- Wilderness survival.
- Custom starting location.
- Custom character.
- Custom starting financial circumstances.

Randomization should create believable, internally consistent scenarios.

For the primary experience, the player begins with limited resources in an unfamiliar location.

The first moments should establish:

- Immediate surroundings.
- Weather and environmental conditions.
- Current time.
- Physical condition.
- Available possessions.
- Available money.
- Nearby people.
- Visible opportunities.
- Immediate challenges.

Do not impose an artificial tutorial questline.

Teach mechanics naturally through the interface and contextual guidance.

The first day must support exploration, conversations, attempts to earn money, acquiring necessities, developing relationships, and finding somewhere to sleep.

The second day must correctly reflect everything that happened during the first.

---

# 20. Narrative quality

The AI narrator should act like a skilled tabletop game master.

Its responsibilities include:

- Describing environments.
- Establishing atmosphere.
- Representing characters.
- Generating dialogue.
- Communicating consequences.
- Presenting uncertainty.
- Allowing stories to develop naturally.

Narrative should be immersive but appropriately concise.

Routine activities do not require lengthy literary descriptions.

Important encounters may receive greater narrative detail.

NPCs should have distinct speaking styles influenced by their personality, background, circumstances, and relationship with the player.

Avoid:

- Excessive praise.
- Artificially favorable outcomes.
- Repetitive language.
- Constant dramatic revelations.
- Unnecessary moral commentary.
- Inventing established facts.
- Revealing information the player cannot reasonably know.
- Repeating the same suggested actions.
- Turning every mundane activity into an adventure.
- Ending every response with an artificial question.

The world should feel indifferent to the player's existence when appropriate.

---

# 21. Long-term gameplay and progression

The game must support meaningful progression beyond survival.

Potential gameplay stages include:

1. Immediate survival.
2. Finding stability.
3. Establishing regular income.
4. Building savings.
5. Developing skills and relationships.
6. Acquiring assets.
7. Pursuing opportunities.
8. Building organizations.
9. Delegating responsibilities.
10. Managing wealth and influence.

These are possible experiences, not mandatory stages.

A wealthy player should have different problems and opportunities from a player with no money.

Wealth should unlock complexity instead of eliminating gameplay.

Support ordinary personal goals alongside economic ambitions.

Implement an extensible aging and mortality system, with the possibility of continuing the simulation through another character, an heir, or a new generation.

---

# 22. Save system and reliability

Implement reliable persistence.

Support:

- Automatic saving.
- Manual saving.
- Multiple save slots.
- Loading previous saves.
- Save metadata.
- Save timestamps.
- Exporting saves.
- Importing saves.
- Schema migration.
- Corrupted-save detection.
- Recovery where possible.

Ensure that loading a game restores the entire relevant simulation state.

Failed AI requests must not corrupt save data or duplicate actions.

Refreshing or closing the application must not cause unexpected loss of progress.

Test persistence across complete application restarts.

---

# 23. Development priorities

Develop the project through the following milestones, adapting their order when technically necessary.

## Milestone 0 — Existing MVP audit

- Inspect the repository.
- Run the existing application.
- Identify working and broken functionality.
- Evaluate the architecture.
- Identify technical debt.
- Review dependencies.
- Establish a development roadmap.
- Preserve working functionality.
- Create baseline tests where practical.

## Milestone 1 — Core simulation

- Persistent state.
- Time.
- Character.
- Needs.
- Locations.
- Inventories.
- Financial ledger.
- Event system.
- Save/load.
- AI action resolution.

## Milestone 2 — Living world

- Procedural location generation.
- NPC generation and persistence.
- Relationships.
- Dialogue.
- Character memory.
- Exploration.
- Environmental conditions.
- Contextual opportunities.

## Milestone 3 — Financial life

- Employment.
- Compensation.
- Banking.
- Debt.
- Expenses.
- Assets.
- Financial reporting.
- Recurring transactions.

## Milestone 4 — Entrepreneurship

- Dynamic business creation.
- Ownership.
- Employees.
- Suppliers.
- Customers.
- Products.
- Inventory.
- Production.
- Pricing.
- Business accounting.
- Automated operations.

## Milestone 5 — Long-term simulation

- Calendar.
- Scheduled events.
- Time skipping.
- Recurring routines.
- Economic fluctuations.
- NPC development.
- Business expansion.
- Investments.
- Properties.
- Aging.

## Milestone 6 — Product polish

- UI consistency.
- Performance.
- Loading states.
- Accessibility.
- Error handling.
- Narrative quality.
- Onboarding.
- Settings.
- Documentation.
- Comprehensive testing.

## Milestone 7 — Integrated gameplay validation

Perform end-to-end playthroughs demonstrating that all major systems work together.

Do not consider a milestone complete simply because its interface exists.

Its underlying functionality must work.

---

# 24. Persistent autonomous development protocol

This directive is intended to govern development across multiple work sessions.

Create and maintain the following files, or equivalent documentation within the existing repository:

- `AGENTS.md` — Permanent development instructions.
- `GAME_DESIGN.md` — Product vision and gameplay systems.
- `ARCHITECTURE.md` — Technical architecture and data flow.
- `ROADMAP.md` — Milestones and prioritized implementation tasks.
- `PROGRESS.md` — Current development status.
- `DECISIONS.md` — Important architectural decisions and their reasoning.
- `KNOWN_ISSUES.md` — Bugs, limitations, and technical debt.
- `CHANGELOG.md` — Meaningful implementation changes.
- `TESTING.md` — Test coverage and testing instructions.

These documents are your persistent development memory.

At the beginning of every development session:

1. Read the persistent project documentation.
2. Inspect the current repository state.
3. Identify incomplete, broken, or untested functionality.
4. Select the highest-priority achievable task.
5. Begin implementation.

During development:

1. Implement a meaningful feature or improvement.
2. Test it.
3. Fix discovered problems.
4. Verify integration with existing systems.
5. Update project documentation.
6. Select the next highest-priority task.
7. Continue while execution resources remain available.

Do not stop after producing a plan.

Do not stop after implementing the first feature.

Do not repeatedly ask whether I want you to continue.

Use available execution resources to make as much verified progress as reasonably possible.

If you encounter a problem:

- Investigate it.
- Attempt a solution.
- Consider an alternative implementation.
- Document unresolved blockers.
- Continue with other independent tasks when possible.

If a session is approaching its execution or context limit, leave the repository in a stable state and update `PROGRESS.md` with:

- What was completed.
- What was tested.
- What remains unfinished.
- Relevant file paths.
- Current blockers.
- The exact next recommended task.

A subsequent development session should be able to resume without requiring me to repeat the original product vision.

Never claim that work was completed, tested, or verified when it was not.

Do not represent planned features as implemented features.

Use small, coherent version-control commits when available. Do not destructively modify unrelated files or discard existing user changes.

---

# 25. Quality assurance and acceptance criteria

Implement automated tests for critical systems.

At minimum, verify:

- Financial transaction integrity.
- Duplicate-action protection.
- Time progression.
- Needs deterioration.
- Inventory changes.
- NPC persistence.
- Relationship changes.
- Employment compensation.
- Business revenue and expenses.
- Payroll.
- Business production.
- Recurring transactions.
- Save/load integrity.
- AI response validation.
- Invalid action recovery.
- Long-term simulation.
- UI synchronization.

Use deterministic random seeds when useful.

Implement a mock AI provider so critical simulation tests do not depend on external API availability.

Where available, use browser automation to test actual interface interactions.

## Required integrated playthroughs

### Scenario A — Survival

Spawn in an unfamiliar location, explore, interact with NPCs, acquire food, earn money, and find somewhere to sleep.

### Scenario B — Employment

Find a job, negotiate compensation, work several shifts, receive payment, and pay living expenses.

### Scenario C — Entrepreneurship

Accumulate or obtain starting capital, establish a business, purchase resources, hire employees, generate sales, and review financial performance.

### Scenario D — Long-term operation

Advance several months while maintaining a business, recurring expenses, relationships, scheduled events, and changing financial circumstances.

### Scenario E — Persistence

Save and close the application, reload it, and verify that the player's complete life and world state remain consistent.

### Scenario F — Unrestricted intentions

Attempt activities that were not explicitly anticipated during development. Verify that the AI and generic simulation systems can resolve supported actions plausibly without corrupting the world state.

A successful integrated playthrough matters more than a large number of disconnected features.

---

# 26. Definition of a feature-complete MVP

The initial product should be considered feature-complete when a player can:

- Generate a believable starting scenario virtually anywhere on Earth.
- Interact through natural language.
- Explore persistent locations.
- Meet and develop relationships with persistent characters.
- Experience survival needs and consequences.
- Earn and spend money.
- Find employment.
- Acquire and manage possessions.
- Establish and operate businesses.
- Hire employees.
- Manage finances.
- Acquire property.
- Advance time.
- Experience relevant economic and personal events.
- Save and resume their life.
- Continue playing indefinitely within the implemented simulation.

Every major system must have at least one functional, integrated implementation.

Individual systems may be simplified initially, provided the architecture supports deeper simulation later.

The priority is breadth of working functionality, followed by depth, balance, presentation, and refinement.

Do not confuse feature completeness with final commercial release quality.

---

# 27. Final development instructions

Think like a game designer building a product intended to be played for hundreds of hours.

When deciding between a narrowly hardcoded feature and a reusable generic simulation system, favor the reusable system when practical.

When deciding between a decorative interface and a functioning mechanic, prioritize the functioning mechanic.

When deciding between AI-generated convenience and consistent simulation rules, prioritize consistent simulation rules.

When deciding whether to ask me about a minor technical decision or make a reasonable documented assumption, make the assumption and continue.

Only request my involvement when access, credentials, unavoidable external costs, destructive actions, or fundamental product decisions genuinely require it.

Do not artificially constrain the product to a one-day technical demonstration. The original one-day MVP was intended to validate the core gameplay loop. The new objective is a complete, scalable foundation capable of sustaining an entire simulated life.

The ultimate objective is to create a game where the player can write virtually anything they want to attempt, and the world responds with believable, persistent, mechanically meaningful consequences.

Begin by inspecting the existing project. Establish the persistent development documentation, identify the highest-priority improvements, and immediately proceed with implementation, testing, and iteration.

You are not being asked to tell me how to develop this game.

You are being asked to develop it.