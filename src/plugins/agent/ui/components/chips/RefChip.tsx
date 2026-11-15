/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { parseNamespacedRef, type RefSpec } from '../../../extract/parseNamespacedRef.js';
import { iconForActionKind, iconForVariableKind } from '../icons';
import { t } from '../../i18n';

export function humanize(name: string): string {
  return name.replace(/_/g, ' ').trim();
}

/** Map a declared variable type to a short visual kind + glyph. */
export function variableTypeDecoration(type?: string): { glyph: string; kind: string } {
  if (!type || typeof type !== 'string') return { glyph: 'Aa', kind: 'unknown' };
  const t = type.toLowerCase();
  // Any `list...` type (e.g. `list[string]`, `list[boolean]`, bare `list`) maps to
  // the array icon — the element type doesn't change the visual.
  if (t.startsWith('list') || t.includes('array')) return { glyph: '☰', kind: 'array' };
  if (t.includes('string')) return { glyph: 'Aa', kind: 'string' };
  if (t.includes('number') || t.includes('int') || t.includes('float'))
    return { glyph: '⌗', kind: 'number' };
  if (t.includes('bool')) return { glyph: '◐', kind: 'boolean' };
  if (t.includes('timestamp') || t.includes('datetime')) return { glyph: '◷', kind: 'timestamp' };
  if (t.includes('date')) return { glyph: '▦', kind: 'date' };
  if (t.includes('currency') || t.includes('money')) return { glyph: '◉', kind: 'currency' };
  if (t.includes('id')) return { glyph: '✺', kind: 'id' };
  if (t.includes('object')) return { glyph: '⛁', kind: 'object' };
  return { glyph: '✦', kind: 'generic' };
}

/**
 * Ordered table of action-target patterns. The first matching entry wins,
 * so longer / more-specific prefixes must come before short ones. `match`
 * receives the lowercased target string.
 */
interface ActionTargetRule {
  match: (t: string) => boolean;
  glyph: string;
  kind: string;
}

const ACTION_TARGET_RULES: ActionTargetRule[] = [
  // Built-in utils — match the exact bare form before the generic `@utils.` prefix.
  // `@utils.setVariables` mutates variables — re-use the "string variable"
  // `Aa` glyph so a Set Variable step reads as a variable assignment.
  { match: (t) => t === '@utils.setvariables', glyph: 'Aa', kind: 'setvar' },
  { match: (t) => t === '@utils.invokesubagent', glyph: '⇢', kind: 'subagent-util' },
  // `@connected_subagent.X` — hand-off to a peer agent hosted in another org.
  // Distinct from `@subagent.X` (same-org subagent), so it renders with the
  // Astro mascot instead of the product-transfer glyph. Must precede any
  // `@subagent.` / `@` fallback so it wins the longest-prefix match.
  { match: (t) => t.startsWith('@connected_subagent.'), glyph: '#', kind: 'connected-subagent' },
  // `@subagent.X` shorthand as an action target — same hand-off semantics as
  // `subagent://` URL scheme and `@utils.invokeSubagent`. Must come before
  // any generic `@` fallback so it wins the longest-prefix match.
  { match: (t) => t.startsWith('@subagent.') || t.startsWith('@topic.'), glyph: '#', kind: 'subagent' },
  // `@utils.escalate` and `@utils.end_session` mutate session state rather
  // than invoking an action target — render them with the string-variable
  // icon so the chip reads as a session-scope mutation, same family as
  // `@utils.setVariables` above. Must come before the generic `@utils.*`
  // fallback so they win the longest-prefix match.
  { match: (t) => t === '@utils.escalate', glyph: 'Aa', kind: 'escalate' },
  { match: (t) => t === '@utils.end_session', glyph: 'Aa', kind: 'end-session' },
  { match: (t) => t.startsWith('@utils.transition'), glyph: '⚙', kind: 'transition' },
  { match: (t) => t.startsWith('@utils.'), glyph: '⚙', kind: 'util' },
  { match: (t) => t.startsWith('@actions.'), glyph: '↪', kind: 'ref' },

  // URI-style schemes.
  { match: (t) => t.startsWith('flow://'), glyph: '≋', kind: 'flow' },
  { match: (t) => t.startsWith('apex://') || t.startsWith('apex-class://') || t.startsWith('apex-rest://'), glyph: '>_', kind: 'apex' },
  { match: (t) => t.startsWith('prompt://'), glyph: '✦', kind: 'prompt' },
  { match: (t) => t.startsWith('generatepromptresponse://'), glyph: '✦', kind: 'prompt' },
  { match: (t) => t.startsWith('knowledge://'), glyph: '◫', kind: 'knowledge' },
  { match: (t) => t.startsWith('standardinvocableaction://'), glyph: '⚡', kind: 'standard-invocable' },
  { match: (t) => t.startsWith('slack://'), glyph: '⚡', kind: 'standard-invocable' },
  { match: (t) => t.startsWith('mulesoft://'), glyph: '∞', kind: 'mulesoft' },
  { match: (t) => t.startsWith('heroku://'), glyph: '∞', kind: 'heroku' },
  { match: (t) => t.startsWith('placeholder://'), glyph: '∞', kind: 'placeholder' },
  { match: (t) => t.startsWith('quickaction://'), glyph: '∞', kind: 'quickaction' },
  { match: (t) => t.startsWith('runexpressionset://'), glyph: '∞', kind: 'runexpressionset' },
  { match: (t) => t.startsWith('externalconnector://') || t.startsWith('externalservice://'), glyph: '⌘', kind: 'external' },
  { match: (t) => t.startsWith('retriever://'), glyph: '⌘', kind: 'retriever' },
  { match: (t) => t.startsWith('agent://') || t.startsWith('subagent://'), glyph: '#', kind: 'subagent' },
  { match: (t) => t.startsWith('topic://'), glyph: '◎', kind: 'subagent' },
  { match: (t) => t.startsWith('mcptool://'), glyph: '⊞', kind: 'mcp' },
];

/**
 * Map an action's `target:` string to a short visual kind + glyph. Unknown
 * schemes fall back to a generic `▶` chip. New schemes are added by
 * appending an entry to `ACTION_TARGET_RULES`.
 */
export function actionTargetDecoration(target?: string): { glyph: string; kind: string } {
  if (!target || typeof target !== 'string') return { glyph: '▶', kind: 'generic' };
  const t = target.toLowerCase();
  for (const rule of ACTION_TARGET_RULES) {
    if (rule.match(t)) return { glyph: rule.glyph, kind: rule.kind };
  }
  return { glyph: '▶', kind: 'generic' };
}

/**
 * Display glyph + CSS modifier for a known reference namespace. `iconKind`
 * is the variable- or action-kind that maps to one of the SLDS chip icons
 * in `icons.tsx`; callers prefer the icon over `glyph` when defined.
 */
function refDecoration(
  ref: RefSpec,
  variableTypes: Record<string, string>,
  actionTargets: Record<string, string>
): { glyph: string; cssMod: string; iconKind?: string; iconFamily?: 'var' | 'action' } {
  switch (ref.namespace) {
    case 'variables': {
      const value = Object.prototype.hasOwnProperty.call(variableTypes, ref.root)
        ? variableTypes[ref.root]
        : undefined;
      const deco = variableTypeDecoration(value);
      return {
        glyph: deco.glyph,
        cssMod: `var var-${deco.kind}`,
        iconKind: deco.kind,
        iconFamily: 'var',
      };
    }
    // `topic` is the deprecated v65 keyword for `subagent` — treat the
    // namespace identically so a `@topic.X` ref renders with the same
    // hand-off chip as `@subagent.X`.
    case 'subagent':
    case 'topic':
      return { glyph: '#', cssMod: 'subagent' };
    case 'system_variables':
      return {
        glyph: '🌐',
        cssMod: 'var var-system',
        iconKind: 'system',
        iconFamily: 'var',
      };
    case 'actions':
    case 'action': {
      const value = Object.prototype.hasOwnProperty.call(actionTargets, ref.root)
        ? actionTargets[ref.root]
        : undefined;
      const deco = actionTargetDecoration(value);
      return {
        glyph: deco.glyph,
        cssMod: `step action-${deco.kind}`,
        iconKind: deco.kind,
        iconFamily: 'action',
      };
    }
    default:
      return { glyph: '@', cssMod: 'var' };
  }
}

/**
 * Render a `@namespace.name` reference as a chip with the namespace's
 * icon and (where the design calls for it) a short label prefix instead
 * of the raw `@variables.` / `@subagent.` text.
 */
export function RefChip({
  path,
  variableTypes,
  actionTargets,
  actionNames,
  onSelectAction,
  forceVarKind,
  labelByName,
  useDark,
}: {
  path: string;
  variableTypes: Record<string, string>;
  actionTargets: Record<string, string>;
  actionNames?: Set<string>;
  onSelectAction?: (name: string) => void;
  forceVarKind?: string;
  /**
   * Top-level action labels keyed by name. Used when an inline `@actions.x`
   * ref aliases to another action (`x: @actions.y` in `reasoning.actions:`)
   * so the chip can label as `y` rather than the original `x`.
   */
  labelByName?: Map<string, string>;
  /**
   * Render variable refs with the dark `#2E2E2E` icon variant. Used by
   * run-clause `with input` (right side) and `set output` (left side) so the
   * `@variables.X` chip matches the run-clause dark surface.
   */
  useDark?: boolean;
}) {
  const parsed = parseNamespacedRef(path);
  if (!parsed) {
    return <span className="agent-chip agent-chip--var">{path}</span>;
  }
  // Alias resolution for action references: when an inline `@actions.x`
  // resolves to a reasoning-action whose target is itself `@actions.y` (a
  // pass-through pointer at a top-level action), treat the chip as `y` —
  // its icon comes from `y`'s real target (e.g. `apex://...`) and its
  // label reads as `y`. Without this, the chip would inherit the generic
  // `↪` ref glyph of the alias target instead of the underlying action's
  // type.
  const isActionNs = parsed.namespace === 'actions' || parsed.namespace === 'action';
  let resolvedRef = parsed;
  if (isActionNs) {
    const targetStr = Object.prototype.hasOwnProperty.call(actionTargets, parsed.root)
      ? actionTargets[parsed.root]
      : undefined;
    const aliasMatch = typeof targetStr === 'string' ? targetStr.match(/^@actions?\.([\w.]+)$/) : null;
    if (aliasMatch) {
      const aliasPath = aliasMatch[1];
      const aliasRoot = aliasPath.split('.')[0];
      resolvedRef = { namespace: parsed.namespace, root: aliasRoot, path: aliasPath };
    }
  }
  const baseDeco = refDecoration(resolvedRef, variableTypes, actionTargets);
  // When a run clause pairs a non-variable operand (a bare input name, an
  // `@outputs.X`) with a `@variables.X`, force the variable-icon family on
  // this chip so both sides of `with`/`set` share the icon.
  const deco = forceVarKind
    ? {
        glyph: variableTypeDecoration(forceVarKind).glyph,
        cssMod: `var var-${forceVarKind}`,
        iconKind: forceVarKind,
        iconFamily: 'var' as const,
      }
    : baseDeco;
  // For action refs we let alias resolution (above) win on the label —
  // `@actions.x` aliased to `@actions.y` reads as `y` (or `y`'s human label
  // when `labelByName` has one).
  let label = resolvedRef.path;
  const isActionRef = parsed.namespace === 'actions' || parsed.namespace === 'action';
  // Click target follows alias resolution so `@actions.x → @actions.y` opens
  // the underlying `y` action card. Variable refs and other namespaces still
  // use their original root.
  const rootName = isActionRef ? resolvedRef.root : parsed.root;
  if (isActionRef) {
    const labelled = labelByName?.get(rootName);
    if (labelled) label = labelled;
  }
  const Icon =
    deco.iconFamily === 'var' && deco.iconKind
      ? iconForVariableKind(deco.iconKind, { dark: useDark })
      : deco.iconFamily === 'action' && deco.iconKind
        ? iconForActionKind(deco.iconKind)
        : null;
  const iconNode = Icon ? <Icon size={14} /> : deco.glyph;
  const iconClass = `agent-chip__icon${Icon ? ' agent-chip__icon--svg' : ''}`;
  if (isActionRef && actionNames?.has(rootName) && onSelectAction) {
    return (
      <button
        type="button"
        className={`agent-chip agent-chip--${deco.cssMod} agent-chip--clickable`}
        onClick={() => onSelectAction(rootName)}
        title={t('aria.open', { name: rootName })}
      >
        <span className={iconClass} aria-hidden>
          {iconNode}
        </span>
        {label}
      </button>
    );
  }
  return (
    <span className={`agent-chip agent-chip--${deco.cssMod}`}>
      <span className={iconClass} aria-hidden>
        {iconNode}
      </span>
      {label}
    </span>
  );
}

/**
 * Classify a param type into the same visual buckets used for declared
 * variable chips — keeps INPUTS / OUTPUTS icons aligned with the
 * `@variables.X` chips rendered in the reasoning body.
 */
export function typeKind(t?: string): string {
  return variableTypeDecoration(t).kind;
}
