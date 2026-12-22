// Ornadoc for VS Code: live preview, errors as you type, export to HTML/PDF.
// Rendering is done by the orna CLI (setting ornadoc.path).
'use strict';
const vscode = require('vscode');
const cp = require('child_process');
const path = require('path');
const fs = require('fs');
const { parseError, prepareHtml, findRoot, resolveBinary } = require('./lib');
const { completionsAt, configVars } = require('./complete');

const INSTALL = 'go install github.com/ornadoc/ornadoc/cmd/orna@latest';
let diagnostics;
const previews = new Map(); // document uri -> WebviewPanel
const PREVIEWABLE = new Set(['ornadoc', 'markdown']); // orna renders Markdown too
const timers = new Map();
let missingShown = false;

function config() {
  return vscode.workspace.getConfiguration('ornadoc');
}

/** The orna program to run, as an absolute path (null: not found). */
function binary() {
  return resolveBinary(config().get('path'), {
    pathEnv: process.env.PATH || process.env.Path || '', platform: process.platform,
    workspaceDirs: (vscode.workspace.workspaceFolders || []).map((f) => f.uri.fsPath),
    exists: (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } },
  });
}

/** The site root of a saved page: "/" paths in includes start there. */
function rootOf(doc) {
  const dir = path.dirname(doc.uri.fsPath);
  const folder = vscode.workspace.getWorkspaceFolder(doc.uri);
  return findRoot(dir, folder && folder.uri.fsPath, fs.existsSync);
}

/** Runs `orna build - -base <dir> -root <site>` on the unsaved text. */
function render(doc) {
  return new Promise((resolve) => {
    const dir = doc.uri.scheme === 'file' ? path.dirname(doc.uri.fsPath) : '';
    const args = ['build', '-'];
    if (dir) args.push('-base', dir, '-root', rootOf(doc));
    const bin = binary();
    if (!bin) return resolve({ missing: true });
    const child = cp.execFile(bin, args, { maxBuffer: 64 * 1024 * 1024, timeout: 30000 },
      (err, stdout, stderr) => {
        if (err && err.code === 'ENOENT') return resolve({ missing: true });
        resolve({ ok: !err, html: stdout, error: stderr || (err && err.message) || '' });
      });
    child.stdin.end(doc.getText());
  });
}

function showMissing() {
  if (missingShown) return;
  missingShown = true;
  vscode.window.showErrorMessage(`Ornadoc: the orna binary was not found. Install it with "${INSTALL}" or set ornadoc.path.`,
    'Copy install command', 'Open settings').then((choice) => {
    if (choice === 'Copy install command') vscode.env.clipboard.writeText(INSTALL);
    if (choice === 'Open settings') vscode.commands.executeCommand('workbench.action.openSettings', 'ornadoc.path');
  });
}

async function update(doc) {
  if (!PREVIEWABLE.has(doc.languageId)) return;
  const panel = previews.get(doc.uri.toString());
  const validate = doc.languageId === 'ornadoc' && config().get('validate'); // plain Markdown gets no Ornadoc errors
  if (!panel && !validate) return;
  const version = doc.version;
  const res = await render(doc);
  if (doc.version !== version) return; // edited while rendering: the newer render shows instead
  if (res.missing) return showMissing();
  if (validate) {
    const err = res.ok ? null : parseError(res.error);
    diagnostics.set(doc.uri, err ? [diagnosticAt(doc, err)] : []);
  }
  if (panel && res.ok) {
    const base = panel.webview.asWebviewUri(vscode.Uri.file(path.dirname(doc.uri.fsPath))).toString() + '/';
    panel.webview.html = prepareHtml(res.html, base, panel.webview.cspSource, { uri: doc.uri.toString() });
  }
}

function diagnosticAt(doc, err) {
  const line = Math.min(err.line, doc.lineCount - 1);
  const d = new vscode.Diagnostic(doc.lineAt(line).range, err.message, vscode.DiagnosticSeverity.Error);
  d.source = 'ornadoc';
  return d;
}

function schedule(doc) {
  const key = doc.uri.toString();
  clearTimeout(timers.get(key));
  timers.set(key, setTimeout(() => update(doc), config().get('delay')));
}

function openPreview(doc, column, preserveFocus = false) {
  const key = doc.uri.toString();
  let panel = previews.get(key);
  if (panel) {
    panel.reveal(column, preserveFocus);
  } else {
    panel = vscode.window.createWebviewPanel('ornadocPreview', 'Preview ' + path.basename(doc.fileName), { viewColumn: column, preserveFocus },
      { ...webviewOptions(doc), retainContextWhenHidden: true });
    adopt(panel, doc);
  }
  update(doc);
}

function adopt(panel, doc) {
  panel.webview.options = webviewOptions(doc);
  panel.onDidDispose(() => previews.forEach((p, k) => { if (p === panel) previews.delete(k); }));
  previews.set(doc.uri.toString(), panel);
}

/** Redraws the previews VS Code reopens after a restart. */
const serializer = {
  async deserializeWebviewPanel(panel, state) {
    const key = state && state.uri;
    if (!key || previews.has(key)) return panel.dispose();
    let doc;
    try {
      doc = await vscode.workspace.openTextDocument(vscode.Uri.parse(key));
    } catch {
      return panel.dispose(); // the file was deleted or moved
    }
    adopt(panel, doc);
    update(doc);
  },
};

function webviewOptions(doc) {
  const roots = [vscode.Uri.file(path.dirname(doc.uri.fsPath)), ...(vscode.workspace.workspaceFolders || []).map((f) => f.uri)];
  return { enableScripts: true, localResourceRoots: roots };
}

/** A preview shown beside the editor switches to the document you switch to, like VS Code's Markdown preview. */
function follow(editor) {
  if (!editor || !PREVIEWABLE.has(editor.document.languageId)) return;
  const doc = editor.document;
  const key = doc.uri.toString();
  if (previews.has(key)) return;
  const old = [...previews.keys()].find((k) => previews.get(k).visible && previews.get(k).viewColumn !== editor.viewColumn);
  if (!old) return;
  const panel = previews.get(old);
  previews.delete(old);
  previews.set(key, panel);
  panel.title = 'Preview ' + path.basename(doc.fileName);
  panel.webview.options = webviewOptions(doc);
  update(doc);
}

/** The document the view buttons act on: the active text editor's, or the focused preview's. */
async function target() {
  const editor = vscode.window.activeTextEditor;
  let key = editor && PREVIEWABLE.has(editor.document.languageId) ? editor.document.uri.toString() : null;
  if (!key) key = [...previews.keys()].find((k) => previews.get(k).active);
  if (!key) return null;
  const doc = await vscode.workspace.openTextDocument(vscode.Uri.parse(key));
  const panel = previews.get(key);
  const shown = vscode.window.visibleTextEditors.find((e) => e.document === doc);
  const column = (shown && shown.viewColumn) || (panel && panel.viewColumn) || vscode.ViewColumn.Active;
  return { doc, panel, column };
}

async function showText() {
  const t = await target();
  if (!t) return;
  if (t.panel) t.panel.dispose();
  await vscode.window.showTextDocument(t.doc, t.column);
}

async function showSideBySide() {
  const t = await target();
  if (!t) return;
  await vscode.window.showTextDocument(t.doc, t.column);
  openPreview(t.doc, vscode.ViewColumn.Beside, true);
}

async function showPreview() {
  const t = await target();
  if (t) openPreview(t.doc, t.column);
}

async function exportAs(ext) {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.languageId !== 'ornadoc') return;
  const doc = editor.document;
  if (doc.isUntitled) return vscode.window.showWarningMessage('Ornadoc: save the document before exporting.');
  await doc.save();
  const out = doc.uri.fsPath.replace(/\.[^.\/\\]+$/, '') + ext;
  await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: `Ornadoc: exporting ${path.basename(out)}` }, () =>
    new Promise((resolve) => {
      const bin = binary();
      if (!bin) { resolve(); return showMissing(); }
      cp.execFile(bin, ['build', doc.uri.fsPath, '-o', out, '-root', rootOf(doc)], { timeout: 120000 }, (err, _stdout, stderr) => {
        resolve();
        if (err && err.code === 'ENOENT') return showMissing();
        if (err) return vscode.window.showErrorMessage('Ornadoc: ' + (stderr || err.message).trim());
        vscode.window.showInformationMessage(`Ornadoc: wrote ${path.basename(out)}`, 'Open').then((c) => {
          if (c === 'Open') vscode.env.openExternal(vscode.Uri.file(out));
        });
      });
    }));
}

/** The shared config a document uses, as ornadoc finds it: $ORNA_CONFIG, else the nearest .ornarc above it. */
function configFor(doc) {
  if (process.env.ORNA_CONFIG) return process.env.ORNA_CONFIG;
  if (doc.uri.scheme !== 'file') return null;
  for (let dir = path.dirname(doc.uri.fsPath); ; dir = path.dirname(dir)) {
    const p = path.join(dir, '.ornarc');
    if (fs.existsSync(p)) return p;
    if (path.dirname(dir) === dir) return null;
  }
}

const KINDS = { module: 'Module', property: 'Property', value: 'Value', variable: 'Variable', enum: 'EnumMember', function: 'Function' };

/** Suggests blocks, options, properties, values and variables as you type. */
const completionProvider = {
  provideCompletionItems(doc, pos) {
    const config = doc.languageId === 'ornarc';
    let vars = [];
    const cfg = !config && configFor(doc);
    if (cfg) {
      try { vars = configVars(fs.readFileSync(cfg, 'utf8')); } catch { /* unreadable config: no extra names */ }
    }
    const res = completionsAt(doc.getText(), pos.line, pos.character, { config, vars });
    if (!res) return undefined;
    const range = new vscode.Range(pos.line, pos.character - res.word.length, pos.line, pos.character);
    return res.items.map((it, i) => {
      const ci = new vscode.CompletionItem(it.label, vscode.CompletionItemKind[KINDS[it.kind]]);
      ci.detail = it.detail;
      ci.insertText = it.insert.includes('$') ? new vscode.SnippetString(it.insert) : it.insert;
      ci.range = range;
      ci.sortText = String(i).padStart(4, '0'); // keep the catalog's order: common things first
      if (it.insert.endsWith(':') || it.insert.endsWith(': ')) ci.command = { command: 'editor.action.triggerSuggest', title: 'Suggest values' };
      return ci;
    });
  },
};

function activate(context) {
  diagnostics = vscode.languages.createDiagnosticCollection('ornadoc');
  context.subscriptions.push(
    diagnostics,
    vscode.commands.registerCommand('ornadoc.showText', showText),
    vscode.commands.registerCommand('ornadoc.preview', showPreview),
    vscode.commands.registerCommand('ornadoc.previewToSide', showSideBySide),
    vscode.commands.registerCommand('ornadoc.exportHtml', () => exportAs('.html')),
    vscode.commands.registerCommand('ornadoc.exportPdf', () => exportAs('.pdf')),
    vscode.languages.registerCompletionItemProvider([{ language: 'ornadoc' }, { language: 'ornarc' }], completionProvider, ':', ' ', '{', '`'),
    vscode.window.registerWebviewPanelSerializer('ornadocPreview', serializer),
    vscode.window.onDidChangeActiveTextEditor(follow),
    vscode.workspace.onDidOpenTextDocument(schedule),
    vscode.workspace.onDidChangeTextDocument((e) => schedule(e.document)),
    vscode.workspace.onDidCloseTextDocument((doc) => diagnostics.delete(doc.uri)),
  );
  vscode.workspace.textDocuments.forEach(schedule);
}

function deactivate() {
  timers.forEach(clearTimeout);
}

module.exports = { activate, deactivate };
