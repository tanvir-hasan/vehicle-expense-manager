const fs = require("node:fs");
const path = require("node:path");
async function main() {
  const prettier = require(process.argv[2] || "prettier");
  let count = 0;
  async function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) await walk(f);
      else if (/\.(tsx?|css|cjs)$/.test(f)) {
        const source = fs.readFileSync(f, "utf8");
        fs.writeFileSync(f, await prettier.format(source, { filepath: f, printWidth: 100 }));
        count++;
      }
    }
  }
  await walk("src");
  await walk("tests");
  await walk("scripts");
  console.log(`Formatted ${count} source files.`);
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
