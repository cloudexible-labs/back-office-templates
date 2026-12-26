# Back Office templates

Tasks that keep coming back when you run a small software product, written so
that your own AI agent can do them. They are for
[Back Office](https://github.com/cloudexible-labs/convex-back-office), a task
board you install inside your Convex app.

| Template | When | What you get |
| --- | --- | --- |
| [Weekly PostHog report](templates/weekly-posthog-report) | Every Monday | A short report on usage |
| [Weekly error review](templates/weekly-error-review) | Every Tuesday | A ranked table, and tasks for what you approve |
| [Weekly support summary](templates/weekly-support-summary) | Every Friday | A report on what people asked, and what still waits |
| [Changelog draft](templates/changelog-draft) | Every 2 weeks | An entry to approve, and then a pull request |
| [User feedback digest](templates/user-feedback-digest) | Every month | A spreadsheet of what people ask for most |
| [Monthly churn check](templates/monthly-churn-check) | Every month | A one-page report on who came and left |
| [Product update email](templates/product-update-email) | Every month | An HTML email to approve |
| [Monthly cost review](templates/monthly-cost-review) | Every month | A spreadsheet of what your services cost |
| [Dependency update review](templates/dependency-update-review) | Every month | A checklist of what to update, and what breaks |
| [Access review](templates/access-review) | Every 3 months | A checklist of access to take away |

## Using one

In your Back Office, open **Templates**. The ones here are under "Public
templates". Open one, read it, and choose **Copy and use it**. The copy is
yours: you or your agent can change it, and later changes here don't reach it.
You can also ask your agent to find one and copy it for you.

- **Read it first**, files included. It is a set of instructions that your agent
  will follow with your access.
- Give your agent only the access under `needs`. Reading is enough, unless it
  says otherwise. What an instruction says isn't a lock: if something must not
  change, use an account that can't change it.
- Using a template makes a copy that is yours. Change it as you like. Later
  changes here never reach it.

All of them only read outside of Back Office, unless a person has approved the
next step. They leave out personal data, and say so and stop when there is
nothing to report.

## The format

A template is a folder in [`templates/`](templates). The name of the folder is
its id, of at most 100 characters, and never changes. There can be 200 of them.

```
templates/product-update-email/
  template.md   what to do
  email.html    the layout to start from
```

`template.md` has five fields, all of them required, then an empty line and the
description:

```markdown
---
title: Weekly PostHog report
summary: What changed in product usage this week, and what to look at.
schedule: every week on mon at 09:00
needs: [PostHog (read access)]
labels: [analytics]
---

What the agent should do, step by step, and what to hand back.
```

| Field | What it holds |
| --- | --- |
| `title` | The title of the task. At most 80 characters. |
| `summary` | One sentence for the list of templates. At most 160 characters. |
| `schedule` | When it repeats, or `none`. See below. |
| `needs` | The access it takes, for people to read. At most 6, of 80 characters each, without commas. `[]` for nothing. |
| `labels` | Labels for the task, `like-this`. At most 5, of 30 characters each. `[]` for none. |

The fields are written as above, without quotes or comments. The description is
Markdown of at most 4,000 characters, without HTML. Every paragraph and list
item is on one line, because Back Office shows each line break. A block of code
starts with ```` ``` ```` at the beginning of a line, with at most one word after
it.

A schedule is one of these, on a 24-hour clock:

- `every day at 09:00`, or `every 2 days at 09:00`
- `every week on mon, thu at 09:00`, or `every 2 weeks on fri at 09:00`
- `every month on day 1 at 09:00`, or `every 3 months on day 28 at 09:00`

It is a suggestion. The number goes up to 12, weekdays are in order from Monday,
and the day of the month is at most 28, which every month has.

Next to `template.md` there can be up to 5 files of at most 50 KB, in `.html`,
`.md`, `.txt` or `.csv`. People and agents can read all of these in Back Office.
The description says what each one is for, with its name in backticks.

No text has more than 3 empty lines or 40 spaces in a row, so that nothing is
pushed out of sight. In `.html` files, each tag is on one line.

## For apps: index.json

[`index.json`](index.json) holds all templates with the content of their files,
so an app needs one request:

```
https://raw.githubusercontent.com/cloudexible-labs/back-office-templates/main/index.json
```

```jsonc
{
  "version": 1, // goes up when an app that reads this shape would break
  "templates": [
    {
      "id": "product-update-email", // the folder: templates/<id>
      "title": "Product update email",
      "summary": "An email that tells your users what is new since the last one.",
      "schedule": { "unit": "month", "interval": 1, "day": 3, "time": "09:00" },
      "needs": ["Your release notes or merged pull requests (read access)", "…"],
      "labels": ["marketing"],
      "description": "Write one email about …", // Markdown
      "files": [
        {
          "name": "email.html",
          "size": 2482, // bytes, as UTF-8
          "sha256": "…", // of the content
          "content": "<!doctype html>…",
        },
      ],
      "sha256": "…", // of all of the above
    },
  ],
}
```

- Templates are in the order of their ids. Every field is always there, and
  lists can be empty.
- `schedule` is `null` or one of
  `{ "unit": "day", "interval", "time" }`,
  `{ "unit": "week", "interval", "weekdays": ["mon"], "time" }` and
  `{ "unit": "month", "interval", "day", "time" }`. For a Back Office rule, take
  out `day`, add `"endDate": null`, and use the first date from today that fits
  `weekdays` or `day` as the `startDate`.
- The `sha256` of a template is that of `JSON.stringify` of the entry without
  its own `sha256`, with the fields in the order they have. When it is another
  one than before, something in the template changed. It says nothing about who
  wrote it.
- The whole file is at most 1 MB.

The same format works in a repository of your own. Copy `scripts/`,
`package.json` and the workflow along to have it checked and built.

## Adding or improving one

See [CONTRIBUTING.md](CONTRIBUTING.md).
