---
title: "What does a PII detector miss?"
category: Evaluation
homepage:
  title: "What slips past a privacy filter?"
  category: Privacy
  summary: "Hami Model caught every labeled detail in 926 of 1,152 sensitive messages. In a separate test, it also flagged 93 of 216 clean Arabic messages."
published: "2026-12-31"
order: 1
summary: "Across 1,152 messages, Hami Model covered every labeled detail in 926. The aggregate hides two different stories in Arabic and English."
learned: "128 of the 153 additional fully covered messages relative to PII Redactor Base came from the two Arabic slices."
limits: "The six slices have different sources and no clean controls. They cannot isolate the effect of language."
reuse: "Run both SDK detectors on the public development set, then repeat the evaluation on independently annotated examples from your own workflow."
---
A contract reminder can contain a name and an email address. If a detector hides the name but leaves the address intact, it has found half the entities. The message still identifies its recipient.

We counted a message as fully covered only if the detector covered every labeled non-space character. That includes the last character of every address and every occurrence of a repeated name.

## Where the difference came from

We compared Hami Model with PII Redactor Base, the strongest other detector by pooled coverage among those evaluated on all six slices. Each slice contained 192 sensitive messages.

| Slice | Hami Model | PII Redactor Base |
| --- | ---: | ---: |
| Bisher · Arabic | 184 | 95 |
| Sitr · Arabic | 171 | 132 |
| Ai4Privacy · English | 131 | 86 |
| Gretel · English | 186 | 182 |
| Gretel (PIIMB) · English | 137 | 180 |
| Nemotron · English | 117 | 98 |

Across the two Arabic slices Hami covered 355 of 384 messages, a gain of 128. Across the four English slices it covered 571 of 768, a gain of 25. On Gretel (PIIMB) alone it trailed by 43. The mix of documents matters when choosing a detector.

## What 3.67 MB buys

The native Hami detector library measured 3,670,480 bytes. The PII Redactor Base artifact measured 675,663,523 bytes. These are different file formats. File size alone tells us neither the memory required by a running application nor its response time. The Node.js package uses a separate WebAssembly build.

## When nothing should change

A detector could cover every sensitive character by hiding the entire message. We therefore also looked at a separate set of 216 Arabic Sitr enterprise messages labeled clean. Hami flagged 93. Reviewing false alarms is especially important for teams that automatically block a message when a detector fires.

## A regression worth sharing

A separate [WebAssembly preview](https://github.com/najdresearch/evals/tree/a81dd57/examples/hami-pii/preview-1) missed details in 96 of 192 Bisher messages. The native detector missed eight. Every one of the 43 labeled addresses in the preview was incomplete. The preview failed its regression check. Its file fingerprint also differs from the public npm release. We report each build separately because a shared product name does not establish equivalent behavior.

## A small experiment you can reproduce

Run [Najd Evals](https://github.com/najdresearch/evals/tree/main/examples/hami-pii) on [54 public development messages](https://huggingface.co/datasets/najdresearch/pii). Hami Model covered all 36 sensitive messages and left all 18 controls alone. It still marked two extra non-space characters in the sensitive messages. Hami Sans covered 17 of 36 and left 12 of 18 controls alone.

These examples were available during development. Use them to check an integration. For model selection, freeze a separate set of cases before testing and include clean examples from the same setting.

[Explore the full detector comparison](/hami/#detector-comparison) or [download the counts](/hami/detector-results.json).
