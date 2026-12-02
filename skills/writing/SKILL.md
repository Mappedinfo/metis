---
name: writing
description: >
  Draft or revise a text for a particular reader and purpose. Invoke writing
  to select one scenario, or name a writing-* skill directly. Use for a text,
  outline or targeted rewrite, including a report manuscript or a letter.
license: MIT
category: compose
domain: [writing]
action: [create, revise, orchestrate]
artifacts: ["Requested text, outline or targeted revision in the selected scenario"]
---

[中文译本](SKILL.zh.md)

# Writing

## When to use

Use when the immediate deliverable is prose or an outline. A decision about a research design, advice on running a meeting, a numerical answer or the logistics of filing documents has its own workflow.

## Method

1. Identify what the reader should understand, decide or do after receiving this text. Use the current output to select **one** owner from the [scenario catalog](references/scenarios.json). A research paper used as the source for a public article supplies evidence. The public article determines the owner.
2. Open the selected sibling skill’s `SKILL.md` (or `SKILL.zh.md` for its Chinese guide). A named scene can start directly without this entry. In Metis OS, `metis-os skills route writing --request "Draft a client email asking for confirmation"` returns the selected entry. With a known ID use `--scenario writing-correspondence`. A tie stays open for judgment. If the distinction matters and the brief does not resolve it, ask one concrete question about the recipient or deliverable.
3. Keep the reader’s starting point in view. Supply an omitted premise, example, comparison or intermediate calculation when it is needed to understand the conclusion. For a request such as “percentage only”, respect the requested form. Open a specialist method only when the selected output requires it. An audit-only request goes directly to the review method.
4. Distinguish a message seeking a counterpart’s reply, an internal update enabling the next move, and a formal report serving a review or decision. Preparing the manuscript is a writing task. Preparing for a meeting, weighing options or organizing decisions can proceed as separate tasks when requested.

## Requirements

- [B] R1 Select a scenario from the intended product. Verify: the chosen entry’s output contract fits the brief.
- [B] R2 Keep the text understandable at the intended level. Verify: read across the most consequential transition and resolve a gap that would prevent this reader from following it.

## When to stop

Deliver at the requested scope once the scene’s checks pass. A request for an outline ends with the outline. If necessary evidence is missing, make its effect on the answer clear.

## Output contract

The requested reader-facing text, outline or revision. For a routing-only request, identify the scenario and the feature of the brief that selected it.
