# Offline Formula Engine parser

This plugin runs an ANTLR JavaScript parser generated from Salesforce Formula Engine
[118bbca82d0791eab43c413aff4f243d0f0af59e](https://github.com/salesforce/formula-engine/tree/118bbca82d0791eab43c413aff4f243d0f0af59e).
`grammar/Formula.g4` changes only the target-specific Java predicates and the
subscript flag setup. `grammar/LexerRules.g4` is copied verbatim. The upstream
license and the ANTLR runtime license are included in the generated module.

`analyzeFormula.ts` ports the AST shape from `ANTLR4GrammarVisitor`, template scanning
from `FormulaUtils.parseTemplate`, and reference collection from
`BaseFormulaInfoImpl.getReferencedNames`. `astTokens.ts` uses the IDs from the Java
0.9.15 release. The AST contains token types, text, and ordered children. References
are syntactic names. Metadata resolution and formula evaluation are outside the parser.
The Validation Rule visualizer uses expression mode and displays the expression below the AST root.

To regenerate, copy the files from `grammar/` into a scratch JS project with
`antlr4@4.13.2` and esbuild. Run these commands there.

```sh
java -jar antlr-4.13.2-complete.jar -Dlanguage=JavaScript -no-listener -no-visitor Formula.g4
esbuild parser-entry.mjs --bundle --format=esm --platform=browser --target=es2020 --minify --legal-comments=inline --outfile=parser.js
```

Replace the bundle body in `generated/formulaParser.ts`, preserving the generated
file header and both licenses. Compare ASTs and reference sets with the Java parser
when changing the grammar or visitor. The plugin's ordinary build uses the included
bundle and requires no Java or additional npm dependencies.
