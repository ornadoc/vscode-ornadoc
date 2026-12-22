// Pure helpers, tested without VS Code (see test/).
'use strict';

/**
 * Finds the document line of an orna error. Nested blocks report outer lines
 * first ("line 3: box: line 5: ..."), so the last number is the most precise,
 * but numbers after "in other.orna:" belong to an included file, not this one.
 * @param {string} stderr
 * @returns {{line: number, message: string} | null} line is 0-based
 */
function parseError(stderr) {
  const text = stderr.trim().replace(/^orna:\s*/, '').replace(/^-:\s*/, '');
  if (!text) return null;
  const inOther = text.search(/\bin [^\s:]+\.(orna|md): /);
  const scope = inOther >= 0 ? text.slice(0, inOther) : text;
  const matches = [...scope.matchAll(/line (\d+): /g)];
  if (matches.length === 0) return { line: 0, message: text };
  const last = matches[matches.length - 1];
  return { line: Math.max(0, parseInt(last[1], 10) - 1), message: text.slice(last.index + last[0].length) || text };
}

/**
 * Prepares rendered HTML for the webview: a <base> so relative images load
 * from the document folder, and a CSP that allows only the page's own inline
 * scripts and styles plus local and https images.
 * @param {string} html
 * @param {string} baseUri webview URI of the document folder, ending in "/"
 * @param {string} cspSource webview.cspSource
 */
function prepareHtml(html, baseUri, cspSource, state) {
  const csp = `default-src 'none'; img-src ${cspSource} https: data:; style-src ${cspSource} 'unsafe-inline'; ` +
    `script-src 'unsafe-inline'; font-src ${cspSource} data:;`;
  let head = `<meta http-equiv="Content-Security-Policy" content="${csp}"><base href="${escapeAttr(baseUri)}">`;
  // state is what VS Code hands back to restore the preview after a restart
  if (state) head += `<script>acquireVsCodeApi().setState(${JSON.stringify(state).replace(/</g, '\\u003c')})</script>`;
  return html.replace(/<head>/i, '<head>' + head);
}

function escapeAttr(s) {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/**
 * Finds the site root of a page, so "::: include file:/_nav.orna" works: the
 * nearest folder from docDir up to (not above) stopDir that has an index.orna
 * or index.md. Falls back to docDir. Never leaves stopDir, so "/" paths
 * cannot reach outside the workspace.
 * @param {string} docDir
 * @param {string | undefined} stopDir the workspace folder holding the page
 * @param {(file: string) => boolean} exists
 */
function findRoot(docDir, stopDir, exists) {
  const path = require('path');
  if (!stopDir) return docDir;
  const rel = path.relative(stopDir, docDir);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return docDir;
  for (let dir = docDir; ; dir = path.dirname(dir)) {
    if (exists(path.join(dir, 'index.orna')) || exists(path.join(dir, 'index.md'))) return dir;
    if (dir === stopDir || path.dirname(dir) === dir) return docDir;
  }
}

/**
 * Finds the orna program to run. An absolute orna.path (user settings only)
 * is used as is; a bare name is looked up in the absolute PATH entries outside
 * the workspace. The working folder, relative PATH entries and workspace
 * folders are never searched, so a repository cannot plant its own "orna".
 * @param {string} setting orna.path
 * @param {{pathEnv: string, platform: string, workspaceDirs: string[], exists: (f: string) => boolean}} env
 * @returns {string | null} absolute path, or null when not found
 */
function resolveBinary(setting, { pathEnv, platform, workspaceDirs, exists }) {
  const p = platform === 'win32' ? require('path').win32 : require('path').posix;
  const name = setting || 'orna';
  if (p.isAbsolute(name)) return name;
  if (name.includes('/') || name.includes('\\')) return null; // relative: would depend on the working folder
  const norm = (d) => (platform === 'win32' ? p.resolve(d).toLowerCase() : p.resolve(d));
  const inWorkspace = (dir) => workspaceDirs.some((ws) => {
    const rel = p.relative(norm(ws), norm(dir));
    return !rel.startsWith('..') && !p.isAbsolute(rel);
  });
  const file = platform === 'win32' && !/\.exe$/i.test(name) ? name + '.exe' : name;
  for (const dir of (pathEnv || '').split(p.delimiter)) {
    if (!dir || !p.isAbsolute(dir) || inWorkspace(dir)) continue;
    const full = p.join(dir, file);
    if (exists(full)) return full;
  }
  return null;
}

module.exports = { parseError, prepareHtml, findRoot, resolveBinary };
