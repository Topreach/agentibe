# Agentify Growth Targets and Participation Counters
Version 1.0 | 9 November 2026 | STG-046

## Approved presentation
Buyer welcome: “Our ambition: connect buyers with over 1 million suppliers worldwide.”
Supplier welcome: “Our ambition: help suppliers reach over 2 billion buyers worldwide.”

Both are global growth targets, not current participation, verified reach or market-size findings. Prominent figures are paired with visible target labels and “Future ambition — not current users or verified reach.” User approved this distinction before the design change.

## Prototype counters
Both role welcomes show a participation preview, labeled SAMPLE — NOT LIVE at the counters. Initial illustrative values: 12,480 connected suppliers and 83,250 registered buyers. A “Simulate data refresh” button switches to an alternate illustrative snapshot of 12,482 and 83,267. These are invented example values, not platform measurements; no timer, random growth or external record lookup runs.

The target figures and sample counters have separate labels and locations. No sample is described as actual reach. The Continue/start buttons and existing commerce flow remain available.

## Proposed production behavior
Count connected suppliers as distinct accepted active supplier organizations with a usable authorized connection. Do not count discovered websites, branches, duplicate connections or paused/disconnected suppliers as separate connected businesses.

Count registered buyers using a documented account-eligibility policy. Deduplicate, exclude test/deleted/disallowed accounts and define how organizational buyer accounts differ from individual people. Account totals do not establish active purchasers, guaranteed audience or addressable market.

Actual public counters must come from reviewed aggregate platform records, include an update timestamp and use consistent definitions. An automated backend refresh can update these values. No browser timer should invent increases. On missing/stale source data, show an accurate last-updated state or unavailable status instead of sample data. Production counter service, account policy and metrics reconciliation are not implemented.

## Revision and verification
Version 1.0: approved targets and simulated counters added to prototype v3.3. Nine lightweight checks passed for role-specific figures, adjacent disclaimers, deliberate sample refresh, start actions and stale-state protection. No actual participation database, live audience, supplier connection or rendered-browser verification is claimed.
