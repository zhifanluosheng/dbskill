const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

const toolsDir = path.resolve(__dirname, "../skills/dbs-content-system/tools");
const scriptPath = path.join(toolsDir, "fill-obsidian-links.js");

function createUnit(dir, filename, frontmatter, body) {
  const content = `---\n${frontmatter}\n---\n${body}`;
  fs.writeFileSync(path.join(dir, filename), content);
}

describe("fill-obsidian-links.js", () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fill-links-"));
    fs.mkdirSync(path.join(tmpDir, "02-内容单元库/问题单元"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "02-内容单元库/概念单元"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "05-主题地图"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "06-选题装配"), { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test("outputs zero changes for empty system", () => {
    const output = execSync(`node "${scriptPath}"`, {
      encoding: "utf8",
      cwd: tmpDir,
    });
    const result = JSON.parse(output);
    expect(result.changedFiles).toBe(0);
    expect(result.changedLinks).toBe(0);
  });

  test("replaces backtick-wrapped IDs with Obsidian links", () => {
    createUnit(
      path.join(tmpDir, "02-内容单元库/问题单元"),
      "QST-001_问题.md",
      "id: QST-001",
      "\n参见 `CON-001` 了解详情\n"
    );

    createUnit(
      path.join(tmpDir, "02-内容单元库/概念单元"),
      "CON-001_概念.md",
      "id: CON-001",
      "\n这是一个概念\n"
    );

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.changedLinks).toBeGreaterThan(0);

    const content = fs.readFileSync(
      path.join(tmpDir, "02-内容单元库/问题单元/QST-001_问题.md"),
      "utf8"
    );
    expect(content).toContain("[[CON-001_概念]]");
    expect(content).not.toContain("`CON-001`");
  });

  test("replaces bare IDs with Obsidian links", () => {
    createUnit(
      path.join(tmpDir, "02-内容单元库/问题单元"),
      "QST-001_问题.md",
      "id: QST-001",
      "\n参见 CON-001 了解详情\n"
    );

    createUnit(
      path.join(tmpDir, "02-内容单元库/概念单元"),
      "CON-001_概念.md",
      "id: CON-001",
      "\n这是一个概念\n"
    );

    execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });

    const content = fs.readFileSync(
      path.join(tmpDir, "02-内容单元库/问题单元/QST-001_问题.md"),
      "utf8"
    );
    expect(content).toContain("[[CON-001_概念]]");
  });

  test("does not replace IDs inside code fences", () => {
    createUnit(
      path.join(tmpDir, "02-内容单元库/问题单元"),
      "QST-001_问题.md",
      "id: QST-001",
      "\n```\nCON-001\n```\n"
    );

    createUnit(
      path.join(tmpDir, "02-内容单元库/概念单元"),
      "CON-001_概念.md",
      "id: CON-001",
      "\n概念内容\n"
    );

    execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });

    const content = fs.readFileSync(
      path.join(tmpDir, "02-内容单元库/问题单元/QST-001_问题.md"),
      "utf8"
    );
    expect(content).toContain("```\nCON-001\n```");
  });

  test("syncs association section from frontmatter relationships", () => {
    createUnit(
      path.join(tmpDir, "02-内容单元库/问题单元"),
      "QST-001_问题.md",
      [
        "id: QST-001",
        "relationships:",
        "  - type: 相关",
        "    target: CON-001",
      ].join("\n"),
      "\n# 问题内容\n\n正文\n"
    );

    createUnit(
      path.join(tmpDir, "02-内容单元库/概念单元"),
      "CON-001_概念.md",
      "id: CON-001",
      "\n概念内容\n"
    );

    execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });

    const content = fs.readFileSync(
      path.join(tmpDir, "02-内容单元库/问题单元/QST-001_问题.md"),
      "utf8"
    );
    expect(content).toContain("## 关联单元");
    expect(content).toContain("[[CON-001_概念]]");
  });

  test("does not modify files when no changes needed", () => {
    createUnit(
      path.join(tmpDir, "02-内容单元库/问题单元"),
      "QST-001_问题.md",
      "id: QST-001",
      "\n无需替换的内容\n"
    );

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.changedFiles).toBe(0);
  });
});
