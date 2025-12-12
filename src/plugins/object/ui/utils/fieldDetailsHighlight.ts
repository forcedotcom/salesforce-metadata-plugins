/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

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
      box.removeAttribute('style');
      (box as HTMLElement).style.setProperty('fill', '#4a90e2', 'important');
      (box as HTMLElement).style.setProperty('stroke', '#5da3f5', 'important');
      (box as HTMLElement).style.setProperty('stroke-width', '3px', 'important');
      (box as HTMLElement).style.setProperty(
        'filter',
        'drop-shadow(0 0 10px rgba(74, 144, 226, 0.7))',
        'important'
      );
      foundBox = box;
      console.log('✓ Selected object highlighted in ERD (blue):', objectName);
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
        box.removeAttribute('style');
        box.removeAttribute('data-selected');
        box.setAttribute('fill', '#4a90e2');
        box.setAttribute('stroke', '#5da3f5');
        box.setAttribute('stroke-width', '3');
        box.setAttribute('filter', 'drop-shadow(0 0 10px rgba(74, 144, 226, 0.7))');
        box.setAttribute('data-selected', 'true');
        foundBox = box;
        console.log('✓ Selected object highlighted in Class Diagram (blue):', objectName);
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
