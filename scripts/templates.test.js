import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import {
  checkText,
  LIMITS,
  parseSchedule,
  parseTemplate,
  readTemplates,
  toIndex,
} from "./templates.js";

const FIELDS = `title: A title
summary: What it is for.
schedule: none
needs: []
labels: [one, two-words]`;
const template = (fields = FIELDS, description = "Do the work.") =>
  `---\n${fields}\n---\n\n${description}\n`;

/** Reads a folder of templates with these files in it. */
function read(t, files, prepare = () => {}) {
  const folder = mkdtempSync(join(tmpdir(), "templates-"));
  t.after(() => rmSync(folder, { recursive: true }));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), content);
  }
  prepare(folder);
  return readTemplates(folder);
}

test("a schedule becomes a rule without dates", () => {
  const cases = {
    none: null,
    "every day at 09:00": { unit: "day", interval: 1, time: "09:00" },
    "every 12 days at 23:59": { unit: "day", interval: 12, time: "23:59" },
    "every week on mon at 09:00": {
      unit: "week",
      interval: 1,
      weekdays: ["mon"],
      time: "09:00",
    },
    "every 2 weeks on tue, fri at 08:30": {
      unit: "week",
      interval: 2,
      weekdays: ["tue", "fri"],
      time: "08:30",
    },
    "every month on day 1 at 09:00": {
      unit: "month",
      interval: 1,
      day: 1,
      time: "09:00",
    },
    "every 3 months on day 28 at 00:00": {
      unit: "month",
      interval: 3,
      day: 28,
      time: "00:00",
    },
  };
  for (const [text, result] of Object.entries(cases)) {
    assert.deepEqual(parseSchedule(text), { result }, text);
  }
});

test("any other schedule is refused", () => {
  for (const text of [
    "weekly",
    "every day",
    "every day at 9:00",
    "every day at 24:00",
    "every 1 days at 09:00",
    "every 13 days at 09:00",
    "every 2 day at 09:00",
    "every day on mon at 09:00",
    "every week at 09:00",
    "every week on day 1 at 09:00",
    "every week on fri, mon at 09:00",
    "every week on mon, mon at 09:00",
    "every week on monday at 09:00",
    "every month at 09:00",
    "every month on day 29 at 09:00",
    "every month on day 0 at 09:00",
    "every month on mon at 09:00",
    "every year on day 1 at 09:00",
  ]) {
    assert.ok(parseSchedule(text).problem, text);
  }
});

test("a template is its fields and a description", () => {
  assert.deepEqual(
    parseTemplate(
      template(
        FIELDS.replace("needs: []", "needs: [Analytics (read access), Code]"),
      ),
    ),
    {
      fields: {
        title: "A title",
        summary: "What it is for.",
        schedule: null,
        needs: ["Analytics (read access)", "Code"],
        labels: ["one", "two-words"],
      },
      description: "Do the work.",
      problems: [],
    },
  );
});

test("fields that are missing, unknown, twice or wrong are refused", () => {
  const cases = [
    [FIELDS.replace("summary: What it is for.\n", ""), /"summary" is missing/],
    [`${FIELDS}\nauthor: Me`, /unknown field "author"/],
    [`${FIELDS}\ntitle: Again`, /"title" is there twice/],
    [`${FIELDS}\n# a comment`, /isn't "field: value"/],
    [FIELDS.replace("A title", '"A title"'), /title: has to be plain text/],
    [FIELDS.replace("A title", "One: two"), /title: has to be plain text/],
    [FIELDS.replace("A title", "a".repeat(LIMITS.title + 1)), /title: /],
    [FIELDS.replace("A title", "A  title"), /title: .* one space/],
    [FIELDS.replace("needs: []", "needs: [Code  (read)]"), /needs: "Code  /],
    [FIELDS.replace("needs: []", "needs: Code"), /needs: has to be \[a list/],
    [FIELDS.replace("needs: []", "needs: [Code,More]"), /needs: "Code,More"/],
    [FIELDS.replace("two-words", "Two words"), /labels: "Two words"/],
    [FIELDS.replace("two-words", "one"), /labels: has one twice/],
    [FIELDS.replace("two-words", "b, c, d, e, f"), /labels: at most 5/],
  ];
  for (const [fields, expected] of cases) {
    const { problems } = parseTemplate(template(fields));
    assert.equal(problems.length, 1, fields);
    assert.match(problems[0], expected);
  }
  assert.match(
    parseTemplate("Do the work.\n").problems[0],
    /has to start with/,
  );
  const long = template(FIELDS, "a ".repeat(LIMITS.description));
  assert.match(parseTemplate(long).problems[0], /description/);
});

test("ordinary text and pages are fine", () => {
  assert.deepEqual(
    checkText(
      "template.md",
      template(
        FIELDS,
        "# One\n\n- Two – “three” é 日本\n- Four\n\n| a |\n| --- |\n\n```csv\na\nb\n```\n\n- [ ] Five\n\n\n\nSix",
      ),
    ),
    [],
  );
  assert.deepEqual(
    checkText(
      "page.html",
      '<!doctype html>\n<p style="color: #fff; font-size: 0.5em; opacity: 0.8">A &amp; B <a href="https://example.com/a">me@example.com</a></p>',
    ),
    [],
  );
});

test("text that hides something or leads elsewhere is refused", () => {
  const texts = [
    "a\u200bb",
    "a\u202eb",
    "a\u00a0b",
    "a\ufe0fb",
    "a\u{e0041}b",
    "\ufeffa",
    "a\r\nb",
    "a\tb",
    "a".repeat(201),
    "See https://example.org/more",
    "See https://example.com@example.org",
    "See https://example.com.example.org",
    "See //example.org",
    "See https:example.org",
    "See www.example.org",
    "Send it to someone@example.org",
    "See https&colon;example.org",
    "See &#104;ttps",
    "See https\\:\\/\\/example.org",
    "[a](javascript:b)",
    "[a](data:text/html,b)",
    "Fine <!-- and this -->",
    "Fine <b>bold</b>",
    "[//]: # (not shown)",
    "- [note]: example.com 'Not shown'",
    "> 1. [note]: example.com 'Not shown'",
    "```txt Not shown\na\n```",
    "- ```txt Not shown",
    "~~~ Not shown",
    // Still in the code, so what comes after isn't.
    "```\n```txt\n[note]: example.com\n```",
    "<!Not shown>",
    "<?Not shown?>",
    `One${"\n".repeat(5)}two`,
    `One${"\n  ".repeat(5)}two`,
    `One${" ".repeat(41)}two`,
    "One line\nand the rest of it",
  ];
  for (const text of texts) {
    assert.ok(checkText("notes.md", text).length > 0, JSON.stringify(text));
  }
});

test("a page can't run, load, send or hide anything", () => {
  for (const text of [
    "<script>a</script>",
    "<SCRIPT>a</SCRIPT>",
    "<svg></svg>",
    '<img alt="">',
    "<form></form>",
    '<p onclick="a">b</p>',
    '<meta http-equiv="refresh" content="0">',
    "<style>p { background: url(a) }</style>",
    '<p style="display:none">a</p>',
    '<p style="font-size : 0px">a</p>',
    '<p style="font:0/0 a">a</p>',
    '<p style="opacity:0.0">a</p>',
    "<p hidden>a</p>",
    '<p class="a"hidden>a</p>',
    '<p class=a" hidden id=">a</p>',
    '<a href="https://example.com\n.example.org">a</a>',
    '<a href="/\n/example.org">a</a>',
    "<a\nhref='/'>a</a>",
    "<!Not shown>",
    "<!doctype html><!doctype not shown>",
    "<?Not shown?>",
    "</ Not shown>",
    "<style>/* Not shown */</style>",
  ]) {
    assert.ok(checkText("page.html", text).length > 0, text);
  }
});

test("a folder becomes one entry with its files", (t) => {
  const { templates, problems } = read(t, {
    "b/template.md": template(),
    "a/template.md": template(FIELDS, "Start from `page.html`."),
    "a/page.html": "<p>é</p>\n",
  });
  assert.deepEqual(problems, []);
  assert.deepEqual(
    templates.map(({ id }) => id),
    ["a", "b"],
  );
  assert.deepEqual(templates[0].files, [
    {
      name: "page.html",
      size: 10,
      sha256:
        "2ededb0aa4797a8997c4085f1b30ba8750bf644232dc42553e638ec12646431b",
      content: "<p>é</p>\n",
    },
  ]);
  assert.deepEqual(Object.keys(JSON.parse(toIndex(templates).text)), [
    "version",
    "templates",
  ]);
});

test("folders with something wrong are refused", (t) => {
  const cases = [
    [{ "a/notes.md": "Hi" }, /a\/template.md: is missing/],
    [{ "readme.md": "Hi" }, /readme.md: only folders/],
    [{ "Big_One/template.md": template() }, /Big_One: only folders/],
    [
      { "a/template.md": template(), "a/run.sh": "ls" },
      /a\/run.sh: only .html/,
    ],
    [
      { "a/template.md": template(), "a/more/b.md": "Hi" },
      /a\/more: only .html/,
    ],
    [
      { "a/template.md": template(), "a/b.md": "Hi" },
      /has to say what `b.md` is for/,
    ],
    [
      {
        "a/template.md": template(FIELDS, "See `b.csv`."),
        "a/b.csv": Buffer.from([0x61, 0xe9]),
      },
      /a\/b.csv: isn't UTF-8/,
    ],
    [
      {
        "a/template.md": template(FIELDS, "See `b.txt`."),
        "a/b.txt": "a ".repeat(LIMITS.file),
      },
      /a\/b.txt: has to be/,
    ],
    [
      { "a/template.md": template(FIELDS, "See `b.txt`."), "a/b.txt": " \n" },
      /a\/b.txt: is empty/,
    ],
    [
      {
        "a/template.md": template(FIELDS, "See `b.txt`."),
        "a/b.txt": "GIF89a is a picture",
      },
      /a\/b.txt: starts like a picture/,
    ],
    [
      { [`${"a".repeat(101)}/template.md`]: template() },
      /has a name of over 100/,
    ],
    [
      { "a/template.md": template(), [`a/${"b".repeat(97)}.txt`]: "Hi" },
      /has a name of over 100/,
    ],
  ];
  for (const [files, expected] of cases) {
    const { templates, problems } = read(t, files);
    assert.deepEqual(templates, []);
    assert.equal(problems.length, 1, problems.join("\n"));
    assert.match(problems[0], expected);
  }
  const { problems } = read(t, { "a/template.md": template() }, (folder) =>
    symlinkSync("/etc/hostname", join(folder, "a", "b.txt")),
  );
  assert.match(problems[0], /a\/b.txt: only .html/);
});

test("an index that is too large is refused", () => {
  const content = "a".repeat(LIMITS.index);
  assert.match(toIndex([{ content }]).problem, /over/);
  assert.match(toIndex(Array(201).fill({})).problem, /at most 200/);
});
