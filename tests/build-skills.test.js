const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

const rootDir = path.resolve(__dirname, "..");
const buildScript = path.join(rootDir, "tools/build-skills.sh");

describe("build-skills.sh", () => {
  let outDir;

  beforeEach(() => {
    outDir = fs.mkdtempSync(path.join(os.tmpdir(), "build-skills-"));
  });

  afterEach(() => {
    fs.rmSync(outDir, { recursive: true, force: true });
  });

  test("builds distributable zip", () => {
    const output = execSync(`bash "${buildScript}" "${outDir}"`, {
      encoding: "utf8",
      cwd: rootDir,
    });

    expect(output).toContain("done:");

    // Should create a versioned zip
    const files = fs.readdirSync(outDir);
    const zips = files.filter((f) => f.endsWith(".zip"));
    expect(zips.length).toBe(1);
    expect(zips[0]).toMatch(/^dbskill-.*\.zip$/);
  });

  test("zip contains skill files", () => {
    execSync(`bash "${buildScript}" "${outDir}"`, {
      encoding: "utf8",
      cwd: rootDir,
    });

    const zipFile = fs.readdirSync(outDir).find((f) => f.endsWith(".zip"));
    const zipPath = path.join(outDir, zipFile);

    // Use python to list zip contents
    const listing = execSync(
      `python3 -c "import zipfile; z=zipfile.ZipFile('${zipPath}'); print('\\n'.join(z.namelist()))"`,
      { encoding: "utf8" }
    );

    expect(listing).toContain("README.md");
    expect(listing).toContain("dbs.zip");
    expect(listing).toContain("dbs-diagnosis.zip");
  });

  test("zip version matches VERSION file", () => {
    const version = fs.readFileSync(path.join(rootDir, "VERSION"), "utf8").trim();

    execSync(`bash "${buildScript}" "${outDir}"`, {
      encoding: "utf8",
      cwd: rootDir,
    });

    const zipFile = fs.readdirSync(outDir).find((f) => f.endsWith(".zip"));
    expect(zipFile).toBe(`dbskill-${version}.zip`);
  });

  test("builds individual skill zips for each skill", () => {
    const output = execSync(`bash "${buildScript}" "${outDir}"`, {
      encoding: "utf8",
      cwd: rootDir,
    });

    // Count "built" lines
    const builtLines = output.split("\n").filter((line) => line.startsWith("built "));
    const skillDirs = fs.readdirSync(path.join(rootDir, "skills")).filter(
      (d) => fs.existsSync(path.join(rootDir, "skills", d, "SKILL.md"))
    );

    expect(builtLines.length).toBe(skillDirs.length);
  });
});
