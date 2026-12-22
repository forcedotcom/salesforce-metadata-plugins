# Vendored production Flow canvas

This tarball is built from `/Users/j.david/Salesforce/flow-canvas` at commit `0af5bba`.
It makes this branch and its test VSIX reproducible without a Nexus login or a separate
`flow-canvas` checkout.

To regenerate it after building the source checkout:

```sh
npm run vendor:flow-canvas -- --from /path/to/flow-canvas
```

**DO NOT MERGE this vendored tarball.** Replace the `file:` dependency with the published
`@salesforce/flow-canvas` npm version before merging the integration.
