const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

const toolsDir = path.resolve(__dirname, "../skills/dbs-content-system/tools");
const scriptPath = path.join(toolsDir, "init-content-system.js");

describe("init-content-system.js", () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "init-cs-"));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test("exits with error when no target argument", () => {
    expect(() => {
      execSync(`node "${scriptPath}"`, { encoding: "utf8", stdio: "pipe" });
    }).toThrow();
  });

  test("creates expected directory structure", () => {
    const targetDir = path.join(tmpDir, "project");
    execSync(`node "${scriptPath}" "${targetDir}"`, { encoding: "utf8" });

    const expectedDirs = [
      "00-规则与索引",
      "01-原始素材区",
      "01-原始素材区/完整副本",
      "02-内容单元库/问题单元",
      "02-内容单元库/概念单元",
      "02-内容单元库/观点单元",
      "02-内容单元库/案例单元",
      "02-内容单元库/方案单元",
      "03-处理状态",
      "04-模板",
      "05-主题地图",
      "06-选题装配",
      "07-脚本与工具",
    ];

    for (const dir of expectedDirs) {
      const fullPath = path.join(targetDir, dir);
      expect(fs.existsSync(fullPath)).toBe(true);
    }
  });

  test("creates CSV state files with headers", () => {
    const targetDir = path.join(tmpDir, "project");
    execSync(`node "${scriptPath}" "${targetDir}"`, { encoding: "utf8" });

    const registry = fs.readFileSync(
      path.join(targetDir, "03-处理状态/来源注册表.csv"),
      "utf8"
    );
    expect(registry).toContain("source_id");

    const pending = fs.readFileSync(
      path.join(targetDir, "03-处理状态/待处理清单.csv"),
      "utf8"
    );
    expect(pending).toContain("path");
  });

  test("copies templates to target", () => {
    const targetDir = path.join(tmpDir, "project");
    execSync(`node "${scriptPath}" "${targetDir}"`, { encoding: "utf8" });

    const templates = [
      "问题单元模板.md",
      "概念单元模板.md",
      "观点单元模板.md",
      "案例单元模板.md",
      "方案单元模板.md",
      "主题地图模板.md",
      "选题装配模板.md",
    ];

    for (const tpl of templates) {
      expect(fs.existsSync(path.join(targetDir, "04-模板", tpl))).toBe(true);
    }
  });

  test("copies scaffold root files", () => {
    const targetDir = path.join(tmpDir, "project");
    execSync(`node "${scriptPath}" "${targetDir}"`, { encoding: "utf8" });

    for (const name of ["AGENTS.md", "CLAUDE.md", "README.md", "SOURCE_OF_TRUTH.md"]) {
      expect(fs.existsSync(path.join(targetDir, name))).toBe(true);
    }
  });

  test("copies scaffold rules", () => {
    const targetDir = path.join(tmpDir, "project");
    execSync(`node "${scriptPath}" "${targetDir}"`, { encoding: "utf8" });

    const rules = [
      "内容单元字段规范.md",
      "内容单元关系规则.md",
      "内容单元去重与版本规则.md",
      "处理流程.md",
      "新增文稿进入系统流程.md",
      "来源命名规范.md",
    ];

    for (const rule of rules) {
      expect(fs.existsSync(path.join(targetDir, "00-规则与索引", rule))).toBe(true);
    }
  });

  test("copies tool scripts to target", () => {
    const targetDir = path.join(tmpDir, "project");
    execSync(`node "${scriptPath}" "${targetDir}"`, { encoding: "utf8" });

    const tools = [
      "rebuild-processing-ledger.js",
      "generate-unit-draft.js",
      "extract-sample-units.js",
      "assemble-topic-from-units.js",
      "generate-source-registry.js",
      "generate-link-map.js",
      "generate-duplicate-candidates.js",
      "fill-obsidian-links.js",
      "summarize-system.js",
    ];

    for (const tool of tools) {
      expect(fs.existsSync(path.join(targetDir, "07-脚本与工具", tool))).toBe(true);
    }
  });

  test("does not overwrite existing state files", () => {
    const targetDir = path.join(tmpDir, "project");
    // First run
    execSync(`node "${scriptPath}" "${targetDir}"`, { encoding: "utf8" });

    // Write custom content to a state file
    const csvPath = path.join(targetDir, "03-处理状态/来源注册表.csv");
    fs.writeFileSync(csvPath, "custom,content\n");

    // Second run
    execSync(`node "${scriptPath}" "${targetDir}"`, { encoding: "utf8" });

    // File should not be overwritten
    const content = fs.readFileSync(csvPath, "utf8");
    expect(content).toBe("custom,content\n");
  });

  test("outputs JSON with targetRoot and created flag", () => {
    const targetDir = path.join(tmpDir, "project");
    const output = execSync(`node "${scriptPath}" "${targetDir}"`, { encoding: "utf8" });
    const result = JSON.parse(output);
    expect(result.created).toBe(true);
    expect(result.targetRoot).toBe(targetDir);
  });
});
