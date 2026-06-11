/**
 * Shared utility functions for dbs-content-system tools.
 */

const fs = require("fs");
const path = require("path");

/**
 * Parse a single CSV line respecting quoted fields and escaped quotes.
 */
function parseCsvLine(line) {
  const cells = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === "\"") {
      if (inQuotes && line[i + 1] === "\"") {
        current += "\"";
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells;
}

/**
 * Escape a value for CSV output (wrap in quotes, double internal quotes).
 */
function escapeCsv(value) {
  return `"${String(value ?? "").replaceAll("\"", "\"\"")}"`;
}

/**
 * Recursively walk a directory, returning all file paths.
 * Optionally filter by file extension pattern.
 */
function walkFiles(dir, extPattern) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.name.startsWith(".")) continue;
    if (entry.isDirectory()) files.push(...walkFiles(full, extPattern));
    else if (entry.isFile()) {
      if (!extPattern || extPattern.test(entry.name)) files.push(full);
    }
  }
  return files;
}

/**
 * Walk directory returning only .md files.
 */
function walkMarkdownFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkMarkdownFiles(full));
    else if (entry.isFile() && path.extname(entry.name).toLowerCase() === ".md") files.push(full);
  }
  return files;
}

/**
 * Extract YAML frontmatter string from markdown content.
 * Returns empty string if no frontmatter found.
 */
function extractFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?/);
  return match ? match[1] : "";
}

/**
 * Get a scalar value from YAML-like frontmatter text by field name.
 */
function getScalar(frontmatter, field) {
  const escaped = field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = frontmatter.match(new RegExp(`^${escaped}:\\s*(.+)$`, "m"));
  return match ? match[1].trim() : "";
}

/**
 * Get a YAML list field from frontmatter.
 */
function getList(frontmatter, field) {
  const lines = frontmatter.split("\n");
  const start = lines.findIndex((line) => line.trim() === `${field}:`);
  if (start === -1) return [];

  const items = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.startsWith("  - ")) break;
    items.push(line.replace("  - ", "").trim());
  }
  return items;
}

/**
 * Extract relationships array from frontmatter.
 */
function getRelationships(frontmatter) {
  if (/^relationships:\s*\[\s*\]\s*$/m.test(frontmatter)) return [];
  const lines = frontmatter.split("\n");
  const start = lines.findIndex((line) => line.trim() === "relationships:");
  if (start === -1) return [];
  const block = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.startsWith("  ")) break;
    block.push(line);
  }
  const relationships = [];
  let current = null;
  for (const line of block) {
    const trimmed = line.trim();
    if (trimmed.startsWith("- type:")) {
      if (current) relationships.push(current);
      current = { type: trimmed.slice("- type:".length).trim(), target: "", note: "" };
      continue;
    }
    if (!current) continue;
    if (trimmed.startsWith("target:")) current.target = trimmed.slice("target:".length).trim();
    if (trimmed.startsWith("note:")) current.note = trimmed.slice("note:".length).trim();
  }
  if (current) relationships.push(current);
  return relationships;
}

/**
 * Parse CLI arguments in --key value format.
 */
function parseArgs(argv) {
  const result = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) result[key] = true;
    else {
      result[key] = next;
      i += 1;
    }
  }
  return result;
}

/**
 * Normalize text by removing non-CJK/alphanumeric characters.
 */
function normalizeText(text) {
  return text.replace(/[^\p{Script=Han}A-Za-z0-9]+/gu, "");
}

/**
 * Get unique characters from normalized text.
 */
function uniqueChars(text) {
  return [...new Set(normalizeText(text).split(""))].filter(Boolean);
}

/**
 * Calculate character-level Jaccard-like similarity between two titles.
 */
function titleSimilarity(a, b) {
  const aChars = uniqueChars(a);
  const bChars = uniqueChars(b);
  if (aChars.length === 0 || bChars.length === 0) return 0;
  const bSet = new Set(bChars);
  const shared = aChars.filter((ch) => bSet.has(ch)).length;
  return shared / Math.max(aChars.length, bChars.length);
}

/**
 * Generate a unique pair key from two IDs (sorted).
 */
function pairKey(a, b) {
  return [a, b].sort().join("::");
}

/**
 * Tokenize text into n-gram tokens for matching.
 */
function tokenize(text) {
  const normalized = String(text || "").toLowerCase().trim();
  const parts = normalized
    .replace(/[^\p{Script=Han}a-z0-9]+/gu, " ")
    .split(/\s+/)
    .map((item) => item.trim())
    .filter(Boolean);

  const tokens = new Set();
  for (const part of parts) {
    if (part.length >= 2) tokens.add(part);
    if (/^\p{Script=Han}+$/u.test(part)) {
      for (let size = 2; size <= 3; size += 1) {
        if (part.length < size) continue;
        for (let i = 0; i <= part.length - size; i += 1) {
          tokens.add(part.slice(i, i + size));
        }
      }
    }
  }

  return [...tokens];
}

/**
 * Normalize an assembly title by removing parenthetical annotations.
 */
function normalizeAssemblyTitle(title) {
  return String(title || "")
    .replace(/（[^）]*）/g, " ")
    .replace(/\([^)]*\)/g, " ")
    .replace(/自动推荐版|结构化重组版|调试/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Expand intent tokens for smart matching in assembly.
 */
function expandIntentTokens(title, query) {
  const source = `${normalizeAssemblyTitle(title)} ${query || ""}`;
  const extras = [];

  if (/年轻人/.test(source) && /赚钱|变现|收入/.test(source)) {
    extras.push("兴趣", "变现", "需求", "生意", "具体业务", "老板思维", "生产型兴趣");
  }

  if (/赚钱|变现|收入/.test(source) && !/被动收入|系统赚钱/.test(source)) {
    extras.push("需求", "变现", "生意");
  }

  if (/兴趣/.test(source) && /赚钱|变现/.test(source)) {
    extras.push("生产型兴趣", "具体业务", "能力");
  }

  if (/创业|生意/.test(source)) {
    extras.push("需求", "具体生意", "从右到左");
  }

  return tokenize(extras.join(" "));
}

/**
 * Check if a file is content markdown (not README).
 */
function isContentMarkdown(file) {
  return path.extname(file).toLowerCase() === ".md" && path.basename(file).toLowerCase() !== "readme.md";
}

/**
 * Split a comma-separated list string into trimmed items.
 */
function splitList(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Convert a single-line text by collapsing whitespace.
 */
function oneLine(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

/**
 * Generate a slug from a title (remove invalid filename chars).
 */
function slugFromTitle(title) {
  return title.replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim() || "未命名选题";
}

/**
 * Derive a title from a file path.
 */
function titleFromPath(relPath) {
  return path.basename(relPath, path.extname(relPath)).replace(/[_-]+/g, " ").trim() || "未命名样本";
}

module.exports = {
  parseCsvLine,
  escapeCsv,
  walkFiles,
  walkMarkdownFiles,
  extractFrontmatter,
  getScalar,
  getList,
  getRelationships,
  parseArgs,
  normalizeText,
  uniqueChars,
  titleSimilarity,
  pairKey,
  tokenize,
  normalizeAssemblyTitle,
  expandIntentTokens,
  isContentMarkdown,
  splitList,
  oneLine,
  slugFromTitle,
  titleFromPath,
};
