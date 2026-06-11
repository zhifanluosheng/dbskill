/**
 * Shared date formatting (Shanghai timezone, en-CA locale → YYYY-MM-DD).
 */

function todayString() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

module.exports = { todayString };
