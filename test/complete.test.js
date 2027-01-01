'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { completionsAt, configVars } = require('../complete');

// Suggestions at the end of `text` (the cursor is after its last character).
function at(text, opts = {}) {
  const lines = text.split('\n');
  const res = completionsAt(text, lines.length - 1, lines[lines.length - 1].length, opts);
  return res ? res.items.map((i) => i.label) : [];
}
const has = (list, ...want) => want.forEach((w) => assert.ok(list.includes(w), `missing ${w} in ${list.slice(0, 40)}`));
const lacks = (list, ...bad) => bad.forEach((b) => assert.ok(!list.includes(b), `unexpected ${b}`));

test('front matter: root keys and groups, then the keys of the group the line is in', () => {
  const root = at('---\n');
  has(root, 'title', 'layout', 'theme', 'pdf', 'vars', 'seo', 'website');
  lacks(root, 'accent', 'size', 'page-size', 'footer-right');
  has(at('---\ntheme:\n  '), 'name', 'accent', 'font-family', 'background-image');
  lacks(at('---\ntheme:\n  '), 'size');
  has(at('---\ntheme:\n  name: '), 'light', 'dark', 'auto', 'sepia', 'ocean');
  has(at('---\ntheme:\n  name: dark\n  # comment\n  acc'), 'accent');
  has(at('---\npdf:\n  '), 'size', 'margin', 'header-left', 'footer-right');
  has(at('---\npdf:\n  size: '), 'A4', 'letter', 'A4 landscape');
  has(at('---\nseo:\n  '), 'description', 'url');
  assert.deepStrictEqual(at('---\nvars:\n  '), [], 'vars: takes any name');
  has(at('---\nlayout: '), 'slides');
  assert.strictEqual(completionsAt('---\nth', 1, 2).items.find((i) => i.label === 'theme').insert, 'theme:\n  ', 'a group opens an indented line');
  assert.deepStrictEqual(at('---\ntitle: x\n---\nthe'), [], 'no keys after the front matter');
});

test('.ornarc files get the same keys, and comments get nothing', () => {
  has(at('the', { config: true }), 'theme', 'pdf', 'vars');
  has(at('theme:\n  name: ', { config: true }), 'dark');
  assert.deepStrictEqual(at('# a comment ', { config: true }), []);
});

test('build: settings, and lists of values', () => {
  const build = (l) => at('build:\n' + l, { config: true });
  assert.deepStrictEqual(build('  '), ['incremental-build', 'asset-hash']);
  assert.deepStrictEqual(build('  asset-hash: '), ['true', 'false', 'images', 'fonts', 'css', 'js']);
  assert.deepStrictEqual(build('  asset-hash: images, '), ['fonts', 'css', 'js'], 'what the list does not have yet');
  const line = '  asset-hash: images, fo';
  assert.strictEqual(completionsAt('build:\n' + line, 1, line.length, { config: true }).word, 'fo', 'replaces only the last one');
});

test('formulas are variables, and data files are not', () => {
  assert.deepStrictEqual(configVars('data:\n  deals: deals.csv\ncalc:\n  won: sum(deals.Value) | $0,0\n'), ['won']);
  has(at('::: chart bar '), 'where', 'group', 'right-axis', 'horizontal');
  has(at('```csv '), 'total', 'subtotal', 'highlight');
});

test('comments after a value or a group name', () => {
  has(at('---\ntheme: # colors\n  '), 'name', 'accent');
  assert.deepStrictEqual(at('---\ntheme:\n  name: dark # '), [], 'nothing inside a comment');
  assert.deepStrictEqual(at('---\ntheme: # '), []);
  assert.deepStrictEqual(configVars('vars: # mine\n  company: Acme # us\n'), ['company']);
});

test('blocks, their words, options and properties', () => {
  has(at('::: '), 'box', 'card', 'grid', 'chart', 'tabs', 'nav', 'include');
  has(at('::: ca'), 'card');
  const box = at('::: box ');
  has(box, 'warning', 'title', 'background-color', 'border-radius');
  lacks(box, 'href', 'src');
  lacks(at('::: box title:"x" '), 'title');
  has(at('::: chart '), 'bar', 'pie', 'stacked', 'colors', 'src', 'legend');
  has(at('::: chart bar legend:'), 'bottom');
  has(at('::: figure align:'), 'center', 'left', 'right');
  has(at('::: button '), 'href');
  assert.deepStrictEqual(at(':::'), [], 'closing line');
});

test('CSS variables from the front matter and the config are offered as values', () => {
  has(at('---\ntheme:\n  --brand: #f00\n---\n::: card background-color:', { vars: ['--accent2'] }), 'var(--brand)', 'var(--accent2)', 'var(--accent)');
});

test('inline elements and their words', () => {
  has(at('Status: :ba'), 'badge');
  has(at('Press :'), 'badge', 'kbd', 'mark', 'span', 'icon', 'fa', 'qr');
  has(at('Done :badge[ok]{'), 'success', 'warning', 'color');
  assert.deepStrictEqual(at('see http:'), [], 'no suggestions inside a URL');
});

test('fences and their options', () => {
  has(at('```'), 'csv', 'excel', 'openapi', 'mermaid', 'qr', 'math', 'js', 'go');
  has(at('```qr '), 'title', 'width');
  has(at('```csv '), 'title', 'search', 'sort', 'delimiter', 'src');
  has(at('```excel '), 'sheet');
});

test('variables from the front matter and the shared config', () => {
  const list = at('---\ntheme:\n  accent: red\nvars:\n  client: Acme\n  theme: Winter\n---\nFor {{', { vars: ['company'] });
  has(list, 'client', 'company', 'title', 'theme');
  lacks(list, 'accent', 'vars');
  lacks(at('---\nvars:\n  client: Acme\n---\nStatus: done\n{{'), 'Status');
});

test('nothing inside fenced code or plain text', () => {
  assert.deepStrictEqual(at('```js\nconst a = {'), []);
  assert.deepStrictEqual(at('```js\nx\n```\nhello wor'), []);
});

test('variables do not double the closing braces the editor already added', () => {
  const text = 'For {{}}';
  const res = completionsAt(text, 0, 6, { vars: ['company'] });
  assert.strictEqual(res.items.find((i) => i.label === 'company').insert, 'company');
  const open = completionsAt('For {{', 0, 6, { vars: ['company'] });
  assert.strictEqual(open.items.find((i) => i.label === 'company').insert, 'company}}');
});

test('configVars reads variable and CSS variable names from a .ornarc', () => {
  assert.deepStrictEqual(configVars('# brand\ntheme:\n  accent: red\n  --brand: #f00\nvars:\n  company: Acme\ntitle: x\n'), ['--brand', 'company']);
});

test('template logic after {{ closes once, whether or not the editor added }}', () => {
  const open = completionsAt('{{ ', 0, 3, {}).items.find((i) => i.label === 'if');
  assert.strictEqual(open.insert, 'if ${1:.name}}}\n$0\n{{ end }}');
  const closed = completionsAt('{{ }}', 0, 3, {}).items.find((i) => i.label === 'if');
  assert.strictEqual(closed.insert, 'if ${1:.name}}}\n$0\n{{ end');
});

test('id and class are offered on blocks and fences, not on inline elements', () => {
  has(at('::: card '), 'id', 'class');
  has(at('```csv '), 'id', 'class');
  assert.deepStrictEqual(at('```js '), ['id', 'class'], 'code takes no other options');
  assert.deepStrictEqual(at('```js id:x '), ['class']);
  assert.deepStrictEqual(at('```js color:'), []);
  lacks(at('A :badge[x]{'), 'id', 'class');
  lacks(at('::: card class:a '), 'class');
});

test('animation properties and their values, on blocks and inline', () => {
  has(at('::: card '), 'animate', 'animate-duration', 'animate-delay', 'animate-repeat');
  has(at('::: chart line animate:'), 'fade', 'pop', 'wipe-right', 'bounce', 'pulse', 'spin', 'draw', 'none');
  has(at('::: card animate:fade animate-repeat:'), 'infinite', '3');
  has(at('::: card animate:fade animate-duration:'), '2s');
  lacks(at('::: card animate:fade '), 'animate');
  has(at('A :span[word]{animate:'), 'fade');
});

test('every block and key the engine accepts', () => {
  has(at('::: '), 'container', 'center', 'section', 'cover', 'pages', 'search', 'theme-toggle', 'steps', 'timeline');
  has(at('::: nav '), 'sticky', 'id');
  has(at('---\n'), 'permalink', 'draft', 'plugins');
  has(at('---\ndraft: '), 'true');
  has(at('---\nwebsite:\n  '), 'name', 'favicon', 'url', 'noindex', 'clean-urls');
});
