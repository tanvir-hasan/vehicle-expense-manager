// Optional offline syntax validation using an existing TypeScript compiler.
// Usage: node scripts/check-syntax.cjs C:/path/to/typescript/lib/typescript.js
const fs = require("node:fs");
const path = require("node:path");
const ts = require(process.argv[2] || "typescript");
let count = 0;
let errors = 0;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.tsx?$/.test(file)) {
      count++;
      const source = ts.createSourceFile(
        file,
        fs.readFileSync(file, "utf8"),
        ts.ScriptTarget.Latest,
        true,
        file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
      );
      for (const diagnostic of source.parseDiagnostics) {
        errors++;
        const p = source.getLineAndCharacterOfPosition(diagnostic.start || 0);
        console.error(
          `${file}:${p.line + 1}:${p.character + 1} ${ts.flattenDiagnosticMessageText(diagnostic.messageText, " ")}`,
        );
      }
    }
  }
}
walk("src");
walk("tests");
console.log(`${count} TypeScript files parsed; ${errors} syntax errors.`);
process.exitCode = errors ? 1 : 0;
