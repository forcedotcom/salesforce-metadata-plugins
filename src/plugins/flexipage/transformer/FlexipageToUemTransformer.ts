/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { ITransformer } from '../../../shared/uem/transformer/ITransformer.js';
import { UEMFragment, TransformMetadata } from '../../../shared/uem/types/UemMetadata.js';

/**
 * Transformer for converting Flexipage XML content to UEM format
 *
 * TODO: This is a placeholder implementation. The actual transformation logic
 * will be implemented by another team. This currently returns a dummy UEM structure.
 */
export class FlexipageToUemTransformer implements ITransformer<string> {
  /**
   * Transform Flexipage XML content to UEM fragment
   *
   * @param xmlContent - The Flexipage XML content as a string
   * @param filePath - The file path of the source file (for context)
   * @returns Promise resolving to the UEM fragment and transformation metadata
   */
  async transform(
    xmlContent: string,
    filePath: string
  ): Promise<{
    fragment: UEMFragment;
    metadata: TransformMetadata;
  }> {
    // TODO: Replace this placeholder with actual transformation logic
    const placeholderData = {};

    const fragment = JSON.parse(JSON.stringify(placeholderData));

    const metadata: TransformMetadata = {
      sourceType: 'FlexiPage',
      transformedAt: new Date().toISOString(),
      blockCount: 2, // Root + 1 child block
      warnings: [
        {
          type: 'custom',
          message:
            'This is a placeholder transformation. Real UEM structure will be provided later.',
          severity: 'info',
        },
      ],
    };

    return { fragment, metadata };
  }
}
