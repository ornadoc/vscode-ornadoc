'use strict';
// Tokenizes a sample with VS Code's TextMate engine and the real Markdown/YAML
// grammars from a local VS Code install. Skips when they are not available.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

// VSCODE_EXTENSIONS: a folder with VS Code's markdown-basics/ and yaml/ extensions (CI checks them out).
const vscodeExt = [process.env.VSCODE_EXTENSIONS, '/usr/share/code/resources/app/extensions', '/Applications/Visual Studio Code.app/Contents/Resources/app/extensions']
  .filter(Boolean)
  .find((p) => fs.existsSync(p));
let tm, onig;
try {
  tm = require('vscode-textmate');
  onig = require('vscode-oniguruma');
} catch {
  /* dev dependencies not installed */
}

test('grammar scopes', { skip: !vscodeExt || !tm ? 'needs VS Code and npm install' : false }, async () => {
  const wasm = fs.readFileSync(path.join(path.dirname(require.resolve('vscode-oniguruma')), 'onig.wasm')).buffer;
  await onig.loadWASM(wasm);
  const files = {
    'text.ornadoc': path.join(__dirname, '../syntaxes/ornadoc.tmLanguage.json'),
    'ornadoc.injection': path.join(__dirname, '../syntaxes/ornadoc.injection.json'),
    'text.html.markdown': path.join(vscodeExt, 'markdown-basics/syntaxes/markdown.tmLanguage.json'),
    'source.yaml': path.join(vscodeExt, 'yaml/syntaxes/yaml.tmLanguage.json'),
    'source.yaml.embedded': path.join(vscodeExt, 'yaml/syntaxes/yaml-embedded.tmLanguage.json'),
  };
  for (const v of ['1.0', '1.1', '1.2', '1.3']) files['source.yaml.' + v] = path.join(vscodeExt, `yaml/syntaxes/yaml-${v}.tmLanguage.json`);
  const registry = new tm.Registry({
    onigLib: Promise.resolve({ createOnigScanner: (s) => new onig.OnigScanner(s), createOnigString: (s) => new onig.OnigString(s) }),
    loadGrammar: async (scope) => (files[scope] && fs.existsSync(files[scope]) ? tm.parseRawGrammar(fs.readFileSync(files[scope], 'utf8'), files[scope]) : null),
    getInjections: (scope) => (scope === 'text.ornadoc' ? ['ornadoc.injection'] : []),
  });
  const grammar = await registry.loadGrammar('text.ornadoc');
  const lines = [
    '---', 'title: Hi', '---', '',
    '::: box warning title:"Heads up" color:#000',
    'Text with :badge[New]{success} and {{company}} and $x^2$ costs $5.',
    '- list :kbd[Ctrl+C]',
    ':::', '',
    '```openapi', 'openapi: 3.0.0', '```',
    '```js', 'const a = ":badge[no]";', '```',
  ];
  const scopesOf = {};
  let state = tm.INITIAL;
  lines.forEach((line, i) => {
    const r = grammar.tokenizeLine(line, state);
    r.tokens.forEach((t) => {
      scopesOf[`${i}:${line.slice(t.startIndex, t.endIndex)}`] = t.scopes.join(' ');
    });
    state = r.ruleStack;
  });
  const has = (key, scope) => assert.ok((scopesOf[key] || '').includes(scope), `${key} -> ${scopesOf[key]} should include ${scope}`);
  has('1:title', 'entity.name.tag.yaml');
  has('4:box', 'entity.name.tag.block.ornadoc');
  has('4:title', 'entity.other.attribute-name.ornadoc');
  has('4:"Heads up"', 'string.unquoted.attribute-value.ornadoc');
  has('5:badge', 'entity.name.tag.inline.ornadoc');
  has('5:New', 'string.other.label.ornadoc');
  has('5:{{company}}', 'variable.other.ornadoc');
  has('5:$x^2$', 'markup.math.inline.ornadoc');
  has('6:kbd', 'entity.name.tag.inline.ornadoc');
  has('7::::', 'punctuation.definition.tag.ornadoc');
  has('10:openapi', 'entity.name.tag.yaml');
  assert.ok(!Object.keys(scopesOf).some((k) => k.startsWith('13:') && scopesOf[k].includes('entity.name.tag.inline.ornadoc')),
    'no ornadoc highlighting inside other code blocks');
});

test('.ornarc grammar scopes', { skip: !tm ? 'needs npm install' : false }, async () => {
  const wasm = fs.readFileSync(path.join(path.dirname(require.resolve('vscode-oniguruma')), 'onig.wasm')).buffer;
  await onig.loadWASM(wasm).catch(() => {}); // already loaded by the test above
  const file = path.join(__dirname, '../syntaxes/ornarc.tmLanguage.json');
  const registry = new tm.Registry({
    onigLib: Promise.resolve({ createOnigScanner: (s) => new onig.OnigScanner(s), createOnigString: (s) => new onig.OnigString(s) }),
    loadGrammar: async (scope) => (scope === 'source.ornarc' ? tm.parseRawGrammar(fs.readFileSync(file, 'utf8'), file) : null),
  });
  const grammar = await registry.loadGrammar('source.ornarc');
  const scopes = {};
  let state = tm.INITIAL;
  ['# brand colors', 'accent: #be185d', '--brand: #0f766e', 'footer: {{company}} - {page}', 'accent: #be185d # brand', 'title: "A # B" # quoted', 'title: Issue #42'].forEach((line, i) => {
    const r = grammar.tokenizeLine(line, state);
    r.tokens.forEach((t) => { scopes[`${i}:${line.slice(t.startIndex, t.endIndex).trim()}`] = t.scopes.join(' '); });
    state = r.ruleStack;
  });
  const has = (key, scope) => assert.ok((scopes[key] || '').includes(scope), `${key} -> ${scopes[key]} should include ${scope}`);
  has('0:# brand colors', 'comment.line');
  has('1:accent', 'entity.name.tag.ornarc');
  has('1:#be185d', 'constant.other.color');
  has('2:--brand', 'variable.other.css');
  has('3:{{company}}', 'variable.parameter');
  has('3:{page}', 'variable.parameter');
  has('4:#be185d', 'constant.other.color');
  has('4:# brand', 'comment.line');
  has('5:"A # B"', 'string.quoted');
  has('5:# quoted', 'comment.line');
  assert.ok(!Object.keys(scopes).some((k) => k.startsWith('6:') && scopes[k].includes('comment')), 'Issue #42 is not a comment');
});
