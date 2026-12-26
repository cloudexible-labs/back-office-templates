import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Back Office leaves out what is over its own limits, without saying which. So
// these, and everything that is checked here, are at least as strict as that.
export const LIMITS = {
  templates: 200,
  /** Of a folder, and of a file with its ending. */
  name: 100,
  title: 80,
  summary: 160,
  needs: 6,
  need: 80,
  labels: 5,
  label: 30,
  /** The text under the front matter, in characters. */
  description: 4_000,
  files: 5,
  /** In bytes. */
  file: 50_000,
  index: 1_000_000,
  /** Lines with nothing on them, one after the other. */
  emptyLines: 3,
  /** In a row. More could push text out of sight. */
  spaces: 40,
};

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const FIELDS = ["title", "summary", "schedule", "needs", "labels"];
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** All of these can be read on a task page, by people and by agents. */
const FILE_NAME = /^[a-z0-9]+(-[a-z0-9]+)*\.(html|md|txt|csv)$/;

/** What a page or an email needs, and nothing that runs, loads or sends. */
const TAGS = new Set(
  "html head meta title style body main section div span h1 h2 h3 h4 p a strong em br hr ul ol li table caption thead tbody tr th td".split(
    " ",
  ),
);
const DOCTYPE = /^<!doctype html>/i;
/** All of a tag, with its quotes in pairs and on one line. */
const TAG = /^<\/?[a-z](?:"[^"\n]*"|'[^'\n]*'|[^"'>\n])*>/i;
/** Styles that leave text on the page where nobody sees it. */
const HIDES =
  /display\s*:\s*none|visibility\s*:\s*hidden|(?:font(?:-size)?|opacity)\s*:\s*0*\.?0+(?![\d.])/i;
const ENTITIES = ["amp", "lt", "gt", "quot", "nbsp", "middot", "copy"];

/** Everything in the folder, and what is wrong with it, as lines to print. */
export function readTemplates(folder) {
  const templates = [];
  const problems = [];
  for (const entry of sorted(readdirSync(folder, { withFileTypes: true }))) {
    const found = [];
    const report = (where, problem) => found.push(`${where}: ${problem}`);
    // Links to other places are neither a folder nor a file here.
    if (!entry.isDirectory() || !NAME.test(entry.name)) {
      report(entry.name, "only folders go here, named like-this");
    } else if (entry.name.length > LIMITS.name) {
      report(entry.name, `has a name of over ${LIMITS.name} characters`);
    } else {
      const template = readTemplate(
        join(folder, entry.name),
        entry.name,
        report,
      );
      if (found.length === 0) templates.push(template);
    }
    problems.push(...found);
  }
  return { templates, problems };
}

/** The one file an app reads, or why it can't be made. */
export function toIndex(templates) {
  if (templates.length > LIMITS.templates) {
    return { problem: `there can be at most ${LIMITS.templates} templates` };
  }
  const text = `${JSON.stringify({ version: 1, templates }, null, 2)}\n`;
  return Buffer.byteLength(text) > LIMITS.index
    ? { problem: `index.json would be over ${LIMITS.index} bytes` }
    : { text };
}

function readTemplate(folder, id, report) {
  const entries = sorted(readdirSync(folder, { withFileTypes: true }));
  const texts = new Map();
  for (const entry of entries) {
    const where = `${id}/${entry.name}`;
    if (!entry.isFile() || !FILE_NAME.test(entry.name)) {
      report(where, "only .html, .md, .txt and .csv files, named like-this.md");
      continue;
    }
    if (entry.name.length > LIMITS.name) {
      report(where, `has a name of over ${LIMITS.name} characters`);
      continue;
    }
    const bytes = readFileSync(join(folder, entry.name));
    if (bytes.length === 0 || bytes.length > LIMITS.file) {
      report(where, `has to be 1 to ${LIMITS.file} bytes`);
      continue;
    }
    const text = decode(bytes);
    if (text === null) {
      report(where, "isn't UTF-8 text");
      continue;
    }
    if (text.trim() === "") {
      report(where, "is empty");
      continue;
    }
    if (startsLikePicture(bytes)) {
      report(where, "starts like a picture, so it can't be read as text");
      continue;
    }
    for (const problem of checkText(entry.name, text)) report(where, problem);
    texts.set(entry.name, text);
  }

  const where = `${id}/template.md`;
  const source = texts.get("template.md");
  if (source === undefined) {
    report(where, "is missing or can't be read");
    return null;
  }
  texts.delete("template.md");

  const { fields, description, problems } = parseTemplate(source);
  for (const problem of problems) report(where, problem);
  if (texts.size > LIMITS.files) {
    report(id, `at most ${LIMITS.files} files next to template.md`);
  }
  for (const name of texts.keys()) {
    if (!description.includes(`\`${name}\``)) {
      report(where, `has to say what \`${name}\` is for`);
    }
  }

  const template = {
    id,
    ...fields,
    description,
    files: [...texts].map(([name, content]) => ({
      name,
      size: Buffer.byteLength(content),
      sha256: sha256(content),
      content,
    })),
  };
  return { ...template, sha256: sha256(JSON.stringify(template)) };
}

/**
 * Splits template.md into its fields and the text for the agent. The fields
 * are valid YAML, for GitHub and editors, but only this much of it.
 */
export function parseTemplate(source) {
  const problems = [];
  const match = /^---\n([^]*?)\n---\n\n([^]+)$/.exec(source);
  if (!match) {
    return {
      fields: {},
      description: "",
      problems: [
        "has to start with fields between two lines of ---, an empty line, and then the description",
      ],
    };
  }

  const values = new Map();
  for (const line of match[1].split("\n")) {
    const [, key, value] = /^([a-z]+): (\S.*)$/.exec(line) ?? [];
    if (!key) problems.push(`"${line}" isn't "field: value"`);
    else if (!FIELDS.includes(key)) problems.push(`unknown field "${key}"`);
    else if (values.has(key)) problems.push(`"${key}" is there twice`);
    else values.set(key, value);
  }

  const fields = {};
  for (const key of FIELDS) {
    const value = values.get(key);
    if (value === undefined) {
      problems.push(`"${key}" is missing`);
      continue;
    }
    const { result, problem } = parseField(key, value);
    if (problem) problems.push(`${key}: ${problem}`);
    else fields[key] = result;
  }

  const description = match[2].trim();
  if (description.length === 0 || description.length > LIMITS.description) {
    problems.push(
      `the description has to be 1 to ${LIMITS.description} characters`,
    );
  }
  return { fields, description, problems };
}

function parseField(key, value) {
  if (key === "schedule") return parseSchedule(value);
  if (key === "title" || key === "summary") {
    return isPlain(value, LIMITS[key])
      ? { result: value }
      : {
          problem: `has to be plain text of at most ${LIMITS[key]} characters, with one space between words`,
        };
  }

  const inside = /^\[(.*)\]$/.exec(value)?.[1];
  if (inside === undefined) return { problem: "has to be [a list, like this]" };
  const list = inside === "" ? [] : inside.split(", ");
  const isFine =
    key === "needs"
      ? (need) => isPlain(need, LIMITS.need) && !/[,[\]{}]/.test(need)
      : (label) => NAME.test(label) && label.length <= LIMITS.label;
  const wrong = list.find((item) => !isFine(item));
  if (wrong !== undefined) return { problem: `"${wrong}" can't be used` };
  if (new Set(list).size < list.length) return { problem: "has one twice" };
  if (list.length > LIMITS[key]) return { problem: `at most ${LIMITS[key]}` };
  return { result: list };
}

/** What YAML reads as this same text, without quotes. */
function isPlain(text, length) {
  return (
    /^[\p{L}\p{N}]/u.test(text) &&
    !/: | #|:$| {2}|\s$/.test(text) &&
    text.length <= length
  );
}

/** A rule for a schedule, without the dates that depend on when it is used. */
export function parseSchedule(text) {
  if (text === "none") return { result: null };
  const problem =
    'has to be "none", "every day at 09:00", "every 2 weeks on mon, thu at 09:00" or "every 3 months on day 1 at 09:00"';
  const match =
    /^every (?:([2-9]|1[0-2]) (day|week|month)s|(day|week|month))(?: on (.+))? at ((?:[01]\d|2[0-3]):[0-5]\d)$/.exec(
      text,
    );
  if (!match) return { problem };
  const [, count, many, one, on, time] = match;
  const unit = many ?? one;
  const interval = Number(count ?? 1);

  if (unit === "day") {
    return on === undefined
      ? { result: { unit, interval, time } }
      : { problem };
  }
  if (unit === "week") {
    const weekdays = WEEKDAYS.filter((day) => on?.split(", ").includes(day));
    return weekdays.length > 0 && weekdays.join(", ") === on
      ? { result: { unit, interval, weekdays, time } }
      : { problem: `${problem}, with the days from mon to sun in order` };
  }
  // Every month has these.
  const day = Number(/^day ([1-9]|1\d|2[0-8])$/.exec(on)?.[1]);
  return day
    ? { result: { unit, interval, day, time } }
    : { problem: `${problem}, with a day from 1 to 28` };
}

/**
 * Finds what a reader wouldn't notice, or what sends an agent or a browser to
 * somewhere else. It catches mistakes and simple tricks. It doesn't replace
 * reading the text.
 */
export function checkText(fileName, text) {
  const problems = [];
  const hidden =
    /(?![\n ])[\p{C}\p{Z}\p{Default_Ignorable_Code_Point}\u2800]/u.exec(text);
  if (hidden) {
    const code = hidden[0].codePointAt(0).toString(16).padStart(4, "0");
    const line = text.slice(0, hidden.index).split("\n").length;
    problems.push(`line ${line} has a hidden character, U+${code}`);
  }
  if (/\S{201}/.test(text)) {
    problems.push("has over 200 characters in a row without a space");
  }
  const { emptyLines, spaces } = LIMITS;
  if (new RegExp(`^(?: *\\n){${emptyLines + 1}}`, "m").test(text)) {
    problems.push(`has more than ${emptyLines} empty lines in a row`);
  }
  if (new RegExp(` {${spaces + 1}}`).test(text)) {
    problems.push(`has more than ${spaces} spaces in a row`);
  }
  // These two can write an address in a way that the checks below don't see.
  if (text.includes("\\")) problems.push("has a backslash");
  for (const [entity, name] of text.matchAll(/&(?:#|([a-z][a-z\d]*);)/gi)) {
    if (!ENTITIES.includes(name)) problems.push(`"${entity}" can't be used`);
  }
  for (const address of addresses(text)) {
    problems.push(`"${address}" goes to somewhere other than example.com`);
  }
  if (/\b(?:javascript|vbscript|mailto):|\bdata:[a-z]+\//i.test(text)) {
    problems.push("has a javascript:, mailto: or data: address");
  }
  const tags = [...text.matchAll(/<\/?([a-z][^\s/>]*)/gi)].map(
    ([, tag]) => tag,
  );
  if (fileName.endsWith(".html")) {
    for (const tag of new Set(tags)) {
      if (!TAGS.has(tag)) problems.push(`<${tag}> can't be used`);
    }
    if (
      /\bon[a-z]+\s*=|http-equiv|url\(|@import/i.test(text) ||
      HIDES.test(text)
    ) {
      problems.push("has something that runs, loads or hides something");
    }
    problems.push(...checkTags(text));
  } else if (tags.length > 0) {
    problems.push("has HTML in it, which is only for .html files");
  } else if (/<[!?]/.test(text)) {
    problems.push("has a comment that is not shown");
  }
  if (fileName.endsWith(".md")) problems.push(...checkMarkdown(text));
  return problems;
}

/** Browsers read more as a tag or a comment than people expect. */
function checkTags(text) {
  const problems = [];
  if (
    text.includes("/*") ||
    /<(?:[!?]|\/(?![a-z]))/i.test(text.replace(DOCTYPE, ""))
  ) {
    problems.push("has a comment that is not shown");
  }
  for (const { index } of text.matchAll(/<\/?[a-z]/gi)) {
    const [tag] = TAG.exec(text.slice(index)) ?? [];
    const line = text.slice(0, index).split("\n").length;
    if (!tag) {
      // A browser takes a line break out of an address, and then it is another.
      problems.push(`line ${line} has a tag that doesn't end on that line`);
    } else if (/[\s"'/]hidden\b/i.test(tag)) {
      problems.push(`line ${line} has something hidden`);
    }
  }
  return problems;
}

function addresses(text) {
  const links = text.match(
    /(?:\b[a-z][a-z\d+.-]*:)?\/{2,}[^\s"'()<>`]*|\bhttps?:[^\s"'()<>`]*|\bwww\.[^\s"'()<>`]*/gi,
  );
  const emails = text.match(/[^\s"'()<>`:]+@[^\s"'()<>`,]+\.[a-z]+/gi);
  return [
    ...(links ?? []).filter((link) => hostOf(link) !== "example.com"),
    ...(emails ?? []).filter((email) => !email.endsWith("@example.com")),
  ];
}

function hostOf(link) {
  return URL.parse(link, "https://none.invalid")?.hostname;
}

function checkMarkdown(text) {
  const problems = [];
  let inCode = false;
  let before = "";
  // Without the fields, which are lines right under each other.
  const body = text.replace(/^---\n[^]*?\n---\n/, (fields) =>
    fields.replace(/[^\n]/g, ""),
  );
  body.split("\n").forEach((line, index) => {
    const at = `line ${index + 1}`;
    // Only in this form, so that it is clear what is code. Markdown doesn't show
    // what comes after the first word.
    const isFence = inCode ? line === "```" : /^```[a-z]*$/.test(line);
    if (isFence) inCode = !inCode;
    else if (/```|~~~/.test(line)) {
      problems.push(
        `${at} has to begin with \`\`\` and at most one word after it, such as \`\`\`csv`,
      );
    } else if (!inCode) {
      // Markdown keeps these to itself, so nobody who reads the page sees them.
      // They can also be in a list or a quote.
      if (/^(?:\s|[-*+>]|\d+[.)])*\[[^\]]*\]:/.test(line)) {
        problems.push(`${at} isn't shown`);
      }
      // Back Office shows every line break.
      const startsSomething = /^\s*(?:[-*] |\d+\. |#{1,4} |> |\|)/.test(line);
      if (before.trim() && line.trim() && !startsSomething) {
        problems.push(
          `${at} has to be on the line before it, or after an empty line`,
        );
      }
    }
    before = isFence ? "" : line;
  });
  return problems;
}

/** Null when it isn't UTF-8. Keeps a byte order mark, which is hidden too. */
function decode(bytes) {
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
      bytes,
    );
  } catch {
    return null;
  }
}

/** The kinds that can also be UTF-8. Nobody can read such a file in Back Office. */
function startsLikePicture(bytes) {
  return /^(?:GIF8[79]a|RIFF[^]{4}WEBP|[^]{4}ftypavi[fs])/.test(
    bytes.toString("latin1", 0, 12),
  );
}

/** The same on every machine, whatever its language. */
function sorted(entries) {
  return entries.sort((a, b) => (a.name < b.name ? -1 : 1));
}

function sha256(text) {
  return createHash("sha256").update(text).digest("hex");
}
