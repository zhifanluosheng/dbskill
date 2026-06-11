const path = require("path");
const fs = require("fs");
const os = require("os");
const {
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
} = require("../skills/dbs-content-system/tools/lib");

// ─── parseCsvLine ────────────────────────────────────────────────────────────

describe("parseCsvLine", () => {
  test("parses simple comma-separated values", () => {
    expect(parseCsvLine("a,b,c")).toEqual(["a", "b", "c"]);
  });

  test("handles quoted fields", () => {
    expect(parseCsvLine('"hello","world"')).toEqual(["hello", "world"]);
  });

  test("handles commas inside quoted fields", () => {
    expect(parseCsvLine('"a,b",c,"d,e"')).toEqual(["a,b", "c", "d,e"]);
  });

  test("handles escaped quotes (doubled quotes)", () => {
    expect(parseCsvLine('"say ""hi""",normal')).toEqual(['say "hi"', "normal"]);
  });

  test("handles empty fields", () => {
    expect(parseCsvLine(",a,,b,")).toEqual(["", "a", "", "b", ""]);
  });

  test("handles single field", () => {
    expect(parseCsvLine("only")).toEqual(["only"]);
  });

  test("handles empty line", () => {
    expect(parseCsvLine("")).toEqual([""]);
  });

  test("handles mixed quoted and unquoted", () => {
    expect(parseCsvLine('SRC-VIDEO-001,"短视频/文稿/001.md",短视频,待补,候选,"脚本生成"')).toEqual([
      "SRC-VIDEO-001",
      "短视频/文稿/001.md",
      "短视频",
      "待补",
      "候选",
      "脚本生成",
    ]);
  });
});

// ─── escapeCsv ───────────────────────────────────────────────────────────────

describe("escapeCsv", () => {
  test("wraps value in quotes", () => {
    expect(escapeCsv("hello")).toBe('"hello"');
  });

  test("escapes internal quotes by doubling", () => {
    expect(escapeCsv('say "hi"')).toBe('"say ""hi"""');
  });

  test("handles null/undefined", () => {
    expect(escapeCsv(null)).toBe('""');
    expect(escapeCsv(undefined)).toBe('""');
  });

  test("handles empty string", () => {
    expect(escapeCsv("")).toBe('""');
  });

  test("converts numbers to strings", () => {
    expect(escapeCsv(42)).toBe('"42"');
  });

  test("handles Chinese text", () => {
    expect(escapeCsv("待补")).toBe('"待补"');
  });
});

// ─── walkFiles ───────────────────────────────────────────────────────────────

describe("walkFiles", () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "walkfiles-"));
    fs.writeFileSync(path.join(tmpDir, "a.md"), "");
    fs.writeFileSync(path.join(tmpDir, "b.txt"), "");
    fs.mkdirSync(path.join(tmpDir, "sub"));
    fs.writeFileSync(path.join(tmpDir, "sub", "c.md"), "");
    fs.writeFileSync(path.join(tmpDir, "sub", "d.js"), "");
    fs.mkdirSync(path.join(tmpDir, ".hidden"));
    fs.writeFileSync(path.join(tmpDir, ".hidden", "e.md"), "");
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test("returns all files recursively (skipping dotfiles)", () => {
    const files = walkFiles(tmpDir);
    expect(files.sort()).toEqual([
      path.join(tmpDir, "a.md"),
      path.join(tmpDir, "b.txt"),
      path.join(tmpDir, "sub", "c.md"),
      path.join(tmpDir, "sub", "d.js"),
    ].sort());
  });

  test("filters by extension pattern", () => {
    const files = walkFiles(tmpDir, /\.md$/i);
    expect(files.sort()).toEqual([
      path.join(tmpDir, "a.md"),
      path.join(tmpDir, "sub", "c.md"),
    ].sort());
  });

  test("returns empty array for non-existent directory", () => {
    expect(walkFiles("/nonexistent/path")).toEqual([]);
  });

  test("skips dotfile directories", () => {
    const files = walkFiles(tmpDir);
    const hidden = files.filter((f) => f.includes(".hidden"));
    expect(hidden).toEqual([]);
  });
});

// ─── walkMarkdownFiles ───────────────────────────────────────────────────────

describe("walkMarkdownFiles", () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "walkmd-"));
    fs.writeFileSync(path.join(tmpDir, "a.md"), "");
    fs.writeFileSync(path.join(tmpDir, "b.MD"), "");
    fs.writeFileSync(path.join(tmpDir, "c.txt"), "");
    fs.mkdirSync(path.join(tmpDir, "sub"));
    fs.writeFileSync(path.join(tmpDir, "sub", "d.md"), "");
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test("returns only .md files", () => {
    const files = walkMarkdownFiles(tmpDir);
    const basenames = files.map((f) => path.basename(f)).sort();
    expect(basenames).toEqual(["a.md", "b.MD", "d.md"].sort());
  });

  test("returns empty for non-existent directory", () => {
    expect(walkMarkdownFiles("/nonexistent")).toEqual([]);
  });
});

// ─── extractFrontmatter ──────────────────────────────────────────────────────

describe("extractFrontmatter", () => {
  test("extracts YAML frontmatter", () => {
    const content = "---\nid: QST-001\ntitle: Hello\n---\n\n# Body";
    expect(extractFrontmatter(content)).toBe("id: QST-001\ntitle: Hello");
  });

  test("returns empty string when no frontmatter", () => {
    expect(extractFrontmatter("# Just a heading\n\nBody text")).toBe("");
  });

  test("handles frontmatter with complex content", () => {
    const content = "---\nid: CON-20240101-001\ntype: 概念单元\nthemes:\n  - 商业\n  - 创业\n---\nContent";
    const fm = extractFrontmatter(content);
    expect(fm).toContain("id: CON-20240101-001");
    expect(fm).toContain("themes:");
  });

  test("handles empty frontmatter", () => {
    const content = "---\n\n---\nBody";
    expect(extractFrontmatter(content)).toBe("");
  });
});

// ─── getScalar ───────────────────────────────────────────────────────────────

describe("getScalar", () => {
  const fm = "id: QST-20240101-001\ntype: 问题单元\ntitle: 如何创业";

  test("extracts scalar field value", () => {
    expect(getScalar(fm, "id")).toBe("QST-20240101-001");
    expect(getScalar(fm, "type")).toBe("问题单元");
    expect(getScalar(fm, "title")).toBe("如何创业");
  });

  test("returns empty string for missing field", () => {
    expect(getScalar(fm, "nonexistent")).toBe("");
  });

  test("trims whitespace from value", () => {
    const fm2 = "title:   spaced value   ";
    expect(getScalar(fm2, "title")).toBe("spaced value");
  });

  test("handles special regex characters in field name", () => {
    const fm2 = "field.name: value";
    expect(getScalar(fm2, "field.name")).toBe("value");
  });
});

// ─── getList ─────────────────────────────────────────────────────────────────

describe("getList", () => {
  test("extracts list items", () => {
    const fm = "themes:\n  - 商业\n  - 创业\n  - AI\nother: value";
    expect(getList(fm, "themes")).toEqual(["商业", "创业", "AI"]);
  });

  test("returns empty array when field not found", () => {
    expect(getList("title: hello", "themes")).toEqual([]);
  });

  test("handles empty list", () => {
    const fm = "themes:\nother: value";
    expect(getList(fm, "themes")).toEqual([]);
  });

  test("stops at non-list line", () => {
    const fm = "keywords:\n  - key1\n  - key2\ntitle: stop here";
    expect(getList(fm, "keywords")).toEqual(["key1", "key2"]);
  });
});

// ─── getRelationships ────────────────────────────────────────────────────────

describe("getRelationships", () => {
  test("extracts relationships with type, target, note", () => {
    const fm = [
      "id: QST-001",
      "relationships:",
      "  - type: 相关",
      "    target: CON-001",
      "    note: 概念定义",
      "  - type: 来源",
      "    target: CAS-002",
      "    note: 案例支撑",
    ].join("\n");

    expect(getRelationships(fm)).toEqual([
      { type: "相关", target: "CON-001", note: "概念定义" },
      { type: "来源", target: "CAS-002", note: "案例支撑" },
    ]);
  });

  test("returns empty array for empty relationships", () => {
    const fm = "id: QST-001\nrelationships: []";
    expect(getRelationships(fm)).toEqual([]);
  });

  test("returns empty array when relationships field missing", () => {
    const fm = "id: QST-001\ntype: 问题单元";
    expect(getRelationships(fm)).toEqual([]);
  });

  test("handles relationship without note", () => {
    const fm = "relationships:\n  - type: 相关\n    target: CON-001";
    expect(getRelationships(fm)).toEqual([
      { type: "相关", target: "CON-001", note: "" },
    ]);
  });
});

// ─── parseArgs ───────────────────────────────────────────────────────────────

describe("parseArgs", () => {
  test("parses key-value pairs", () => {
    expect(parseArgs(["--files", "a.md,b.md", "--theme", "商业"])).toEqual({
      files: "a.md,b.md",
      theme: "商业",
    });
  });

  test("handles boolean flags (no value)", () => {
    expect(parseArgs(["--verbose", "--plan"])).toEqual({
      verbose: true,
      plan: true,
    });
  });

  test("handles mixed flags and values", () => {
    expect(parseArgs(["--files", "x.md", "--dry-run", "--author", "test"])).toEqual({
      files: "x.md",
      "dry-run": true,
      author: "test",
    });
  });

  test("ignores non-flag arguments", () => {
    expect(parseArgs(["positional", "--key", "val"])).toEqual({ key: "val" });
  });

  test("handles empty argv", () => {
    expect(parseArgs([])).toEqual({});
  });
});

// ─── normalizeText ───────────────────────────────────────────────────────────

describe("normalizeText", () => {
  test("removes punctuation and spaces", () => {
    expect(normalizeText("hello, world!")).toBe("helloworld");
  });

  test("keeps Chinese characters", () => {
    expect(normalizeText("如何 创业？")).toBe("如何创业");
  });

  test("keeps alphanumeric", () => {
    expect(normalizeText("ABC123")).toBe("ABC123");
  });

  test("handles empty string", () => {
    expect(normalizeText("")).toBe("");
  });

  test("removes mixed special characters", () => {
    expect(normalizeText("a-b_c.d")).toBe("abcd");
  });
});

// ─── uniqueChars ─────────────────────────────────────────────────────────────

describe("uniqueChars", () => {
  test("returns unique characters from text", () => {
    expect(uniqueChars("aab").sort()).toEqual(["a", "b"]);
  });

  test("normalizes before extracting unique chars", () => {
    expect(uniqueChars("a!a!b")).toEqual(["a", "b"]);
  });

  test("handles Chinese text", () => {
    const chars = uniqueChars("创业创");
    expect(chars.sort()).toEqual(["业", "创"]);
  });

  test("returns empty for empty input", () => {
    expect(uniqueChars("")).toEqual([]);
  });
});

// ─── titleSimilarity ─────────────────────────────────────────────────────────

describe("titleSimilarity", () => {
  test("identical titles return 1", () => {
    expect(titleSimilarity("创业指南", "创业指南")).toBe(1);
  });

  test("completely different titles return 0", () => {
    expect(titleSimilarity("abc", "xyz")).toBe(0);
  });

  test("partially similar titles return between 0 and 1", () => {
    const sim = titleSimilarity("如何创业", "创业方法");
    expect(sim).toBeGreaterThan(0);
    expect(sim).toBeLessThan(1);
  });

  test("empty strings return 0", () => {
    expect(titleSimilarity("", "hello")).toBe(0);
    expect(titleSimilarity("hello", "")).toBe(0);
    expect(titleSimilarity("", "")).toBe(0);
  });

  test("handles punctuation-only strings", () => {
    expect(titleSimilarity("...", "!!!")).toBe(0);
  });
});

// ─── pairKey ─────────────────────────────────────────────────────────────────

describe("pairKey", () => {
  test("sorts ids and joins with ::", () => {
    expect(pairKey("b", "a")).toBe("a::b");
    expect(pairKey("a", "b")).toBe("a::b");
  });

  test("same id yields consistent key", () => {
    expect(pairKey("x", "x")).toBe("x::x");
  });

  test("handles complex IDs", () => {
    expect(pairKey("QST-20240101-001", "CON-20240101-002")).toBe(
      "CON-20240101-002::QST-20240101-001"
    );
  });
});

// ─── tokenize ────────────────────────────────────────────────────────────────

describe("tokenize", () => {
  test("tokenizes Chinese text into bigrams and trigrams", () => {
    const tokens = tokenize("创业指南");
    expect(tokens).toContain("创业");
    expect(tokens).toContain("业指");
    expect(tokens).toContain("指南");
    expect(tokens).toContain("创业指");
    expect(tokens).toContain("业指南");
  });

  test("tokenizes English text", () => {
    const tokens = tokenize("hello world");
    expect(tokens).toContain("hello");
    expect(tokens).toContain("world");
  });

  test("filters out single-character tokens", () => {
    const tokens = tokenize("a b c");
    expect(tokens).toEqual([]);
  });

  test("handles empty input", () => {
    expect(tokenize("")).toEqual([]);
    expect(tokenize(null)).toEqual([]);
  });

  test("lowercases English tokens", () => {
    const tokens = tokenize("Hello");
    expect(tokens).toContain("hello");
  });
});

// ─── normalizeAssemblyTitle ──────────────────────────────────────────────────

describe("normalizeAssemblyTitle", () => {
  test("removes Chinese parenthetical content", () => {
    expect(normalizeAssemblyTitle("年轻人赚钱（自动推荐版）")).toBe("年轻人赚钱");
  });

  test("removes English parenthetical content", () => {
    expect(normalizeAssemblyTitle("topic (debug)")).toBe("topic");
  });

  test("removes known annotation strings", () => {
    expect(normalizeAssemblyTitle("标题自动推荐版")).toBe("标题");
    expect(normalizeAssemblyTitle("主题结构化重组版")).toBe("主题");
    expect(normalizeAssemblyTitle("内容调试")).toBe("内容");
  });

  test("handles null/empty", () => {
    expect(normalizeAssemblyTitle(null)).toBe("");
    expect(normalizeAssemblyTitle("")).toBe("");
  });

  test("collapses multiple spaces", () => {
    expect(normalizeAssemblyTitle("a   b   c")).toBe("a b c");
  });
});

// ─── expandIntentTokens ──────────────────────────────────────────────────────

describe("expandIntentTokens", () => {
  test("expands tokens for 年轻人赚钱", () => {
    const tokens = expandIntentTokens("年轻人赚钱", "");
    expect(tokens.length).toBeGreaterThan(0);
    expect(tokens).toContain("变现");
    expect(tokens).toContain("需求");
  });

  test("expands tokens for 创业 topic", () => {
    const tokens = expandIntentTokens("创业指南", "");
    expect(tokens).toContain("需求");
  });

  test("returns empty for unmatched topic", () => {
    const tokens = expandIntentTokens("天气预报", "");
    expect(tokens).toEqual([]);
  });

  test("uses query parameter", () => {
    const tokens = expandIntentTokens("", "年轻人如何赚钱");
    expect(tokens.length).toBeGreaterThan(0);
  });
});

// ─── isContentMarkdown ───────────────────────────────────────────────────────

describe("isContentMarkdown", () => {
  test("returns true for .md files", () => {
    expect(isContentMarkdown("/path/to/file.md")).toBe(true);
  });

  test("returns false for README.md", () => {
    expect(isContentMarkdown("/path/to/README.md")).toBe(false);
    expect(isContentMarkdown("/path/to/readme.md")).toBe(false);
  });

  test("returns false for non-md files", () => {
    expect(isContentMarkdown("/path/to/file.txt")).toBe(false);
    expect(isContentMarkdown("/path/to/file.js")).toBe(false);
  });
});

// ─── splitList ───────────────────────────────────────────────────────────────

describe("splitList", () => {
  test("splits comma-separated values", () => {
    expect(splitList("a,b,c")).toEqual(["a", "b", "c"]);
  });

  test("trims whitespace", () => {
    expect(splitList(" a , b , c ")).toEqual(["a", "b", "c"]);
  });

  test("filters empty values", () => {
    expect(splitList("a,,b,")).toEqual(["a", "b"]);
  });

  test("handles empty/null input", () => {
    expect(splitList("")).toEqual([]);
    expect(splitList(null)).toEqual([]);
  });
});

// ─── oneLine ─────────────────────────────────────────────────────────────────

describe("oneLine", () => {
  test("collapses whitespace", () => {
    expect(oneLine("hello   world")).toBe("hello world");
  });

  test("removes newlines", () => {
    expect(oneLine("line1\nline2\nline3")).toBe("line1 line2 line3");
  });

  test("trims leading/trailing whitespace", () => {
    expect(oneLine("  hello  ")).toBe("hello");
  });

  test("handles null", () => {
    expect(oneLine(null)).toBe("");
  });
});

// ─── slugFromTitle ───────────────────────────────────────────────────────────

describe("slugFromTitle", () => {
  test("removes invalid filename characters", () => {
    expect(slugFromTitle('a/b\\c:d*e?"f<g>h|i')).toBe("a b c d e f g h i");
  });

  test("returns default for empty title", () => {
    expect(slugFromTitle("")).toBe("未命名选题");
  });

  test("preserves Chinese characters", () => {
    expect(slugFromTitle("创业指南")).toBe("创业指南");
  });

  test("collapses spaces", () => {
    expect(slugFromTitle("a   b   c")).toBe("a b c");
  });
});

// ─── titleFromPath ───────────────────────────────────────────────────────────

describe("titleFromPath", () => {
  test("extracts title from filename", () => {
    expect(titleFromPath("path/to/my_file.md")).toBe("my file");
  });

  test("replaces dashes and underscores with spaces", () => {
    expect(titleFromPath("hello-world_test.txt")).toBe("hello world test");
  });

  test("returns default for empty result", () => {
    expect(titleFromPath("_.md")).toBe("未命名样本");
  });

  test("handles paths with Chinese characters", () => {
    expect(titleFromPath("创业-指南.md")).toBe("创业 指南");
  });
});
