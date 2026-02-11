/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { colorTokens, resolveTokens } from '@salesforce/metadata-core-sdk/design-system';

/**
 * Highlight selected object in diagrams
 */
export function highlightSelectedObject(objectName: string) {
  const allERDGroups = document.querySelectorAll('#erd-diagram [id*="entity-"]');
  const allClassGroups = document.querySelectorAll('#class-diagram [id*="classId"]');
  let foundBox: Element | null = null;

  // Try ERD diagram first
  for (const group of allERDGroups) {
    const groupId = group.getAttribute('id') || '';
    const box = group.querySelector('.er.entityBox');

    if (!box) continue;

    const match = groupId.match(/entity-([^-]+)/);
    if (!match) continue;

    const extracted = match[1];
    const isMatch =
      extracted === objectName ||
      extracted.toLowerCase() === objectName.toLowerCase() ||
      extracted.replace(/_/g, '').toLowerCase() === objectName.replace(/_/g, '').toLowerCase();

    if (isMatch) {
      const tokens = resolveTokens(colorTokens);

      box.removeAttribute('style');
      // Using node selected state tokens for theme-aware highlighting
      (box as HTMLElement).style.setProperty('fill', tokens.node.bgSelected, 'important');
      (box as HTMLElement).style.setProperty('stroke', tokens.interactive.focusBorder, 'important');
      (box as HTMLElement).style.setProperty('stroke-width', '3px', 'important');
      (box as HTMLElement).style.setProperty(
        'filter',
        `drop-shadow(0 0 10px ${tokens.interactive.focus})`,
        'important'
      );
      foundBox = box;
      console.log('✓ Selected object highlighted in ERD:', objectName);
      break;
    }
  }

  // Also try Class diagram
  if (!foundBox) {
    for (const group of allClassGroups) {
      const groupId = group.getAttribute('id') || '';
      const box = group.querySelector('rect');

      if (!box) continue;

      const extracted = groupId.replace(/^classId-/i, '');
      const isMatch =
        extracted === objectName ||
        extracted.toLowerCase() === objectName.toLowerCase() ||
        extracted.replace(/_/g, '').toLowerCase() === objectName.replace(/_/g, '').toLowerCase() ||
        extracted + '__c' === objectName ||
        (extracted + '__c').toLowerCase() === objectName.toLowerCase();

      if (isMatch) {
        const tokens = resolveTokens(colorTokens);

        box.removeAttribute('style');
        box.removeAttribute('data-selected');
        // Using node selected state tokens for theme-aware highlighting
        box.setAttribute('fill', tokens.node.bgSelected);
        box.setAttribute('stroke', tokens.interactive.focusBorder);
        box.setAttribute('stroke-width', '3');
        box.setAttribute('filter', `drop-shadow(0 0 10px ${tokens.interactive.focus})`);
        box.setAttribute('data-selected', 'true');
        foundBox = box;
        console.log('✓ Selected object highlighted in Class Diagram:', objectName);
        break;
      }
    }
  }
}

/**
 * Clear selection highlights
 */
export function clearSelectionHighlights() {
  document.querySelectorAll('[data-selected="true"]').forEach((el) => {
    el.removeAttribute('data-selected');
    el.removeAttribute('style');
  });
}
