# PR #144 Review Notes

## Viewing diffs with minimal noise

The KeyValuePanel component was re-indented during the vibe-edit mount addition. To view the meaningful changes without whitespace noise, reviewers can use:

```bash
git diff -w origin/main...HEAD -- src/plugins/keyvaluetable/ui/components/KeyValuePanel.tsx
```

The `-w` flag ignores whitespace-only changes, so the actual logic additions (mount hook, props threading) are easier to spot.

## Key changes in this PR

1. **Payload unbounding (Medium priority)** — added `MAX_NODES` and `MAX_ATTRIBUTE_LENGTH` caps to prevent large files from sending megabyte payloads.

2. **Stable component references** — module-level `EMPTY_NODES` constant prevents `useVibeEdit` from re-running on every render when no nodes are available.

3. **ID collision detection** — builder test now reports which IDs collided if FNV-32 hash produces duplicates.

4. **AST-based import scanning** — replaced fragile regex with TypeScript parser for detecting unsafe `ui/` and `react` value imports in the SelectionGraph projection.

5. **Unambiguous row signatures** — list and tree row keys now use JSON encoding instead of unescaped separators, so cells/fields containing `|`, `=`, or `\u001f` don't create ambiguous rows.

6. **Graph-vs-DOM sync verification** — added test ensuring every node has a unique ID for the panel's `data-mv-id` stamping.

7. **Toggle placement documentation** — z-index comment explains why the vibe-edit toggle must stay above the marquee overlay.

8. **DOM-sync test for paged/unopened nodes** — documented that nodes are emitted for all rows and tree nodes (even unpaged/unopened ones), so marquee selection is limited to rendered elements, not by node count.
