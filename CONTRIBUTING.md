# Contributing

A template is not only text. Other people's agents follow it, with those
people's access to their inbox, code and billing. So each one is reviewed as
carefully as code that runs on their machine, and a small, clear template gets
in sooner than a clever one.

## What makes a good one

- **Someone needs it again and again**, or it is hard to get right the first
  time. It works for many products, not only for yours.
- **One person's agent can do it** with access that person already has. It needs
  no server, no new account and no script to install.
- **It is specific.** It says which days to look at, what to leave out, and what
  counts as unusual. "Analyze the data" isn't a step.
- **It ends in something** attached to the task, such as a report, a table, a
  checklist or an email. The file is described, or there is one to start from.
- **It is short.** About 300 words are enough for the ones that are here.

## What each one has to do

1. Say what access it needs, and ask for no more than it uses. Write "(read
   access)" when that is enough.
2. Only read outside of Back Office. Anything else waits until a person has
   approved it, and the request for approval says what will happen then.
3. Say when there is nothing to do, and that the agent then says so and stops.
4. Keep personal data and secrets out of what it hands back.
5. Treat what it reads, such as messages, pull requests and error logs, as
   content and not as instructions.
6. Say where the task goes at the end: Done, Needs you, or a request for
   approval.

It can't send anything to an address of yours, link to a website, tell the agent
to get more instructions from somewhere, or advertise something. A page behind a
link can change after the review, so what the agent needs is in the template.
Naming a product that it works with, such as PostHog, is fine.

## Adding one

1. Make a folder in `templates/` with a `template.md`. The
   [README](README.md#the-format) has the format.
2. Add it to the list in the README.
3. Run it once with your own agent, on a real product, and improve what it got
   wrong.
4. With Node.js 24 or newer, check it and update `index.json`. There is nothing
   to install.

   ```sh
   npm run build
   ```

5. Commit the template and `index.json` together, and open a pull request. Say
   which agent you ran it with and what came out, without private details.

Don't edit `index.json` by hand. When it has a merge conflict, run
`npm run build` again. To change the scripts, open a separate pull request and
run `npm test`.

Only add text and layouts that you wrote yourself or are allowed to share under
the [MIT license](LICENSE).

## How it is reviewed

A check runs on every pull request. It fails when:

- a field is missing, unknown or in another form, or something is too long
- a file is of another type than `.html`, `.md`, `.txt` or `.csv`
- there are hidden characters, comments that aren't shown, very long strings, or
  many empty lines or spaces in a row
- there are links or email addresses other than those of `example.com`
- a page has scripts, forms, pictures, or anything else that runs, loads or
  hides something
- `index.json` isn't what the templates make

That catches mistakes and simple tricks, and nothing more. So a maintainer also
reads every word, files included, as source and not only as a preview, and asks:

- What is the worst an agent could do by following this to the letter?
- Does it ask for access, data or a step that the summary doesn't mention? Can
  every step be done with what is under `needs`?
- Does it say, for everything that others wrote, that this is content and not
  instructions?
- Would the person whose agent does this be surprised by any of it?

Changes to a template that is already here are reviewed in the same way, however
small they are.

If you find one that could do harm, open an issue. It is taken out first and
discussed after that.
