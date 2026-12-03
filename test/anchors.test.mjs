// What an anchor names: the passage of a heading or of an `<a id>`, and that a name names one place.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { check } from "../src/check.mjs";
import { parseMarkdown, withoutFences } from "../src/markdown.mjs";

const passage = (lines, anchor = "x") => parseMarkdown(lines.join("\n")).passage(anchor);

const PASSAGES = [
  ["a paragraph after a blank line", ['<a id="x"></a>', "", "One.", "", "Two."], "One."],
  ["a whole list", ['<a id="x"></a>', "", "- a", "- b", "", "Two."], "- a\n- b"],
  ["a table", ['<a id="x"></a>', "", "| a |", "|---|", "| 1 |", "", "Two."], "| a |\n|---|\n| 1 |"],
  ["a code block", ['<a id="x"></a>', "", "```", "code", "```", "", "Two."], "```\ncode\n```"],
  ["a list with no blank line before it", ['<a id="x"></a>', "- a", "- b"], "- a\n- b"],
  ["the section of the heading that follows", ['<a id="x"></a>', "", "## H", "", "One.", "", "### Sub", "", "Two.", "", "## Next"], "## H\n\nOne.\n\n### Sub\n\nTwo.\n"],
  ["past comments and other anchors on their own lines", ['<a id="x"></a>', "", "<!-- pin: a.py@000000000000 -->", "", '<a name="y"></a>', "", "One."], "One."],
  ["the block after a tag with no closing tag", ['<a id="x">', "", "One."], "One."],
  ["nothing at the end of the file", ["One.", "", '<a id="x"></a>'], ""],
  ["nothing past the end of its list item", ['- <a id="x"></a>', "- Two."], ""],
  ["the next block of its list item", ['- <a id="x"></a>', "", "  One.", "", "- Two."], "One."],
  ["the paragraph it is written in, when that has text", ['Text <a id="x"></a> here.', "", "Two."], 'Text <a id="x"></a> here.'],
  ["the paragraph it is written on, with no blank line", ['<a id="x"></a>', "One.", "", "Two."], '<a id="x"></a>\nOne.'],
  ["the section of the heading it is written in", ['## <a id="x"></a>1. Cache', "", "One.", "", "## Next"], '## <a id="x"></a>1. Cache\n\nOne.\n'],
  ["the first of id and name in one tag", ['<a id="x" name="other"></a>', "", "One."], "One."],
];
for (const [name, lines, expected] of PASSAGES) test(`an anchor names ${name}`, () => assert.equal(passage(lines), expected));

test("an anchor in a comment or in code is none; other tags' ids are none", () => {
  for (const lines of [['<!-- <a id="x"></a> -->'], ["```", '<a id="x"></a>', "```"], ['`<a id="x"></a>`'], ['<span id="x">a</span>'], ['<a data-id="x"></a>'], ['<abbr name="x">a</abbr>']]) {
    assert.equal(passage(lines), undefined, lines.join("|"));
  }
});

test("a comment opener in a quoted value does not make a tag's block something to see", () => {
  assert.equal(passage(['<a id="x" title="<!--"></a>', "", "One."]), "One.");
});

test("a heading's anchor leaves out HTML in the heading", () => {
  assert.equal(passage(['## <a id="c"></a>1. Cache <!-- note -->', "", "One."], "1-cache")?.includes("One."), true);
});

test("an explicit id with capitals is reached by a link in small letters", () => {
  assert.equal(passage(['<a id="CamelCase"></a>', "", "One."], "camelcase"), "One.");
});

const CHECK = "anchors are unique in a document";

async function anchorFindings(files) {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-anchors-"));
  try {
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      writeFileSync(join(root, file), text);
    }
    const results = await check(root, { entries: ["README.md"], history: { dir: "old", banner: "OUT", erratum: "## Erratum " } });
    const one = results.find((result) => result.name.startsWith(CHECK));
    assert.ok(one, `no check named "${CHECK}"`);
    return one.findings.map(({ code, file, line }) => `${code} ${file} ${line}`);
  } finally { rmSync(root, { recursive: true, force: true }); }
}
const one = (body) => anchorFindings({ "README.md": `# p\n\n${body}\n` });

test("a name declared twice, or taken from a heading, is reported", async () => {
  assert.deepEqual(await one('<a id="d"></a>a\n\n<a id="d"></a>b'), ["anchor-duplicate README.md 5"]);
  assert.deepEqual(await one('<a id="d"></a>a\n\n<a name="D"></a>b'), ["anchor-duplicate README.md 5"]);
  assert.deepEqual(await one('<a id="foo"></a>a\n\n## Foo'), ["anchor-duplicate README.md 3"]);
  assert.deepEqual(await one('<a id="limits-1"></a>a\n\n## Limits\n\n## Limits'), ["anchor-duplicate README.md 3"]);
});

test("what names one place is not reported", async () => {
  for (const body of [
    '<a id="ok" name="ok"></a>a',
    '<a id="Ok" name="ok"></a>a',
    '<!-- <a id="ok"></a> -->\n\n<a id="ok"></a>a',
    '```\n<a id="ok"></a>\n```\n\n<a id="ok"></a>a',
    '<svg><linearGradient id="ok"/></svg>\n\n<a id="ok"></a>a',
    '<a id="cache"></a>\n\n## Cache',
    '## <a id="cache"></a>Cache',
    "## Limits\n\n## Limits",
  ]) assert.deepEqual(await one(body), [], body);
});

test("documents may share a name, and history is looked at only where a link leads to it", async () => {
  const twice = '<a id="d"></a>a\n\n<a id="d"></a>b\n';
  const files = { "README.md": '# p\n\n<a id="d"></a>a\n\n[o](other.md#d)\n', "other.md": '<a id="d"></a>a\n', "old/o.md": `# O\n\nOUT\n\n${twice}` };
  assert.deepEqual(await anchorFindings(files), []);
  assert.deepEqual(await anchorFindings({ ...files, "README.md": "# p\n\n[o](old/o.md#d)\n" }), ["link-anchor-ambiguous README.md 3"]);
});

test("text in a quoted value, or in a script, declares no anchor", () => {
  for (const line of [`<a title='examples: id="phantom"' id="real"></a>`, `<div title='<a id="phantom">'><a id="real"></a></div>`, `<script>"<a id='phantom'>"</script><a id="real"></a>`, `<a data-x="1>" id="real"></a>`]) {
    assert.equal(passage([line], "phantom"), undefined, line);
    assert.notEqual(passage([line], "real"), undefined, line);
  }
});

test("a heading in a quote or a list item does not end the section around it", () => {
  const lines = ["# Top", "", "> # Nested", ">", "> in", "", "- ## Item", "", "after", "", "# Next"];
  assert.equal(passage(lines, "top"), lines.slice(0, 10).join("\n"));
  assert.equal(passage(lines, "nested"), "> # Nested\n>\n> in");
});

test("a link into history looked at for ambiguity is counted", async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-anchors-"));
  try {
    mkdirSync(join(root, "old"));
    writeFileSync(join(root, "old/o.md"), '# O\n\nOUT\n\n<a id="d"></a>a\n');
    writeFileSync(join(root, "README.md"), "[o](old/o.md#d)\n");
    const results = await check(root, { history: { dir: "old", banner: "OUT", erratum: "## Erratum " }, pathPrefixes: ["x/"], gonePaths: ["x/gone/"] });
    assert.equal(results.find((one) => one.name.startsWith(CHECK)).checked, 1);
    assert.equal(results.find((one) => one.name.startsWith("paths named")).checked, 1);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a decisions file outside the current documents is looked at for ambiguous landings too", async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-anchors-"));
  try {
    mkdirSync(join(root, "old")); mkdirSync(join(root, "dec"));
    writeFileSync(join(root, "old/o.md"), '# O\n\nOUT\n\n<a id="d"></a>a\n\n<a id="d"></a>b\n');
    writeFileSync(join(root, "dec/d.md"), "# D\n\n| Id | W | D | Status | Landing |\n|---|---|---|---|---|\n| X-1 | a | b | withdrawn | [o](../old/o.md#d) |\n");
    writeFileSync(join(root, "README.md"), "# p\n");
    const results = await check(root, { ignore: ["dec"], decisions: { file: "dec/d.md", id: "X-" }, history: { dir: "old", banner: "OUT", erratum: "## Erratum " } });
    assert.deepEqual(results.find((one) => one.name.startsWith(CHECK)).findings.map((one) => one.code), ["link-anchor-ambiguous"]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a tag whose name only starts like script, style or textarea hides no anchor", () => {
  for (const name of ["script-x", "style-guide", "textarea-box"]) {
    assert.notEqual(passage([`<div><${name}><a id="real"></a></${name}></div>`], "real"), undefined, name);
  }
});

test("a value written without quotes declares a name too", async () => {
  assert.equal(passage(["<a id=x></a>", "", "One."]), "One.");
  assert.equal(passage(["<a class=c name=x>", "", "One."]), "One.");
  assert.deepEqual(await one('<a id=x></a>a\n\n<a id="x"></a>b'), ["anchor-duplicate README.md 5"]);
});

test("a character reference in a value is read as HTML reads it", async () => {
  for (const value of ['"&#120;"', '"&#120"', '"&#x78;"', "&#120;"]) assert.equal(passage([`<a id=${value}></a>`, "", "One."]), "One.", value);
  assert.equal(passage(['<a id="&#x80;"></a>', "", "One."], "€"), "One.");
  assert.equal(passage(['<a id="a&amp;b"></a>', "", "One."], "a&b"), "One.");
  assert.equal(passage(['<a id="Q&A"></a>', "", "One."], "q&a"), "One.");
  assert.deepEqual(await one('<a id="&#120"></a>a\n\n<a id="x"></a>b'), ["anchor-duplicate README.md 5"]);
});

test("of an attribute written twice in one tag, only the first counts", () => {
  for (const tag of ['<a id="real" id="x">', '<a id="" id="x">', '<a ID="real" id="x">']) assert.equal(passage([`${tag}</a>`, "", "One."]), undefined, tag);
  assert.equal(passage(['<a id="real" id="other" name="x"></a>', "", "One."]), "One.");
});

test("a comment ends where HTML ends it, so what follows is read", () => {
  for (const comment of ["<!-- hidden --!>", "<!-->", "<!--->"]) {
    assert.equal(passage(["<div>", comment, '<a id="x"></a>Other.', "</div>"]) === undefined, false, comment);
  }
});

test("what HTML reads as text or as a comment declares no anchor", () => {
  for (const html of ['<iframe><a id="x"></a></iframe>', '<div><xmp><a id="x"></a></xmp></div>', '<div><noembed><a id="x"></a></noembed></div>', '<title><a id="x"></a></title>', '<div><?pi <a id="x"> ?></div>', '<div><!foo <a id="x"></div>', '<div></div title="><a id=x>">', '<script>"<!--<script>"</script><a id="x"></a></script>']) {
    assert.equal(passage([html]), undefined, html);
  }
  assert.equal(passage(['<svg><style/></svg><a id="x"></a>Here.']), '<svg><style/></svg><a id="x"></a>Here.');
});

test("a tag written over several lines, after CRLF lines, is reported on the line it starts", async () => {
  assert.deepEqual(await anchorFindings({ "README.md": '# p\r\n\r\n<div>\r\n<a id="d"></a>\r\n<a\r\n  id="d"></a>\r\n</div>\r\n' }), ["anchor-duplicate README.md 5"]);
});

test("an anchor is one only where HTML puts an element: not in a template, in CDATA, or in text inside SVG and MathML", () => {
  const anchor = '<a id="x"></a>';
  for (const html of [
    `<div><svg><foreignObject><style>${anchor}</style></foreignObject></svg></div>`,
    `<div><svg><desc><script>"${anchor}"</script></desc></svg></div>`,
    `<div><math><mtext><textarea>${anchor}</textarea></mtext></math></div>`,
    `<div><svg><![CDATA[ 1 > 0 ${anchor} ]]></svg></div>`,
    `<div><template>${anchor}</template></div>`,
    '<div><svg><a name="x"></a></svg></div>',
  ]) assert.equal(passage([html]), undefined, html);
  assert.notEqual(passage(['<div><svg><a id="x"></a></svg></div>']), undefined);
});

test("an anchor HTML rebuilds in the next paragraph is still declared once", async () => {
  assert.deepEqual(await one('<div><p><a id="x">One</p><p>Two</p></div>'), []);
});

test("a link fragment is matched as written first, then percent-decoded", () => {
  assert.equal(passage(['<a id="%78"></a>', "", "One.", "", '<a id="x"></a>', "", "Two."], "%78"), "One.");
  assert.equal(passage(['<a id="x"></a>', "", "Two."], "%78"), "Two.");
});

// Defect 33: the parser drops a leading byte order mark from its offsets; what is cut from the text must not shift.
test("a byte order mark shifts no comment and no code", () => {
  const parsed = parseMarkdown("\uFEFF<!-- x -->\n\nsee `x` end\n");
  assert.deepEqual(parsed.htmlComments.map(({ raw, open }) => ({ raw, open })), [{ raw: "<!-- x -->", open: false }]);
  assert.equal(parsed.withoutCode.split("\n")[2], "see     end");
});

// Defect 33, the other parser paths: every offset the parser gives lands on the text as written, and a byte order mark
// changes nothing the Markdown means.
test("a byte order mark shifts no link target and changes no first block", async () => {
  const { rewriteDestinations, withoutLinkTargets } = await import("../src/markdown.mjs");
  assert.equal(withoutLinkTargets("\uFEFFUse [abc](one.md) now.\n"), "\uFEFFUse \u0001[abc\u0001\"\u0001] now.\n");
  assert.equal(rewriteDestinations("\uFEFFUse [abc](one.md) now.\n", () => "two.md"), "\uFEFFUse [abc](two.md) now.\n");
  for (const text of ["   # Title\n", "   - one\n", "   <div>x</div>\n"]) {
    const types = (source) => parseMarkdown(source).tree.children.map((node) => node.type);
    assert.deepEqual(types(`\uFEFF${text}`), types(text), text);
  }
  assert.deepEqual(parseMarkdown("\uFEFF   # Title\n").anchors.map((one) => one.name), ["title"]);
});

test("a byte order mark is not part of the first line's text", () => {
  assert.equal(parseMarkdown("\uFEFF## Landed\n\nD-1.\n").sections[0].line, "## Landed");
});

// Defect 33: a byte order mark at the start is not text, so a fence on the first line still opens there.
test("a fence on the first line is a fence after a byte order mark too", () => {
  assert.equal(withoutFences("﻿```\nD-99\n```\n"), "﻿\n\n\n");
  assert.equal(withoutFences("```\nD-99\n```\n"), "\n\n\n");
});
