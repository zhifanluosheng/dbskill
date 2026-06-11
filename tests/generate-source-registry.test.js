const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

const toolsDir = path.resolve(__dirname, "../skills/dbs-content-system/tools");
const scriptPath = path.join(toolsDir, "generate-source-registry.js");
const { parseCsvLine } = require("../skills/dbs-content-system/tools/lib");

describe("generate-source-registry.js", () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "gen-registry-"));
    fs.mkdirSync(path.join(tmpDir, "01-原始素材区"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "03-处理状态"), { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test("generates empty candidate CSV when no source files exist", () => {
    const output = execSync(`node "${scriptPath}"`, {
      encoding: "utf8",
      cwd: tmpDir,
    });
    const result = JSON.parse(output);
    expect(result.count).toBe(0);

    const csv = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/来源注册表_批量生成候选.csv"),
      "utf8"
    );
    const lines = csv.trim().split("\n");
    expect(lines.length).toBe(1); // header only
  });

  test("assigns VIDEO type for 短视频/文稿 path", () => {
    fs.mkdirSync(path.join(tmpDir, "01-原始素材区/短视频/文稿"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, "01-原始素材区/短视频/文稿/001.md"), "content");

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.count).toBe(1);

    const csv = fs.readFileSync(result.output, "utf8");
    const dataLine = csv.trim().split("\n")[1];
    const cells = parseCsvLine(dataLine);
    expect(cells[0]).toBe("SRC-VIDEO-001");
    expect(cells[2]).toBe("短视频");
  });

  test("assigns WX type for 公众号 path", () => {
    fs.mkdirSync(path.join(tmpDir, "01-原始素材区/公众号"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, "01-原始素材区/公众号/article.md"), "content");

    execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });

    const csv = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/来源注册表_批量生成候选.csv"),
      "utf8"
    );
    const dataLine = csv.trim().split("\n")[1];
    const cells = parseCsvLine(dataLine);
    expect(cells[0]).toMatch(/^SRC-WX-\d{3}$/);
    expect(cells[2]).toBe("公众号文章");
  });

  test("assigns MISC type for unrecognized paths", () => {
    fs.mkdirSync(path.join(tmpDir, "01-原始素材区/unknown"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, "01-原始素材区/unknown/doc.md"), "content");

    execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });

    const csv = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/来源注册表_批量生成候选.csv"),
      "utf8"
    );
    const dataLine = csv.trim().split("\n")[1];
    const cells = parseCsvLine(dataLine);
    expect(cells[0]).toMatch(/^SRC-MISC-\d{3}$/);
    expect(cells[2]).toBe("未分类素材");
  });

  test("respects existing registry and reuses IDs", () => {
    fs.mkdirSync(path.join(tmpDir, "01-原始素材区/公众号"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, "01-原始素材区/公众号/a.md"), "content");
    fs.writeFileSync(path.join(tmpDir, "01-原始素材区/公众号/b.md"), "content");

    // Create existing registry with correct relative path (relative to sourceRoot)
    fs.writeFileSync(
      path.join(tmpDir, "03-处理状态/来源注册表.csv"),
      '"source_id","path","source_type","author","status","notes"\n"SRC-WX-001","公众号/a.md","公众号文章","","",""\n'
    );

    execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });

    const csv = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/来源注册表_批量生成候选.csv"),
      "utf8"
    );
    const lines = csv.trim().split("\n").slice(1);
    const ids = lines.map((line) => parseCsvLine(line)[0]);

    // a.md should reuse existing ID, b.md gets SRC-WX-002
    expect(ids).toContain("SRC-WX-001");
    expect(ids).toContain("SRC-WX-002");
  });

  test("handles multiple file types and counts them", () => {
    fs.mkdirSync(path.join(tmpDir, "01-原始素材区/短视频/文稿"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "01-原始素材区/推文"), { recursive: true });

    fs.writeFileSync(path.join(tmpDir, "01-原始素材区/短视频/文稿/001.md"), "");
    fs.writeFileSync(path.join(tmpDir, "01-原始素材区/短视频/文稿/002.md"), "");
    fs.writeFileSync(path.join(tmpDir, "01-原始素材区/推文/tweet.txt"), "");

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.count).toBe(3);
  });

  test("skips non-supported file extensions", () => {
    fs.mkdirSync(path.join(tmpDir, "01-原始素材区/公众号"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, "01-原始素材区/公众号/image.png"), "");
    fs.writeFileSync(path.join(tmpDir, "01-原始素材区/公众号/article.md"), "");

    const output = execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });
    const result = JSON.parse(output);
    expect(result.count).toBe(1);
  });

  test("assigns BK type for 爆款文稿 path with sequence prefix", () => {
    fs.mkdirSync(path.join(tmpDir, "01-原始素材区/爆款文稿"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, "01-原始素材区/爆款文稿/03-标题.md"), "");

    execSync(`node "${scriptPath}"`, { encoding: "utf8", cwd: tmpDir });

    const csv = fs.readFileSync(
      path.join(tmpDir, "03-处理状态/来源注册表_批量生成候选.csv"),
      "utf8"
    );
    const dataLine = csv.trim().split("\n")[1];
    const cells = parseCsvLine(dataLine);
    expect(cells[0]).toBe("SRC-BK-003");
    expect(cells[2]).toBe("爆款文稿");
  });
});
