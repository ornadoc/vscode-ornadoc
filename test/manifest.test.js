'use strict';
// The extension runs the program named by ornadoc.path. A repository must not be
// able to choose that program through its own .vscode/settings.json.
const { test } = require('node:test');
const assert = require('node:assert');
const pkg = require('../package.json');

test('ornadoc.path can only be set in user settings', () => {
  assert.strictEqual(pkg.contributes.configuration.properties['ornadoc.path'].scope, 'machine');
});

test('untrusted workspaces cannot change ornadoc.path', () => {
  const cap = pkg.capabilities && pkg.capabilities.untrustedWorkspaces;
  assert.ok(cap, 'capabilities.untrustedWorkspaces is declared');
  assert.strictEqual(cap.supported, 'limited');
  assert.deepStrictEqual(cap.restrictedConfigurations, ['ornadoc.path']);
});

test('control: other settings stay per workspace', () => {
  assert.strictEqual(pkg.contributes.configuration.properties['ornadoc.validate'].scope, undefined);
});

test('the editor title view menu offers text, side by side and preview, for .orna and .md', () => {
  const src = require('node:fs').readFileSync(require.resolve('../extension.js'), 'utf8');
  const title = pkg.contributes.menus['editor/title'].find((m) => m.submenu === 'ornadoc.view');
  assert.ok(title, 'view submenu is in the editor title bar');
  assert.match(title.when, /ornadoc\|markdown/);
  assert.match(title.when, /activeWebviewPanelId == 'ornadocPreview'/);
  const cmds = pkg.contributes.menus['ornadoc.view'].map((m) => m.command);
  assert.deepStrictEqual(cmds, ['ornadoc.showText', 'ornadoc.previewToSide', 'ornadoc.preview']);
  for (const c of cmds) {
    assert.ok(pkg.contributes.commands.some((d) => d.command === c), c + ' is declared');
    assert.ok(src.includes(`registerCommand('${c}'`), c + ' is registered');
  }
});
