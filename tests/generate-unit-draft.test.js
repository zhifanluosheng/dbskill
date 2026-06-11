const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

const toolsDir = path.resolve(__dirname, "../skills/dbs-content-system/tools");
const initScript = path.join(toolsDir, "init-content-system.js");
const scriptPath = path.join(toolsDir, "generate-unit-draft.js");

describe("generate-unit-draft.js", () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "gen-draft-"));
    // Initialize the content system to get templates
    execSync(`node "${initScript}" "${tmpDir}"`, { encoding: "utf8" });
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test("exits with error when missing arguments", () => {
    expect(() => {
      execSync(`node "${scriptPath}"`, {
        encoding: "utf8",
        cwd: tmpDir,
        stdio: "pipe",
      });
    }).toThrow();
  });

  test("exits with error for invalid type prefix", () => {
    expect(() => {
      execSync(`node "${scriptPath}" INVALID 20240101 001 "测试"`, {
        encoding: "utf8",
        cwd: tmpDir,
        stdio: "pipe",
      });
    }).toThrow();
  });

  test("exits with error for invalid date format", () => {
    expect(() => {
      execSync(`node "${scriptPath}" QST 2024-01-01 001 "测试"`, {
        encoding: "utf8",
        cwd: tmpDir,
        stdio: "pipe",
      });
    }).toThrow();
  });

  test("exits with error for invalid sequence number", () => {
    expect(() => {
      execSync(`node "${scriptPath}" QST 20240101 01 "测试"`, {
        encoding: "utf8",
        cwd: tmpDir,
        stdio: "pipe",
      });
    }).toThrow();
  });

  test("generates QST draft with correct ID and filename", () => {
    const output = execSync(
      `node "${scriptPath}" QST 20240101 001 "测试问题"`,
      { encoding: "utf8", cwd: tmpDir }
    );
    const targetPath = output.trim();
    expect(fs.existsSync(targetPath)).toBe(true);
    expect(path.basename(targetPath)).toBe("QST-20240101-001_测试问题.md");

    const content = fs.readFileSync(targetPath, "utf8");
    expect(content).toContain("id: QST-20240101-001");
    expect(content).toContain("title: 测试问题");
    expect(content).toContain("created_at: 2024-01-01");
    expect(content).toContain("updated_at: 2024-01-01");
  });

  test("generates CON draft in the correct directory", () => {
    const output = execSync(
      `node "${scriptPath}" CON 20240201 002 "概念测试"`,
      { encoding: "utf8", cwd: tmpDir }
    );
    const targetPath = output.trim();
    expect(targetPath).toContain("概念单元");
    expect(path.basename(targetPath)).toBe("CON-20240201-002_概念测试.md");
  });

  test("generates OPI draft", () => {
    const output = execSync(
      `node "${scriptPath}" OPI 20240301 003 "观点测试"`,
      { encoding: "utf8", cwd: tmpDir }
    );
    const targetPath = output.trim();
    expect(targetPath).toContain("观点单元");
  });

  test("generates CAS draft", () => {
    const output = execSync(
      `node "${scriptPath}" CAS 20240401 004 "案例测试"`,
      { encoding: "utf8", cwd: tmpDir }
    );
    const targetPath = output.trim();
    expect(targetPath).toContain("案例单元");
  });

  test("generates SOL draft", () => {
    const output = execSync(
      `node "${scriptPath}" SOL 20240501 005 "方案测试"`,
      { encoding: "utf8", cwd: tmpDir }
    );
    const targetPath = output.trim();
    expect(targetPath).toContain("方案单元");
  });

  test("fails when file already exists", () => {
    execSync(
      `node "${scriptPath}" QST 20240101 001 "重复"`,
      { encoding: "utf8", cwd: tmpDir }
    );

    expect(() => {
      execSync(
        `node "${scriptPath}" QST 20240101 001 "重复"`,
        { encoding: "utf8", cwd: tmpDir, stdio: "pipe" }
      );
    }).toThrow();
  });

  test("substitutes optional parameters", () => {
    const output = execSync(
      `node "${scriptPath}" QST 20240101 001 "测试" SRC-VIDEO-001 商业 创业 作者A`,
      { encoding: "utf8", cwd: tmpDir }
    );
    const targetPath = output.trim();
    const content = fs.readFileSync(targetPath, "utf8");
    expect(content).toContain("SRC-VIDEO-001");
    expect(content).toContain("商业");
    expect(content).toContain("创业");
    expect(content).toContain("作者A");
  });
});
