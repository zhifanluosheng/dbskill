#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { walkFiles } = require("./lib/fs-utils");
const { createPaths } = require("./lib/paths");

const { root, unitRoot, themeRoot, assemblyRoot } = createPaths();

function isContentMarkdown(file) {
  return path.extname(file).toLowerCase() === ".md" && path.basename(file).toLowerCase() !== "readme.md";
}

function countContentMarkdownFiles(dir) {
  return walkFiles(dir).filter(isContentMarkdown).length;
}

function countBySubdir(dir) {
  if (!fs.existsSync(dir)) return {};
  const result = {};
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    result[entry.name] = countContentMarkdownFiles(path.join(dir, entry.name));
  }
  return result;
}

function countDirs(dir) {
  if (!fs.existsSync(dir)) return 0;
  let count = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    count += 1;
    count += countDirs(path.join(dir, entry.name));
  }
  return count;
}

const summary = {
  totalUnits: countContentMarkdownFiles(unitRoot),
  unitBreakdown: countBySubdir(unitRoot),
  themeMaps: countContentMarkdownFiles(themeRoot),
  assemblies: countContentMarkdownFiles(assemblyRoot),
  totalFolders: countDirs(root),
  totalFiles: walkFiles(root).length,
};

console.log(JSON.stringify(summary, null, 2));
