/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

export interface FormulaToken {
  text: string;
  offset: number;
  kind?: 'comment' | 'literal' | 'logical' | 'operator' | 'identifier';
  commentParts?: RegExpMatchArray | null;
}

export function highlightFormula(source: string): FormulaToken[] {
  const matches = source.matchAll(
    /(?<comment>\/\*(?:\\\*\/|[^*\\]|\*(?!\/)|\\)*?(?:\*\/|$))|(?<string>"(?:\\[\s\S]|[^"\\])*"?|'(?:\\[\s\S]|[^'\\])*'?)|(?<call>[A-Za-z_$\u0130\u212A][\w$:.#\u0130\u212A]*(?=\s*\())|(?<identifier>[A-Za-z_$\u0130\u212A][\w$:.#\u0130\u212A]*)|(?<number>\d+(?:\.\d+)?)|(?<operator><=|>=|!=|<>|==|=>|&&|\|\||[=<>+*/&|!~^-])/g
  );
  const tokens: FormulaToken[] = [];
  let offset = 0;

  for (const { 0: text, index, groups } of matches) {
    if (index > offset) tokens.push({ text: source.slice(offset, index), offset });
    const kind = groups?.comment
      ? 'comment'
      : groups?.string ||
          groups?.number ||
          (groups?.identifier && /^(TRUE|FALSE|NULL)$/i.test(text))
        ? 'literal'
        : groups?.call
          ? /^(AND|OR|NOT)$/i.test(text)
            ? 'logical'
            : undefined
          : groups?.operator || /^NOT$/i.test(text)
            ? 'operator'
            : 'identifier';
    const commentParts = groups?.comment
      ? text.match(/^(\/\*[ 	-]*)([\s\S]*?)([ 	-]*\*\/)?$/)
      : undefined;
    tokens.push({ text, offset: index, kind, commentParts });
    offset = index + text.length;
  }
  if (offset < source.length) tokens.push({ text: source.slice(offset), offset });
  return tokens;
}
