/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type { ReasoningBlock } from '../../../extract/reasoningParser.js';
import { assertNever } from '../../../extract/assertNever.js';
import type { InlineCtx } from '../types';
import { InlineNodes } from './InlineNodes';
import { RunCard, SetRow, TransitionRow } from './StatementRows';

const HEADING_TAGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;
type HeadingTag = typeof HEADING_TAGS[number];

export function NonIfBlock({ block, ctx }: { block: ReasoningBlock; ctx: InlineCtx }) {
  switch (block.kind) {
    case 'run':
      return <RunCard block={block} ctx={ctx} />;
    case 'set':
      return <SetRow block={block} ctx={ctx} />;
    case 'transition':
      return <TransitionRow block={block} ctx={ctx} />;
    case 'header': {
      const level = Number.isFinite(block.level) ? block.level : -1;
      const idx = Math.max(1, Math.min(6, (level + 2) | 0)) - 1;
      const Tag: HeadingTag = HEADING_TAGS[idx];
      return (
        <Tag className={`agent-detail-flow__header agent-detail-flow__header--l${block.level}`}>
          <InlineNodes inline={block.inline} {...ctx} />
        </Tag>
      );
    }
    case 'bullet':
      return (
        <div className="agent-detail-flow__bullet">
          <span className="agent-detail-flow__bullet-mark" aria-hidden>
            •
          </span>
          <span>
            <InlineNodes inline={block.inline} {...ctx} />
          </span>
        </div>
      );
    case 'numbered':
      return (
        <div className="agent-detail-flow__numbered">
          <span className="agent-detail-flow__numbered-mark" aria-hidden>
            {block.n}.
          </span>
          <span>
            <InlineNodes inline={block.inline} {...ctx} />
          </span>
        </div>
      );
    case 'declaration':
      return (
        <div className="agent-detail-flow__decl">
          <span className="agent-detail-flow__decl-label">
            <InlineNodes inline={block.label} {...ctx} />:
          </span>
          <span className="agent-chip agent-chip--var">{block.value}</span>
        </div>
      );
    case 'prose':
      return (
        <p className="agent-detail-flow__prose">
          <InlineNodes inline={block.inline} {...ctx} />
        </p>
      );
    case 'if':
      return null;
    default:
      assertNever(block);
  }
}
