---
title: "HUMAIN M3 vs MiniMax M3: what counts as correct?"
category: Evaluation
order: 1
updated: "2026-12-31"
summary: "MiniMax M3 led in 12 of 14 configurations. When we counted possibly correct answers, HUMAIN M3 led in all 14."
learned: "In the default direct run, a 77-answer lead for MiniMax became a 75-answer lead for HUMAIN."
limits: "These September 2026 results come from an archived study. They are excluded from current Arena rankings."
reuse: "Choose a scoring rule before comparing models. Inspect borderline answers on the tasks you care about."
---
In September 2026, we tested HUMAIN M3 and MiniMax M3 on the same 6,089 cases. We ran each model under 14 configurations. Only two configurations kept the same leader under both rules. Both carried the **disabled** setting.

## The same answers, two winners

In **Direct · default**, each model answered without the Pi agent. The grader marked 1,692 MiniMax answers correct and 1,615 HUMAIN answers correct. On that measure, MiniMax led by 77.

The grader also had a category for **possibly correct** answers. HUMAIN had 2,486 of those, compared with 2,334 for MiniMax. That difference of 152 was enough to reverse the lead.

Counting both grades, HUMAIN reached **4,101 of 6,089** (67.35%). MiniMax reached **4,026 of 6,089** (66.12%). Neither model generated a new answer. We changed which grades earned credit.

## Across all 14 configurations

Each model contributed 85,246 outputs. We counted correct and possibly correct grades as acceptable. Partial answers, wrong answers and all 125 technical failures across the two models stayed in the denominator and earned no credit.

HUMAIN recorded **56,202 acceptable outputs (65.93%)** and MiniMax recorded **54,969 (64.48%)**. That gives HUMAIN a 1.45 percentage point lead across the settings we tested.

An aggregate answers a different question from a single run. If you plan to use a model directly, start with the direct configuration. If an ambiguous answer would require a person to review it, look at the strictly correct count first.

## Reading the archive

Najd Arena preserves 28 rows, one for each model and configuration. The chart uses the recorded grades from 9 September 2026.

The current dataset differs from the archived study on 1,419 prompts and 1,422 expected answers. Running the current scorer on that release would answer a different question.
