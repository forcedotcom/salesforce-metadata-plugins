/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { ITransformer } from '../../../shared/uem/transformer/ITransformer.js';
import {
  Block,
  Field,
  Region,
  TransformMetadata,
  UEMFragment,
} from '../../../shared/uem/types/UemMetadata.js';
import {
  BlockType,
  FieldBlockType,
  FlexipageToUEMTransformerHelper,
  RegionBlockType,
  UEMChild,
} from './FlexipageToUEMTransformerHelper.js';

export class FlexipageToUemTransformer implements ITransformer<string> {
  private readonly helper = new FlexipageToUEMTransformerHelper();

  async transform(
    xmlContent: string,
    _filePath: string
  ): Promise<{
    fragment: UEMFragment;
    metadata: TransformMetadata;
  }> {
    const uemView = this.helper.transform(xmlContent);
    const fragment = this.blockToFragment(uemView.view);

    const metadata: TransformMetadata = {
      sourceType: 'FlexiPage',
      transformedAt: new Date().toISOString(),
      blockCount: this.countBlocks(fragment),
      masterLabel: uemView.masterLabel,
      pageType: uemView.pageType,
      template: uemView.template,
      regionCount: this.countRegions(fragment),
      description: uemView.description,
      sobjectType: uemView.sobjectType,
    };

    return { fragment, metadata };
  }

  // ---------------------------------------------------------------------------
  // Conversion helpers: internal UEMView types → shared UEMFragment types
  // ---------------------------------------------------------------------------

  private blockToFragment(block: BlockType): UEMFragment {
    return {
      type: 'block',
      definition: block.definition,
      attributes: block.attributes,
      children: block.children?.map((c) => this.convertChild(c)),
    };
  }

  private convertChild(child: UEMChild): Block | Region | Field {
    if (child.type === 'block') {
      return this.convertBlock(child);
    }
    if (child.type === 'region') {
      return this.convertRegion(child);
    }
    return this.convertField(child);
  }

  private convertBlock(block: BlockType): Block {
    return {
      type: 'block',
      definition: block.definition,
      attributes: block.attributes,
      children: block.children?.map((c) => this.convertChild(c)),
    };
  }

  private convertRegion(region: RegionBlockType): Region {
    return {
      type: 'region',
      name: region.name,
      children: region.children?.map((c) => this.convertChild(c as UEMChild)),
    };
  }

  private convertField(field: FieldBlockType): Field {
    return {
      type: 'field',
      definition: field.definition,
      attributes: field.attributes,
    };
  }

  private countRegions(node: UEMFragment | Block | Region | Field): number {
    let count = node.type === 'region' ? 1 : 0;
    if ('children' in node && node.children) {
      for (const child of node.children) {
        count += this.countRegions(child);
      }
    }
    return count;
  }

  private countBlocks(node: UEMFragment | Block | Region | Field): number {
    let count = node.type === 'block' || node.type === 'field' ? 1 : 0;
    if ('children' in node && node.children) {
      for (const child of node.children) {
        count += this.countBlocks(child);
      }
    }
    return count;
  }
}
