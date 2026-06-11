const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

const toolsDir = path.resolve(__dirname, "../skills/dbs-content-system/tools");
const scriptPath = path.join(toolsDir, "summarize-system.js");

describe("summarize-system.js", () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "summarize-"));
    fs.mkdirSync(path.join(tmpDir, "02-内容单元库"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "05-主题地图"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "06-选题装配"), { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test("returns zero counts for empty system", () => {
    const output = execSync(`node "${scriptPath}"`, {
      encoding: "utf8",
      cwd: tmpDir,
    });
    const result = JSON.parse(output);
    expect(result.totalUnits).toBe(0);
    expect(result.themeMaps).toBe(0);
    expect(result.assemblies).toBe(0);
    expect(result.totalFolders).toBeGreaterThanOrEqual(0);
    expect(result.totalFiles).toBeGreaterThanOrEqual(0);
  });

  test("counts content units correctly", () => {
    fs.mkdirSync(path.join(tmpDir, "02-内容单元库/问题单元"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "02-内容单元库/概念单元"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, "02-内容单元库/问题单元/q1.md"), "");
    fs.writeFileSync(path.join(tmpDir, "02-内容单元库/问题单元/q2.md"), "");
    fs.writeFileSync(path.join(tmpDir, "02-内容单元库/概念单元/c1.md"), "");

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.totalUnits).toBe(3);
    expect(result.unitBreakdown["问题单元"]).toBe(2);
    expect(result.unitBreakdown["概念单元"]).toBe(1);
  });

  test("excludes README.md from content counts", () => {
    fs.mkdirSync(path.join(tmpDir, "02-内容单元库/问题单元"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, "02-内容单元库/问题单元/q1.md"), "");
    fs.writeFileSync(path.join(tmpDir, "02-内容单元库/问题单元/README.md"), "");

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.totalUnits).toBe(1);
  });

  test("counts theme maps", () => {
    fs.writeFileSync(path.join(tmpDir, "05-主题地图/topic1.md"), "");
    fs.writeFileSync(path.join(tmpDir, "05-主题地图/topic2.md"), "");
    fs.writeFileSync(path.join(tmpDir, "05-主题地图/README.md"), "");

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.themeMaps).toBe(2);
  });

  test("counts assemblies", () => {
    fs.writeFileSync(path.join(tmpDir, "06-选题装配/assembly1.md"), "");

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.assemblies).toBe(1);
  });

  test("counts total folders", () => {
    fs.mkdirSync(path.join(tmpDir, "02-内容单元库/问题单元"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "02-内容单元库/概念单元"), { recursive: true });

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.totalFolders).toBeGreaterThanOrEqual(4);
  });
});
