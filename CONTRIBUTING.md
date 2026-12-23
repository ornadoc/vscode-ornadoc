# Contributing

Issues and pull requests are welcome. By taking part you agree to the [code of conduct](CODE_OF_CONDUCT.md). Report vulnerabilities privately, as the [security policy](SECURITY.md) says, not in an issue.

## Reporting a bug

[Open an issue](https://github.com/ornadoc/vscode-ornadoc/issues/new) with the version you use, the steps or a minimal document that shows the problem, and what you expected to happen.

## Making a change

For anything larger than a small fix, open an issue first so we can agree on the approach.

You need Node 22+, and the `orna` command on your `PATH` for the preview and export:

```sh
npm ci
npm test
```

The [Ornadoc editor](https://github.com/ornadoc/editor) also uses `catalog.js` and `complete.js`, so a change there reaches both.

## Sending a pull request

- Keep it to one change, and say what it does and why.
- Add or update a test for every fix and feature.
- Update the README when behavior changes.
- Start the commit message with a type, such as `fix: update broken links` or `feat: add an option`.
