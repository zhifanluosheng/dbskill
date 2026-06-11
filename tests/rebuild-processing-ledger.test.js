const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

const toolsDir = path.resolve(__dirname, "../skills/dbs-content-system/tools");
const scriptPath = path.join(toolsDir, "rebuild-processing-ledger.js");
const { parseCsvLine } = require("../skills/dbs-content-system/tools/lib");

describe("rebuild-processing-ledger.js", () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rebuild-ledger-"));
    fs.mkdirSync(path.join(tmpDir, "01-原始素材区"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "03-处理状态"), { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test("generates empty ledgers when no source files exist", () => {
    const output = execSync(`node "${scriptPath}"`, {
      encoding: "utf8",
      cwd: tmpDir,
    });
    const result = JSON.parse(output);
    expect(result.rawCount).toBe(0);
    expect(result.pendingCount).toBe(0);
  });

  test("catalogs files by category", () => {
    fs.mkdirSync(path.join(tmpDir, "01-原始素材区/短视频/文稿"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "01-原始素材区/公众号"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, "01-原始素材区/短视频/文稿/001.md"), "");
    fs.writeFileSync(path.join(tmpDir, "01-原始素材区/公众号/article.md"), "");

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.rawCount).toBe(2);
    expect(result.pendingCount).toBe(2);

    // Check raw index
    const rawCsv = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/原始素材索引.csv"),
      "utf8"
    );
    expect(rawCsv).toContain("短视频");
    expect(rawCsv).toContain("公众号");

    // Check pending list
    const pendingCsv = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/待处理清单.csv"),
      "utf8"
    );
    expect(pendingCsv).toContain("待处理");
  });

  test("excludes already-processed files from pending list", () => {
    fs.mkdirSync(path.join(tmpDir, "01-原始素材区/公众号"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, "01-原始素材区/公众号/a.md"), "");
    fs.writeFileSync(path.join(tmpDir, "01-原始素材区/公众号/b.md"), "");

    // Mark a.md as processed
    fs.writeFileSync(
      path.join(tmpDir, "03-处理状态/已处理清单.csv"),
      '"path","status","source_type","notes"\n"公众号/a.md","已处理","公众号文章",""\n'
    );

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.rawCount).toBe(2);
    expect(result.pendingCount).toBe(1); // only b.md is pending
  });

  test("writes proper CSV headers", () => {
    execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });

    const rawCsv = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/原始素材索引.csv"),
      "utf8"
    );
    const rawHeader = parseCsvLine(rawCsv.split("\n")[0]);
    expect(rawHeader).toEqual(["path", "category"]);

    const pendingCsv = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/待处理清单.csv"),
      "utf8"
    );
    const pendingHeader = parseCsvLine(pendingCsv.split("\n")[0]);
    expect(pendingHeader).toEqual(["path", "status", "source_type", "notes"]);
  });

  test("categorizes 爆款文稿 source type correctly", () => {
    fs.mkdirSync(path.join(tmpDir, "01-原始素材区/爆款文稿"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, "01-原始素材区/爆款文稿/01-title.md"), "");

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.rawCount).toBe(1);

    const pendingCsv = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/待处理清单.csv"),
      "utf8"
    );
    expect(pendingCsv).toContain("爆款文稿");
  });
});
