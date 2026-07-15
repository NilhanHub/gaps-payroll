const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const webRoot = path.join(repoRoot, "apps", "web");
const generatedTypeDirectories = [
  path.join(webRoot, ".next", "types"),
  path.join(webRoot, ".next", "dev", "types"),
];

for (const directoryPath of generatedTypeDirectories) {
  fs.rmSync(directoryPath, {
    force: true,
    recursive: true,
  });
}
