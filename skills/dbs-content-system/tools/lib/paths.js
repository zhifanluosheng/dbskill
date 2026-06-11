/**
 * Shared project path constants.
 */

const path = require("path");

function createPaths(cwd) {
  const root = path.resolve(cwd || process.cwd());
  return {
    root,
    sourceRoot: path.join(root, "01-原始素材区"),
    unitRoot: path.join(root, "02-内容单元库"),
    stateRoot: path.join(root, "03-处理状态"),
    templateRoot: path.join(root, "04-模板"),
    themeRoot: path.join(root, "05-主题地图"),
    assemblyRoot: path.join(root, "06-选题装配"),
  };
}

module.exports = { createPaths };
