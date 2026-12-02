---
name: writing-research
description: >
  Draft or revise a manuscript passage or research account from an existing question, method or result. Designing or executing a study is a separate operation.
license: MIT
category: compose
domain: [writing]
action: [create, revise]
uses: [research-story, prose-audit]
artifacts:
  - "Manuscript text in the requested section and length"
---

[中文译本](SKILL.zh.md)

# Research writing

## When to use

Draft or revise a manuscript passage or research account from an existing question, method or result. Designing or executing a study is a separate operation. A direct invocation enters this workflow here.

## Method

Write to the function of the section. A results paragraph names the comparison, the observed difference and its uncertainty. A discussion can interpret what that comparison supports and which alternative explanation still fits. Preserve the unit, sample and comparison group when they change the interpretation.

For example, a difference measured at one site supports a statement about that site. Extending it to a population requires an account of sampling or independent evidence. If the material stops at the site, let the sentence stop there. Use `research-story` when the ordering of supported claims is the problem. A request to devise the experiment belongs to research design. An audit-only request goes to the named review method.

## Requirements

- [B] R1 Keep the requested scope and deliverable. Verify: Trace the central claim through its comparison to a supplied observation.
- [B] R2 Respect the source or premise and the requested length. Verify: read the final passage against the brief, including any explicit result-only format.

## When to stop

Deliver the requested text after checking the applicable requirements. If a missing fact affects a claim or commitment, narrow it or mark the gap.

## Output contract

Manuscript text in the requested section and length. Return the text in the requested medium. Supply an outline or localized revision when that is the requested product.
