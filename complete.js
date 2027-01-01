// Editor suggestions: what can be written at the cursor. Pure, tested without VS Code.
'use strict';
const cat = require('./catalog');

const item = (label, kind, detail, insert) => ({ label, kind, detail: detail || '', insert: insert || label });

/** Variable names (under vars: and calc:) and CSS variables (--name under theme:) a .ornarc or front matter sets. */
function configVars(text) {
  const out = [];
  let group = '';
  for (const line of text.split('\n')) {
    const m = /^(\s*)([\w-]+)\s*:\s*(.*)$/.exec(line);
    if (!m || /^\s*#/.test(line)) continue;
    if (!m[1]) { group = m[3].replace(/^#(\s.*)?$/, '') ? '' : m[2]; continue; }
    const name = m[2];
    if ((group === 'vars' || group === 'calc' || (group === 'theme' && name.startsWith('--'))) && !out.includes(name)) out.push(name);
  }
  return out;
}

/** Values for a key: its listed values, and var(--x) for color keys. */
function valuesFor(list, color, cssVars) {
  const items = (list || []).map((v) => item(v, 'value'));
  if (color) cssVars.forEach((v) => items.push(item(`var(${v})`, 'variable')));
  return items;
}

/** The group (theme, pdf...) an indented line belongs to: the unindented key: line above it. */
function groupOf(lines, line, start) {
  for (let i = line - 1; i >= start; i--) {
    const l = lines[i];
    if (!l.trim() || /^\s/.test(l)) continue;
    if (/^#/.test(l)) continue;
    const m = /^([\w-]+)\s*:\s*(#(\s.*)?)?$/.exec(l);
    return m ? m[1] : null;
  }
  return null;
}

function frontMatterAt(lines, line, cur, cssVars, start) {
  if (/^\s*#/.test(cur)) return null;
  let keys = cat.frontMatter;
  if (/^\s/.test(cur)) {
    const group = cat.frontMatter[groupOf(lines, line, start)];
    if (!group || !group.group) return null;
    keys = group.group;
  }
  const kv = /^\s*([\w-]+)\s*:\s*(.*)$/.exec(cur);
  if (kv) {
    const key = keys[kv[1]];
    if (!key || key.group) return null;
    if (/(^|\s)#\s/.test(kv[2])) return null; // in a comment after the value
    if (key.list && kv[2].includes(',')) { // the next one of "images, fonts"
      const used = kv[2].split(',').map((v) => v.trim()), word = used.pop();
      return { word, items: valuesFor(key.list.filter((v) => !used.includes(v))) };
    }
    return { word: kv[2], items: valuesFor(key.values, key.color, cssVars) };
  }
  const word = /^\s*([\w-]*)$/.exec(cur);
  if (!word) return null;
  const items = Object.entries(keys).map(([k, v]) => item(k, v.group ? 'module' : 'property', v.doc, k + (v.group ? ':\n  ' : ': ')));
  return items.length ? { word: word[1], items } : null;
}

/** Words, options and properties after a block or inline name; used keys are left out. */
function attributesAt(spec, attrs, cssVars) {
  const value = /([\w-]+):("?)([^\s"]*)$/.exec(attrs);
  const options = spec.options || {};
  if (value) {
    const [, key, , partial] = value;
    if (options[key]) return { word: partial, items: valuesFor(options[key], false, cssVars) };
    if (!(spec.properties || cat.properties).includes(key)) return null;
    return { word: partial, items: valuesFor(cat.propertyValues[key], cat.colorProps.includes(key), cssVars) };
  }
  const word = /([\w-]*)$/.exec(attrs)[1];
  const used = new Set([...attrs.matchAll(/([\w-]+):/g)].map((m) => m[1]));
  const items = (spec.words || []).filter((w) => !attrs.split(/\s+/).includes(w)).map((w) => item(w, 'enum'));
  for (const o of Object.keys(options)) if (!used.has(o)) items.push(item(o, 'property', 'option', o + ':'));
  if (spec.id !== false && !used.has('id')) items.push(item('id', 'property', 'Element id for custom.css, e.g. id:promo', 'id:'));
  if (spec.id !== false && !used.has('class')) items.push(item('class', 'property', 'Classes for custom.css, e.g. class:quiet', 'class:'));
  for (const p of spec.properties || cat.properties) if (!used.has(p)) items.push(item(p, 'property', 'CSS property', p + ':'));
  return { word, items };
}

function cssVarsOf(text, extra) {
  const own = [...text.matchAll(/^\s*(--[\w-]+)\s*:/gm)].map((m) => m[1]);
  return [...new Set([...cat.themeVars, ...own, ...extra.filter((v) => v.startsWith('--'))])];
}

/**
 * Suggestions at a position: { word, items } where word is the text before
 * the cursor that the chosen item replaces, or null when nothing fits.
 * opts.config: the file is a .ornarc. opts.vars: names set in the shared config.
 */
function completionsAt(text, line, character, opts = {}) {
  const lines = text.split('\n');
  const cur = lines[line].slice(0, character);
  const extra = opts.vars || [];
  const cssVars = cssVarsOf(text, extra);
  if (opts.config) return frontMatterAt(lines, line, cur, cssVars, 0);
  if (lines[0] === '---' && line > 0) {
    const end = lines.findIndex((l, i) => i > 0 && l.trim() === '---');
    if (end < 0 || line < end) return frontMatterAt(lines, line, cur, cssVars, 1);
  }
  let inFence = false;
  for (let i = 0; i < line; i++) if (/^\s*(```|~~~)/.test(lines[i])) inFence = !inFence;
  const fence = /^\s*```([\w-]*)(\s+(.*))?$/.exec(cur);
  if (fence && !inFence) {
    if (fence[2] === undefined) {
      const items = Object.entries(cat.fences).map(([k, v]) => item(k, 'module', v.doc));
      cat.codeLanguages.forEach((l) => items.push(item(l, 'value', 'code')));
      return { word: fence[1], items };
    }
    const spec = cat.fences[fence[1]];
    if (spec) return attributesAt({ options: spec.options }, fence[3], cssVars);
    return fence[1] ? attributesAt({ properties: [] }, fence[3], cssVars) : null; // code takes only id and class
  }
  if (inFence) return null;

  if (/^\s*:{3,}\s*$/.test(cur) && !/\s$/.test(cur)) return null; // a closing :::
  const opener = /^\s*:{3,}\s+([\w-]*)(\s+(.*))?$/.exec(cur);
  if (opener) {
    if (opener[2] === undefined) {
      return { word: opener[1], items: Object.entries(cat.blocks).map(([k, v]) =>
        item(k, 'module', v.doc, v.snippet || (v.void ? k : `${k}\n$0\n:::`))) };
    }
    const spec = cat.blocks[opener[1]];
    return spec ? attributesAt(spec, opener[3], cssVars) : null;
  }
  const v = /\{\{\s*([\w-]*)$/.exec(cur);
  if (v) {
    const end = lines[0] === '---' ? lines.findIndex((l, i) => i > 0 && l.trim() === '---') : -1;
    const own = end > 0 ? configVars(lines.slice(1, end).join('\n')) : [];
    const names = ['title', ...own, ...extra.filter((n) => !n.startsWith('--'))];
    const close = lines[line].slice(character).startsWith('}}') ? '' : '}}'; // the editor may have closed them already
    const vars = [...new Set(names)].filter((n) => !n.startsWith('--')).map((n) => item(n, 'variable', 'variable', n + close));
    // Template logic; a "}}" the editor already added closes the last action.
    const logic = [
      ['if', 'Show text only when a value is set or a test holds', 'if ${1:.name}}}\n$0\n{{ end'],
      ['if else', 'Show one text or another', 'if ${1:eq .env "prod"}}}\n$2\n{{ else }}\n$0\n{{ end'],
      ['range', 'Repeat for each item of a comma-separated value', 'range split "," ${1:.items}}}\n- {{ . }}{{ end'],
      ['with', 'Use a value only when it is set: {{ . }} is the value', 'with ${1:.name}}}$0{{ end'],
      ['else', 'Otherwise', 'else'],
      ['end', 'Ends if, range or with', 'end'],
    ].map(([k, doc, body]) => item(k, 'keyword', doc, body + (close && ' }}')));
    return { word: v[1], items: [...vars, ...logic] };
  }
  const attrs = /:([a-z]+)\[[^\]]*\]\{([^}]*)$/.exec(cur);
  if (attrs) {
    const spec = cat.inlines[attrs[1]];
    return spec ? attributesAt({ ...spec, id: false }, attrs[2], cssVars) : null;
  }
  const inline = /(^|[\s(]):([a-z]*)$/.exec(cur);
  if (inline) {
    return { word: inline[2], items: Object.entries(cat.inlines).map(([k, s]) => item(k, 'function', s.doc, s.snippet)) };
  }
  return null;
}

module.exports = { completionsAt, configVars };
