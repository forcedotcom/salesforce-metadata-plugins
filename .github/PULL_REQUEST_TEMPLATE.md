<!--- PR title should follow: <type>(scope): <description> @<GUS WI>@
Types: feat, fix, chore, refactor, test, docs, ci
Example: feat(deploy): add metadata validation @W-12345678@
Refer to: https://www.conventionalcommits.org/en/v1.0.0/#summary --->

### What does this PR do?

### Why is this change needed?

### What issues does this PR fix or reference?

@<GUS WI>@

### Functionality Before

<gif and/or summary>

### Functionality After

<gif and/or summary>

### Testing

<how to test, setup notes, or link to test plan>

### Tested on

<!--- Fill in the rows this change needs. For docs-, test- or workflow-only changes write "N/A: <reason>". --->

| Environment         | Result | Evidence (screenshot, steps or recording) |
| ------------------- | ------ | ----------------------------------------- |
| macOS desktop IDE   |        |                                           |
| Windows desktop IDE |        |                                           |
| Code Builder        |        |                                           |
| Builder Central     |        |                                           |

### Performance

<!--- Needed for changes to parsers, UI, layout, shared code or dependencies. Otherwise write "N/A: <reason>".
Method: production build, same file before and after, median of several runs.
Shapes: Small (e2e fixture), Typical (realistic file), Large (about 10x typical).
Environment: one row per environment the change affects. Parser-only changes need one environment. --->

| Environment       | Shape   | Metric (for example parse time, first render, long tasks over 50 ms) | Before | After |
| ----------------- | ------- | -------------------------------------------------------------------- | ------ | ----- |
| macOS desktop IDE | Typical |                                                                      |        |       |
| macOS desktop IDE | Large   |                                                                      |        |       |

### Checklist

- [ ] Tests pass locally
- [ ] No breaking changes (or documented in description)
