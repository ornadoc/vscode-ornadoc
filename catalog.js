// What Ornadoc accepts, for suggestions in the editor. Mirrors the Go registries
// (blocks/, inlines/, fences/, props/, themes/ and core/page.go).
// shortcut: kept by hand; generate it from the orna binary if the lists start to drift.
'use strict';

const themes = ['light', 'dark', 'auto', 'sepia', 'ocean'];
const pageSizes = ['A4', 'A3', 'A5', 'A6', 'B4', 'B5', 'letter', 'legal', 'ledger', 'A4 landscape', 'letter landscape'];

/** Keys under theme:. values: suggested values. color: offers var(--x). */
const themeKeys = {
  name: { doc: 'Color theme. auto follows the reader\'s system. Every theme has a light and a dark mode for theme-toggle', values: themes },
  accent: { doc: 'Links, buttons and highlights', color: true },
  background: { doc: 'Page background: a color or a gradient', color: true },
  'background-color': { doc: 'Page background color', color: true },
  'background-image': { doc: 'Page background image, e.g. img/bg.jpg' },
  'background-size': { doc: 'Background image size (default cover)', values: ['cover', 'contain', 'auto'] },
  'background-position': { doc: 'Background image position (default center)', values: ['center', 'top', 'bottom', 'left', 'right'] },
  'background-repeat': { doc: 'repeat tiles a pattern image (default no-repeat)', values: ['no-repeat', 'repeat', 'repeat-x', 'repeat-y'] },
  'background-attachment': { doc: 'fixed keeps the image still while scrolling (default)', values: ['fixed', 'scroll'] },
  color: { doc: 'Text color', color: true },
  'font-family': { doc: 'Font of the page, e.g. "Georgia, serif"' },
  'max-width': { doc: 'Width of the text column (default 820px)', values: ['820px', '960px', '1040px'] },
};
/** Keys under pdf:. */
const pdfKeys = {
  size: { doc: 'Paper size (default A4). In a slide deck: the slide size (default 1280x720px), e.g. "1080px 1350px" for a LinkedIn carousel', values: [...pageSizes, '1080px 1350px', '1080px 1080px'] },
  margin: { doc: 'Page margins (default 16mm 18mm)', values: ['16mm 18mm', '20mm'] },
  header: { doc: 'Header, centered. {title} {page} {pages} {{var}}', values: ['{title}'] },
  'header-left': { doc: 'Header, left', values: ['{title}'] },
  'header-right': { doc: 'Header, right', values: ['{title}'] },
  footer: { doc: 'Footer, centered', values: ['Page {page} of {pages}'] },
  'footer-left': { doc: 'Footer, left', values: ['Page {page} of {pages}'] },
  'footer-right': { doc: 'Footer, right', values: ['Page {page} of {pages}'] },
};
const seoDocs = { description: 'Summary in search results and link previews', keywords: 'Keywords for the page', author: 'Who wrote it',
  image: 'Link preview picture, a full https:// address', lang: 'Language, e.g. en', robots: 'noindex keeps it out of search results' };
const seoKeys = Object.fromEntries(Object.entries({ ...seoDocs, url: 'The page\'s public address' }).map(([k, doc]) => [k, { doc }]));
const websiteKeys = {
  ...Object.fromEntries(Object.entries({ name: 'The site\'s name', favicon: 'Tab icon, e.g. /favicon.svg', ...seoDocs,
    url: 'The site\'s public address, for sitemap.xml and link previews',
    noindex: 'Keep pages out of search results: folders, pages or patterns, e.g. examples/, drafts/*.orna' }).map(([k, doc]) => [k, { doc }])),
  'clean-urls': { doc: 'true gives pages addresses like /about/ instead of /about.html', values: ['true', 'false'] },
};

/**
 * Front matter and .ornarc keys at the top level. group: the keys allowed on the
 * indented lines below it ({} for vars:, which takes any name). list: the values
 * that can be combined with commas.
 */
const frontMatter = {
  title: { doc: 'Browser tab and PDF title, {title} in headers' },
  layout: { doc: 'slides makes the file a slide deck (split slides with ---)', values: ['slides'] },
  permalink: { doc: 'The page\'s address on a built website, from the site root, e.g. /about/' },
  draft: { doc: 'true leaves the page out of orna build; preview shows it with a Draft badge', values: ['true', 'false'] },
  theme: { doc: 'The look: name, colors, fonts, background, --variables', group: themeKeys },
  pdf: { doc: 'PDF pages: size, margin, headers and footers', group: pdfKeys },
  vars: { doc: 'Your own values: {{name}} in the text', group: {} },
  data: { doc: 'Your data files by name, for calc: and src:, e.g. deals: deals.csv', group: {} },
  calc: { doc: 'Numbers worked out from data:, e.g. won: sum(deals.Value where Stage = Won) | $0,0. Then {{won}}', group: {} },
  seo: { doc: 'Search and link previews: description, keywords, author, image, url, lang, robots', group: seoKeys },
  card: { doc: 'This page\'s card in a ::: pages list: image, icon, description', group: {
    image: { doc: 'Picture on top of the card, e.g. img/post.jpg' },
    icon: { doc: 'Emoji above the title: a name like rocket, or an emoji' },
    description: { doc: 'Text under the title (default: seo: description)' } } },
  plugins: { doc: 'Settings for installed plugins, one group per plugin', group: {} },
  lint: { doc: 'Whether orna check and orna build warn or fail', group: {
    'broken-links': { doc: 'Links to pages that do not exist or are drafts', values: ['warn', 'error'] },
    'broken-anchors': { doc: 'Links to a #heading or id that does not exist', values: ['warn', 'error'] } } },
  build: { doc: 'How orna builds a website, in the .ornarc of its top folder', group: {
    'incremental-build': { doc: 'Render only the pages that changed (default: true)', values: ['true', 'false'] },
    'asset-hash': { doc: 'Add ?v= and a hash to the addresses of files: true for all, false, or a list such as images, fonts (default: true)', values: ['true', 'false', 'images', 'fonts', 'css', 'js'], list: ['images', 'fonts', 'css', 'js'] } } },
  website: { doc: 'Defaults for every page: name, favicon, description, keywords, author, image, lang, robots', group: websiteKeys },
};

/** CSS-like properties every block and inline element accepts. */
const colorProps = ['background', 'background-color', 'color', 'border-color'];
const properties = ['background', 'background-color', 'background-image', 'background-size', 'background-position',
  'background-repeat', 'color', 'opacity', 'width', 'max-width', 'min-width', 'height', 'min-height', 'padding', 'margin',
  'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'gap', 'border', 'border-color', 'border-width', 'border-style', 'border-radius', 'border-top', 'border-right',
  'border-bottom', 'border-left', 'box-shadow', 'text-align', 'font-family', 'font-size', 'font-weight', 'font-style',
  'line-height', 'letter-spacing', 'text-transform', 'text-decoration', 'animate', 'animate-duration', 'animate-delay', 'animate-repeat'];
const propertyValues = {
  'text-align': ['left', 'center', 'right'], 'font-weight': ['400', '600', '700', '800'], 'font-style': ['italic', 'normal'],
  'animate': ['fade', 'zoom', 'pop', 'blur', 'drop', 'expand', 'unfold', 'slide-up', 'slide-down', 'slide-left', 'slide-right', 'wipe-right', 'wipe-left', 'wipe-up', 'wipe-down', 'flip', 'rotate', 'roll', 'swing', 'skew', 'bounce', 'pulse', 'heartbeat', 'float', 'flash', 'shake', 'wobble', 'tada', 'jello', 'spin', 'draw', 'none'], 'animate-duration': ['.8s', '2s', '500ms'], 'animate-delay': ['.4s', '1s'], 'animate-repeat': ['infinite', 'true', 'false', '3'],
  'text-transform': ['uppercase', 'lowercase', 'capitalize'], 'border-style': ['solid', 'dashed', 'dotted'],
  'background-size': ['cover', 'contain'], 'background-repeat': ['no-repeat', 'repeat'],
};
/** CSS variables every theme defines. */
const themeVars = ['--accent', '--text', '--muted', '--page-bg', '--surface', '--surface-2', '--border', '--code-bg'];

/**
 * Blocks: doc, words (positional), options (name: values), void (no body and
 * no closing :::), and the snippet inserted after the name.
 */
const aggregates = ['sum', 'count', 'average', 'median', 'min', 'max'];
const blocks = {
  box: { doc: 'A callout', words: ['note', 'info', 'tip', 'success', 'warning', 'danger'], options: { title: [] },
    snippet: 'box ${1|note,info,tip,success,warning,danger|}\n$0\n:::' },
  alert: { doc: 'Same as box', words: ['note', 'info', 'tip', 'success', 'warning', 'danger'], options: { title: [] } },
  card: { doc: 'A rounded panel', options: { title: [] }, snippet: 'card title:"${1:Title}"\n$0\n:::' },
  grid: { doc: 'Columns: each child block is one', words: ['2', '3', '4'], snippet: 'grid ${1:3}\n$0\n:::' },
  columns: { doc: 'Same as grid', words: ['2', '3', '4'] },
  section: { doc: 'A full-width band with its own background', options: { title: [] } },
  center: { doc: 'Centers its content', options: { title: [] } },
  container: { doc: 'A centered column whose max width grows with the screen (540-1320px), like Bootstrap. max-width:800px sets one fixed width', options: { title: [] } },
  cover: { doc: 'A full first page (no header or footer in PDFs)', options: { title: [] } },
  nav: { doc: 'A site menu from a list of links. sticky keeps it on screen while scrolling', words: ['sticky'], snippet: 'nav\n- **[${1:Site}](/)**\n- [${2:Docs}](/docs/index.orna)\n:::' },
  button: { doc: 'A link styled as a button', words: ['new-tab', 'secondary', 'small', 'medium', 'big'], options: { href: [] }, snippet: 'button href:"${1:https://}"\n${2:Open}\n:::' },
  figure: { doc: 'An image with a caption', void: true, options: { src: [], caption: [], alt: [], align: ['center', 'left', 'right'] },
    snippet: 'figure src:"${1:image.png}" caption:"${2:Caption}"' },
  chart: { doc: 'A bar, line, area, pie, donut, scatter, waterfall, funnel or heatmap chart. animate:draw reveals the data point by point', words: ['bar', 'line', 'area', 'pie', 'donut', 'scatter', 'waterfall', 'funnel', 'heatmap', 'stacked', 'horizontal'],
    options: { title: [], colors: [], src: [], columns: [], sheet: [], delimiter: [';', 'tab'], where: [], group: aggregates, format: ['$0,0', '$0.0a', '0.0%'], 'line-series': [], 'right-axis': [], 'right-format': ['0%'], total: [], lines: [], stats: ['average', 'median', 'min', 'max'],
      'line-color': [], 'label-color': [], 'label-position': ['left', 'center', 'right'], legend: ['bottom'] },
    snippet: 'chart ${1|bar,line,area,pie,donut,scatter,waterfall,funnel,heatmap|} title:"${2:Title}"\nlabels: ${3:Q1, Q2, Q3}\n${4:Sales}: ${5:10, 20, 30}\n:::' },
  details: { doc: 'A section readers can open and close', words: ['open'], options: { title: [] } },
  tabs: { doc: 'Tabs: put tab blocks inside', snippet: 'tabs\n::: tab title:"${1:First}"\n$0\n:::\n:::' },
  tab: { doc: 'One tab, inside tabs', options: { title: [] }, snippet: 'tab title:"${1:Title}"\n$0\n:::' },
  steps: { doc: 'A numbered list shown as steps', snippet: 'steps\n1. ${1:First}\n2. ${2:Second}\n:::' },
  timeline: { doc: 'A list shown as a timeline', snippet: 'timeline\n- **${1:2026}** - ${2:What happened}\n:::' },
  toc: { doc: 'Table of contents', void: true, options: { depth: ['2', '3', '4'], title: [] } },
  include: { doc: 'Another Ornadoc file, in place', void: true, options: { file: [] }, snippet: 'include file:${1:_part.orna}' },
  pages: { doc: 'A linked card for every page in this folder', void: true, words: ['2', '3', '4'], options: { 'per-page': [], sort: ['asc', 'desc'] }, snippet: 'pages ${1:3} per-page:${2:10} sort:${3|desc,asc|}' },
  search: { doc: 'Site search box', void: true, options: { placeholder: [] } },
  'theme-toggle': { doc: 'A light/dark mode button; works with every theme. Inside a nav it sits at the right', void: true },
  pagebreak: { doc: 'Starts a new PDF page, or a new slide in a deck', void: true },
};

const inlines = {
  badge: { doc: 'A small label', words: ['info', 'success', 'warning', 'danger', 'neutral'], snippet: 'badge[${1:New}]' },
  kbd: { doc: 'A keyboard key', snippet: 'kbd[${1:Ctrl}]' },
  mark: { doc: 'Highlighted text', snippet: 'mark[${1:text}]' },
  span: { doc: 'Styled text', snippet: 'span[${1:text}]{${2:color:var(--accent)}}' },
  icon: { doc: 'An emoji by name', snippet: 'icon[${1:rocket}]' },
  fa: { doc: 'A Font Awesome icon (fontawesome plugin): a name, or regular or brands and a name', snippet: 'fa[${1:rocket}]' },
  qr: { doc: 'A QR code (qrcode plugin)', snippet: 'qr[${1:https://example.com}]' },
};

const tableOptions = { title: [], search: ['false'], sort: ['false'], where: [], columns: [], group: aggregates, subtotal: [], total: [], format: ['$0,0', '0.0%'], highlight: [], sheet: [] };
const fences = {
  csv: { doc: 'A sortable, searchable table', options: { ...tableOptions, delimiter: [';', 'tab'], src: [] } },
  excel: { doc: 'A table from cells pasted from Excel, or an .xlsx file', options: { ...tableOptions, src: [], delimiter: [] } },
  openapi: { doc: 'API docs from an OpenAPI spec', options: { title: [] } },
  mermaid: { doc: 'A diagram', options: { title: [] } },
  qr: { doc: 'A QR code of a longer text (qrcode plugin)', options: { title: [] } },
  math: { doc: 'A displayed formula (LaTeX)', options: {} },
};
const codeLanguages = ['orna', 'md', 'js', 'ts', 'json', 'yaml', 'html', 'css', 'go', 'python', 'java', 'php', 'rust', 'sql', 'bash'];

module.exports = { frontMatter, themeKeys, pdfKeys, properties, propertyValues, colorProps, themeVars, blocks, inlines, fences, codeLanguages };
