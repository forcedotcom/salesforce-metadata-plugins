import antlr4 from 'antlr4';
import FormulaLexer from './FormulaLexer.js';
import FormulaParser from './FormulaParser.js';

const errors = new (class extends antlr4.error.ErrorListener {
  syntaxError(_recognizer, _token, line, column, message) {
    throw new SyntaxError(`Line ${line}, column ${column + 1}: ${message}`);
  }
})();

export function parse(source, allowSubscripts, parseAsReference) {
  const lexer = new FormulaLexer(new antlr4.InputStream(source, false));
  lexer.removeErrorListeners();
  lexer.addErrorListener(errors);
  const parser = new FormulaParser(new antlr4.CommonTokenStream(lexer));
  parser.removeErrorListeners();
  parser.addErrorListener(errors);
  parser.allowSubscripts = allowSubscripts;
  return parseAsReference ? parser.fieldReferenceRoot() : parser.formula();
}

export const syntaxRules = FormulaParser.ruleNames;
export const syntaxTokens = FormulaParser.symbolicNames;
