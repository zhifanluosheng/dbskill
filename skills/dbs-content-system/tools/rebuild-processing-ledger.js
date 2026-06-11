#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { escapeCsv } = require("./lib/csv");
const { walkLedgerFiles } = require("./lib/fs-utils");
const { createPaths } = require("./lib/paths");
const { ledgerCatalog } = require("./lib/constants");

const { root, sourceRoot, stateRoot } = createPaths();

const rawIndexPath = path.join(stateRoot, "原始素材索引.csv");
const pendingPath = path.join(stateRoot, "待处理清单.csv");
const processedPath = path.join(stateRoot, "已处理清单.csv");

function readProcessedPaths() {
  const processed = new Set();
  if (!fs.existsSync(processedPath)) return processed;
  const lines = fs.readFileSync(processedPath, "utf8").split("\n").slice(1);
  for (const line of lines) {
    if (!line.trim()) continue;
    const match = line.match(/^"((?:[^"]|"")*)"/);
    if (!match) continue;
    processed.add(match[1].replaceAll("\"\"", "\""));
  }
  return processed;
}

const processed = readProcessedPaths();
const rawRows = [["path", "category"]];
const pendingRows = [["path", "status", "source_type", "notes"]];

for (const rule of ledgerCatalog) {
  const files = rule.dirs
    .flatMap((rel) => walkLedgerFiles(path.join(sourceRoot, rel)))
    .map((file) => path.relative(sourceRoot, file).replaceAll(path.sep, "/"))
    .sort((a, b) => a.localeCompare(b, "zh-Hans-CN"));

  for (const rel of files) {
    rawRows.push([rel, rule.category]);
    if (!processed.has(rel)) pendingRows.push([rel, "待处理", rule.sourceType, ""]);
  }
}

fs.writeFileSync(rawIndexPath, rawRows.map((row) => row.map(escapeCsv).join(",")).join("\n") + "\n");
fs.writeFileSync(pendingPath, pendingRows.map((row) => row.map(escapeCsv).join(",")).join("\n") + "\n");

console.log(JSON.stringify({
  rawIndexPath,
  pendingPath,
  rawCount: rawRows.length - 1,
  pendingCount: pendingRows.length - 1,
}, null, 2));
