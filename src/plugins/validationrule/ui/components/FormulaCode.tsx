/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { highlightFormula } from './highlight';

export function FormulaCode({ source }: { source: string }) {
  return (
    <code>
      {highlightFormula(source).map(({ text, offset, kind, commentParts }) =>
        kind ? (
          <span className={`vr-token-${kind}`} key={offset}>
            {commentParts ? (
              <>
                {commentParts[1]}
                <span className="vr-token-comment-text">{commentParts[2]}</span>
                {commentParts[3]}
              </>
            ) : (
              text
            )}
          </span>
        ) : (
          text
        )
      )}
    </code>
  );
}
