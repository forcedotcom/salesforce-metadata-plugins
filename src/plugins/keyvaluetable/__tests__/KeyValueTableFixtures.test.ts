/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { readdirSync, readFileSync, statSync } from 'fs';
import { join, resolve } from 'path';
import { KeyValueTableParser } from '../KeyValueTableParser';
import { KeyValueTableVisualizer } from '../KeyValueTableVisualizer';
import type { KeyValueTableData } from '../types/KeyValueTableData';

type Transform = (xml: string, filePath: string) => KeyValueTableData;
const transform: Transform = (xml, filePath) =>
  (new KeyValueTableParser() as unknown as { transform: Transform }).transform(xml, filePath);

const ROOT = resolve(__dirname, '../../../../platforms/e2e/shared/test-data/sfdx-project');
const patterns = new KeyValueTableVisualizer().getMetadataPluginInfo().filePatterns;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(join(ROOT, 'force-app')).filter((f) => patterns.some((p) => f.endsWith(p)));

describe('KeyValueTable e2e fixture project', () => {
  it('has at least one fixture for every claimed suffix', () => {
    const missing = patterns.filter((p) => !files.some((f) => f.endsWith(p)));
    expect(missing).toEqual([]);
  });

  it.each(files.map((f) => [f.slice(ROOT.length + 1), f] as const))('parses %s', (_n, file) => {
    const data = transform(readFileSync(file, 'utf8'), file);
    expect(data.apiName).not.toBe('');
    expect(data.entries.length + data.lists.length + (data.trees?.length ?? 0)).toBeGreaterThan(0);
    for (const list of data.lists) {
      expect(list.rows.every((r) => r.length === list.columns.length)).toBe(true);
    }
  });
});
