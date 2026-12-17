# Contributing

Pull requests are welcome. The full guide is in
[CONTRIBUTING.md](https://github.com/Dualview667/dualview-library/blob/main/CONTRIBUTING.md).

In short:

1. Pick an issue from the [Wave issues](../wave-issues.md) or open one.
2. Run `npm ci` and `npm run lint && npm run typecheck && npm test && npm run build`.
3. Add or update a fixture and a test for decoder changes.
4. Open a pull request that starts with `Closes #<issue>`.

The web app has its own repository,
[dualview-web](https://github.com/Dualview667/dualview-web), with a vendored copy of this decoder.
Change the decoder here first.
