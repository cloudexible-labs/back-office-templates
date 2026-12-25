# Back Office templates

Task templates for [Back Office](https://github.com/cloudexible-labs/convex-back-office).
Each one is a folder in [`templates/`](templates) with a `template.md`, plus any
files the work starts from, such as an email layout:

```
templates/product-update-email/
  template.md   what to do
  email.tsx     the layout to start from
```

`template.md` looks like this:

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
contribution is reviewed. Using a template copies it, files included, into your
own Back Office. You or your agent can then change your copy, and later changes
here never alter it.
