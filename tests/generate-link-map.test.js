const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

const toolsDir = path.resolve(__dirname, "../skills/dbs-content-system/tools");
const scriptPath = path.join(toolsDir, "generate-link-map.js");
const { parseCsvLine } = require("../skills/dbs-content-system/tools/lib");

function createUnit(dir, filename, frontmatter) {
  const content = `---\n${frontmatter}\n---\n\n# Content\n`;
  fs.writeFileSync(path.join(dir, filename), content);
}

describe("generate-link-map.js", () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "link-map-"));
    fs.mkdirSync(path.join(tmpDir, "02-内容单元库/问题单元"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "02-内容单元库/概念单元"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "03-处理状态"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "05-主题地图"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "06-选题装配"), { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test("generates empty outputs when no units exist", () => {
    const output = execSync(`node "${scriptPath}"`, {
      encoding: "utf8",
      cwd: tmpDir,
    });
    const result = JSON.parse(output);
    expect(result.totalUnits).toBe(0);
    expect(result.relationCount).toBe(0);
  });

  test("maps relationships between units", () => {
    createUnit(
      path.join(tmpDir, "02-内容单元库/问题单元"),
      "QST-001_问题.md",
      [
        "id: QST-001",
        "type: 问题单元",
        "title: 如何创业",
        "relationships:",
        "  - type: 相关",
        "    target: CON-001",
        "    note: 概念关联",
      ].join("\n")
    );

    createUnit(
      path.join(tmpDir, "02-内容单元库/概念单元"),
      "CON-001_概念.md",
      ["id: CON-001", "type: 概念单元", "title: 创业概念"].join("\n")
    );

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.totalUnits).toBe(2);
    expect(result.unitsWithRelationships).toBe(1);
    expect(result.relationCount).toBe(1);
  });

  test("writes relation CSV with correct columns", () => {
    createUnit(
      path.join(tmpDir, "02-内容单元库/问题单元"),
      "QST-001_q.md",
      [
        "id: QST-001",
        "type: 问题单元",
        "title: 测试问题",
        "relationships:",
        "  - type: 延伸",
        "    target: CON-002",
      ].join("\n")
    );

    execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });

    const csv = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/关系索引.csv"),
      "utf8"
    );
    const header = parseCsvLine(csv.split("\n")[0]);
    expect(header).toEqual([
      "source_id",
      "source_type",
      "source_title",
      "relation_type",
      "target_id",
      "target_type",
      "target_title",
      "note",
      "source_file",
      "target_file",
      "status",
    ]);

    // Second line should have status "目标缺失" since CON-002 doesn't exist
    const dataLine = csv.trim().split("\n")[1];
    const cells = parseCsvLine(dataLine);
    expect(cells[cells.length - 1]).toBe("目标缺失");
  });

  test("marks valid relations as 有效", () => {
    createUnit(
      path.join(tmpDir, "02-内容单元库/问题单元"),
      "QST-001_q.md",
      [
        "id: QST-001",
        "type: 问题单元",
        "title: 问题A",
        "relationships:",
        "  - type: 相关",
        "    target: CON-001",
      ].join("\n")
    );

    createUnit(
      path.join(tmpDir, "02-内容单元库/概念单元"),
      "CON-001_c.md",
      ["id: CON-001", "type: 概念单元", "title: 概念A"].join("\n")
    );

    execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });

    const csv = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/关系索引.csv"),
      "utf8"
    );
    const dataLine = csv.trim().split("\n")[1];
    const cells = parseCsvLine(dataLine);
    expect(cells[cells.length - 1]).toBe("有效");
  });

  test("writes relation summary markdown", () => {
    createUnit(
      path.join(tmpDir, "02-内容单元库/问题单元"),
      "QST-001_q.md",
      [
        "id: QST-001",
        "type: 问题单元",
        "title: 问题A",
        "relationships:",
        "  - type: 相关",
        "    target: CON-001",
      ].join("\n")
    );

    createUnit(
      path.join(tmpDir, "02-内容单元库/概念单元"),
      "CON-001_c.md",
      ["id: CON-001", "type: 概念单元", "title: 概念A"].join("\n")
    );

    execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });

    const summary = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/关系总览.md"),
      "utf8"
    );
    expect(summary).toContain("# 关系总览");
    expect(summary).toContain("内容单元总数：2");
    expect(summary).toContain("关系总数：1");
    expect(summary).toContain("所有关系统一指向有效内容单元");
  });

  test("handles empty relationships array", () => {
    createUnit(
      path.join(tmpDir, "02-内容单元库/问题单元"),
      "QST-001_q.md",
      ["id: QST-001", "type: 问题单元", "title: 无关系", "relationships: []"].join("\n")
    );

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.totalUnits).toBe(1);
    expect(result.relationCount).toBe(0);
  });
});
