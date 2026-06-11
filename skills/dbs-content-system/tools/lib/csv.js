/**
 * Shared CSV utilities: escaping and parsing.
 */

function escapeCsv(value) {
  return `"${String(value ?? "").replaceAll("\"", "\"\"")}"`;
}

function parseCsvLine(line) {
  const cells = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === "\"") {
      if (inQuotes && line[i + 1] === "\"") {
        current += "\"";
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells;
}

function writeCsvFile(fs, filePath, rows) {
  fs.writeFileSync(filePath, rows.map((row) => row.map(escapeCsv).join(",")).join("\n") + "\n");
}

module.exports = { escapeCsv, parseCsvLine, writeCsvFile };
