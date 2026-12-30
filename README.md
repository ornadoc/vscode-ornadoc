# Ornadoc for VS Code

Write [Ornadoc](https://ornadoc.com) documents (`.orna`) in VS Code, with syntax highlighting, suggestions as you type, a live preview, errors as you type, and export to HTML and PDF.

## Installation

1. Install the `orna` CLI, which the extension runs for the preview, errors and export. On macOS and Linux:

   ```sh
   curl -fsSL https://ornadoc.com/install.sh | sh
   ```

   On Windows, in PowerShell: `irm https://ornadoc.com/install.ps1 | iex`. There are [other ways to install it](https://ornadoc.com/docs/getting-started/#install) too. Check it with `orna version`.

2. Install the extension: search for **Ornadoc** in the Extensions view, or run:

   ```sh
   code --install-extension ornadoc.ornadoc
   ```

   Each [GitHub release](https://github.com/ornadoc/vscode-ornadoc/releases) also has the `.vsix`, for `code --install-extension ornadoc-<version>.vsix`.

Requires VS Code 1.85 or newer.

## Preview

Open any `.orna` or Markdown (`.md`) file and click the Ornadoc logo in the top-right corner of the editor. It offers three views:

| View | What you see |
|------|--------------|
| **Text Only** | Just the source; closes the preview |
| **Text and Preview Side by Side** | The source on the left, the live preview on the right |
| **Preview Only** | Just the preview, in place of the source |

The logo is also on the preview tab, so you can switch back from there. The preview updates as you type, follows you when you switch to another file, and comes back after a restart. In `.orna` files, `Ctrl+K V` opens it side by side and `Ctrl+Shift+V` opens it alone (`Cmd` on macOS).

## Features

- **Live preview** of `.orna` and `.md` files in three views, see [Preview](#preview). It updates as you type, including charts, diagrams, math and sortable tables. Images, includes and data files resolve from the document's folder.
- **Errors as you type**, underlined on the line that caused them, such as `unknown block "bx"` or `unsafe CSS value`.
- **Suggestions as you type**, each with a short description:
  - after `::: ` every block, then its words (`warning`, `bar`), options (`title:`, `href:`) and CSS properties. Options already used are left out
  - known values: `align:`, `theme:`, `page-size:`, `text-align:`, the 30 `animate:` effects, and `var(--name)` for colors, including your own `--name` variables
  - inline elements after `:`, their words inside `{}`, and fence languages and options after ```` ``` ````
  - `{{` offers the variables of the front matter and of the shared `.ornarc`
  - front matter keys and their values
- **Highlighting** for `:::` blocks and their attributes, inline elements (`:badge[New]{success}`), `{{variables}}`, `$math$`, front matter, and YAML in ```` ```openapi ```` blocks. Everything Markdown is highlighted as Markdown.
- **Export** from the command palette: `Ornadoc: Export to HTML` and `Ornadoc: Export to PDF`. PDF export needs Chrome or Chromium.
- **Snippets** for every block: type `box`, `card`, `grid`, `container`, `chart`, `tabs`, `csv`, `mermaid`, `openapi`, `report` and more. `chart-legend` lists long chart labels under the chart. `animate`, `chart-animated` and `cards-animated` add animations.
- **`.ornarc` files** (shared settings) are highlighted, get the same key and value suggestions as front matter, and `#` comments toggle with `Ctrl+/`.

## Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `ornadoc.path` | `orna` | The orna binary: an absolute path, or a name looked up in `PATH`. User settings only, and `PATH` folders inside the workspace are skipped, so a repository cannot choose the program that runs |
| `ornadoc.validate` | `true` | Show errors as you type |
| `ornadoc.delay` | `300` | Milliseconds to wait after typing before re-rendering the preview and errors |

## Known limits

- The preview is re-rendered after each pause in typing, so it jumps back to the top. Pages with diagrams or math also redraw them each time.
- For pages in a site, `/` paths (such as `::: include file:/_nav.orna`) start at the nearest folder that has an `index.orna` or `index.md`, but never above the workspace folder.

## Development

```sh
npm install
npm test    # grammar, suggestions and manifest tests
```

To release, set `version` in `package.json`, commit, and push a matching tag. The [release workflow](.github/workflows/release.yml) tests, publishes to the VS Code Marketplace and attaches the `.vsix` to a GitHub release:

```sh
git tag v0.2.0 && git push origin v0.2.0
```

## License

MIT - see [LICENSE](LICENSE).
