'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { parseError, prepareHtml, resolveBinary } = require('../lib');

test('parseError takes the most precise line of this document', () => {
  assert.deepStrictEqual(parseError('orna: -: line 3: unknown block "bx"\n'), { line: 2, message: 'unknown block "bx"' });
  assert.deepStrictEqual(parseError('orna: -: line 2: box: line 5: unknown property "colr"'), { line: 4, message: 'unknown property "colr"' });
  // numbers inside an included file are not lines of this document
  assert.deepStrictEqual(parseError('orna: -: line 7: include: in _nav.orna: line 2: unknown block "x"'),
    { line: 6, message: 'include: in _nav.orna: line 2: unknown block "x"' });
  assert.deepStrictEqual(parseError('orna: -: front matter theme: unknown theme "neon"'), { line: 0, message: 'front matter theme: unknown theme "neon"' });
  assert.strictEqual(parseError('  '), null);
});

test('prepareHtml adds CSP and base', () => {
  const out = prepareHtml('<html><head><title>x</title></head></html>', 'vscode-webview://a/"b/', 'vscode-resource:');
  assert.match(out, /<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src vscode-resource: https: data:;/);
  assert.match(out, /script-src 'unsafe-inline'/);
  assert.match(out, /<base href="vscode-webview:\/\/a\/&quot;b\/">/);
});

test('prepareHtml saves the state that restores the preview, without breaking out of the script', () => {
  const out = prepareHtml('<head></head>', 'b/', 'c', { uri: 'file:///a/</script>.orna' });
  assert.match(out, /<script>acquireVsCodeApi\(\)\.setState\(\{"uri":"file:\/\/\/a\/\\u003c\/script>\.orna"\}\)<\/script>/);
  assert.doesNotMatch(prepareHtml('<head></head>', 'b/', 'c'), /setState/);
});

test('findRoot picks the nearest site folder inside the workspace', () => {
  const { findRoot } = require('../lib');
  const files = new Set(['/ws/site/index.orna', '/ws/index.md', '/other/index.orna']);
  const exists = (f) => files.has(f);
  assert.strictEqual(findRoot('/ws/site/docs/api', '/ws', exists), '/ws/site');
  assert.strictEqual(findRoot('/ws/site', '/ws', exists), '/ws/site');
  assert.strictEqual(findRoot('/ws/notes', '/ws', exists), '/ws');
  assert.strictEqual(findRoot('/ws/a/b', '/ws/a', exists), '/ws/a/b'); // never above the workspace folder
  assert.strictEqual(findRoot('/other/x', '/ws', exists), '/other/x'); // outside the workspace
  assert.strictEqual(findRoot('/ws/site/docs', undefined, exists), '/ws/site/docs');
});

// A repository must not be able to plant the program the extension runs: no
// lookup in the working folder, in relative PATH entries or in the workspace.
test('resolveBinary never picks a program from the workspace', () => {
  const files = new Set(['/repo/orna', '/repo/bin/orna', '/usr/local/bin/orna', 'C:\\repo\\orna.exe', 'C:\\Go\\bin\\orna.exe']);
  const exists = (f) => files.has(f);
  const linux = { platform: 'linux', workspaceDirs: ['/repo'], exists };
  assert.strictEqual(resolveBinary('orna', { ...linux, pathEnv: '.:bin:/repo/bin:/usr/local/bin' }), '/usr/local/bin/orna');
  assert.strictEqual(resolveBinary('orna', { ...linux, pathEnv: '.:/repo/bin' }), null);
  assert.strictEqual(resolveBinary('./orna', { ...linux, pathEnv: '/usr/local/bin' }), null);
  const win = { platform: 'win32', workspaceDirs: ['C:\\Repo'], exists };
  assert.strictEqual(resolveBinary('orna', { ...win, pathEnv: 'C:\\repo;C:\\Go\\bin' }), 'C:\\Go\\bin\\orna.exe');
  // control: an absolute path chosen in user settings is used as is
  assert.strictEqual(resolveBinary('/opt/orna/orna', { ...linux, pathEnv: '' }), '/opt/orna/orna');
});
