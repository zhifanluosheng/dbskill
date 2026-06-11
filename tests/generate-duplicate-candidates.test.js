const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

const toolsDir = path.resolve(__dirname, "../skills/dbs-content-system/tools");
const scriptPath = path.join(toolsDir, "generate-duplicate-candidates.js");
const { parseCsvLine } = require("../skills/dbs-content-system/tools/lib");

function createUnit(dir, filename, fields) {
  const fmLines = [];
  for (const [key, value] of Object.entries(fields)) {
    if (Array.isArray(value)) {
      fmLines.push(`${key}:`);
      for (const item of value) fmLines.push(`  - ${item}`);
    } else {
      fmLines.push(`${key}: ${value}`);
    }
  }
  const content = `---\n${fmLines.join("\n")}\n---\n\n# Content\n`;
  fs.writeFileSync(path.join(dir, filename), content);
}

describe("generate-duplicate-candidates.js", () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "dup-candidates-"));
    fs.mkdirSync(path.join(tmpDir, "02-内容单元库/问题单元"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "02-内容单元库/概念单元"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "03-处理状态"), { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test("produces empty output with no units", () => {
    const output = execSync(`node "${scriptPath}"`, {
      encoding: "utf8",
      cwd: tmpDir,
    });
    const result = JSON.parse(output);
    expect(result.candidateCount).toBe(0);
  });

  test("identifies candidates with shared themes and keywords", () => {
    const unitDir = path.join(tmpDir, "02-内容单元库/问题单元");

    createUnit(unitDir, "QST-001_问题A.md", {
      id: "QST-001",
      type: "问题单元",
      title: "如何赚钱",
      themes: ["商业", "赚钱"],
      keywords: ["变现", "创业"],
      source_documents: ["SRC-001"],
    });

    createUnit(unitDir, "QST-002_问题B.md", {
      id: "QST-002",
      type: "问题单元",
      title: "怎样赚钱",
      themes: ["商业", "赚钱"],
      keywords: ["变现", "副业"],
      source_documents: ["SRC-001"],
    });

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.candidateCount).toBeGreaterThan(0);

    const csv = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/去重候选索引.csv"),
      "utf8"
    );
    const lines = csv.trim().split("\n");
    expect(lines.length).toBeGreaterThan(1);
  });

  test("does not pair units of different types", () => {
    createUnit(path.join(tmpDir, "02-内容单元库/问题单元"), "QST-001_q.md", {
      id: "QST-001",
      type: "问题单元",
      title: "如何赚钱",
      themes: ["商业"],
      keywords: ["创业"],
      source_documents: ["SRC-001"],
    });

    createUnit(path.join(tmpDir, "02-内容单元库/概念单元"), "CON-001_c.md", {
      id: "CON-001",
      type: "概念单元",
      title: "如何赚钱",
      themes: ["商业"],
      keywords: ["创业"],
      source_documents: ["SRC-001"],
    });

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.candidateCount).toBe(0);
  });

  test("preserves existing review statuses", () => {
    const unitDir = path.join(tmpDir, "02-内容单元库/问题单元");

    createUnit(unitDir, "QST-001_A.md", {
      id: "QST-001",
      type: "问题单元",
      title: "赚钱方法",
      themes: ["商业"],
      keywords: ["变现"],
      source_documents: ["SRC-001"],
    });

    createUnit(unitDir, "QST-002_B.md", {
      id: "QST-002",
      type: "问题单元",
      title: "赚钱技巧",
      themes: ["商业"],
      keywords: ["变现"],
      source_documents: ["SRC-001"],
    });

    // Create existing review
    fs.writeFileSync(
      path.join(tmpDir, "03-处理状态/去重候选索引.csv"),
      [
        '"unit_a_id","unit_a_type","unit_a_title","unit_b_id","unit_b_type","unit_b_title","shared_themes","shared_keywords","shared_sources","title_similarity","score","candidate_type","candidate_reason","status","note","unit_a_file","unit_b_file"',
        '"QST-001","问题单元","赚钱方法","QST-002","问题单元","赚钱技巧","商业","变现","SRC-001","0.75","10","同义重复候选","自动识别","已确认重复","经人工确认","",""',
      ].join("\n") + "\n"
    );

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);

    const csv = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/去重候选索引.csv"),
      "utf8"
    );
    expect(csv).toContain("已确认重复");
  });

  test("writes summary markdown file", () => {
    const unitDir = path.join(tmpDir, "02-内容单元库/问题单元");

    createUnit(unitDir, "QST-001_A.md", {
      id: "QST-001",
      type: "问题单元",
      title: "问题一",
      themes: ["主题A"],
      keywords: ["关键词1"],
      source_documents: [],
    });

    execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });

    const summary = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/去重与冲突总览.md"),
      "utf8"
    );
    expect(summary).toContain("# 去重与冲突总览");
  });

  test("handles manual candidates from CSV", () => {
    const unitDir = path.join(tmpDir, "02-内容单元库/问题单元");

    createUnit(unitDir, "QST-001_A.md", {
      id: "QST-001",
      type: "问题单元",
      title: "独立标题一",
      themes: ["主题X"],
      keywords: ["key1"],
      source_documents: [],
    });

    createUnit(unitDir, "QST-002_B.md", {
      id: "QST-002",
      type: "问题单元",
      title: "完全不同的标题",
      themes: ["主题Y"],
      keywords: ["key2"],
      source_documents: [],
    });

    // Add manual candidate
    fs.writeFileSync(
      path.join(tmpDir, "03-处理状态/人工去重候选.csv"),
      '"unit_a_id","unit_b_id","reason","status","note"\n"QST-001","QST-002","人工发现相似","待人工判断",""\n'
    );

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.candidateCount).toBeGreaterThanOrEqual(1);

    const csv = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/去重候选索引.csv"),
      "utf8"
    );
    expect(csv).toContain("人工补充候选");
  });
});
