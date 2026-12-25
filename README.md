# Back Office templates

Task templates for [Back Office](https://github.com/cloudexible-labs/convex-back-office).
Each template is one Markdown file in [`templates/`](templates).

```markdown
---
title: Weekly PostHog report
summary: What changed in product usage this week, and what to look at.
schedule: weekly
needs: [PostHog access]
---

What the person's agent should do, step by step, and what to hand back.
```

The format is a draft and may change until Back Office supports templates.

A template is a set of instructions that someone's agent will follow. Every
contribution is reviewed, and Back Office copies a template into the app when it
is used, so later changes here never alter it.
