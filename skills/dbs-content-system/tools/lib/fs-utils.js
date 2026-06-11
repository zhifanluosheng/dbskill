/**
 * Shared filesystem utilities: recursive walk and ensureDir.
 */

const fs = require("fs");
const path = require("path");

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function walkFiles(dir, filter) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(full, filter));
    } else if (entry.isFile()) {
      if (!filter || filter(entry.name)) files.push(full);
    }
  }
  return files;
}

function walkMarkdownFiles(dir) {
  return walkFiles(dir, (name) => path.extname(name).toLowerCase() === ".md");
}

function walkLedgerFiles(dir) {
  return walkFiles(dir, (name) => /\.(md|txt|html|csv|json|jsonl)$/i.test(name));
}

module.exports = { ensureDir, walkFiles, walkMarkdownFiles, walkLedgerFiles };
