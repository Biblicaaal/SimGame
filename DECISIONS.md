# Decisions

Keep the existing dependency-free browser and Node stack and original AI-first routing. Use seeded generation for new simulation data and persist generated records so later code changes do not rewrite established lives. Preserve previous saves through explicit migrations. Store currency amounts as integers. Use abstract game economies and no real-money purchases.