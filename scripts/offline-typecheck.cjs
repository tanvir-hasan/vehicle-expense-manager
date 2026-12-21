// Partial diagnostic aid only: uses explicitly supplied local packages when npm is unavailable.
const path = require("node:path");
const root = process.argv[2];
if (!root) throw new Error("Supply an existing node_modules directory.");
const ts = require(path.join(root, "typescript/lib/typescript.js"));
const config = ts.readConfigFile("tsconfig.json", ts.sys.readFile);
const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, process.cwd());
parsed.options.typeRoots = [path.join(root, "@types")];
parsed.options.incremental = false;
const host = ts.createCompilerHost(parsed.options);
host.resolveModuleNames = (names, containing) =>
  names.map(
    (name) =>
      ts.resolveModuleName(name, containing, parsed.options, host).resolvedModule ??
      ts.resolveModuleName(name, path.join(root, "__offline__.ts"), parsed.options, host)
        .resolvedModule,
  );
const program = ts.createProgram(parsed.fileNames, parsed.options, host);
const diagnostics = ts.getPreEmitDiagnostics(program);
for (const d of diagnostics) {
  const p = d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start) : null;
  console.log(
    `${d.file?.fileName ?? ""}${p ? `:${p.line + 1}:${p.character + 1}` : ""} TS${d.code} ${ts.flattenDiagnosticMessageText(d.messageText, " ")}`,
  );
}
console.log(
  `Partial check: ${diagnostics.length} diagnostics. Missing packages prevent a complete typecheck.`,
);
process.exitCode = diagnostics.length ? 1 : 0;
