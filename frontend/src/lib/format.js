const scoreFormatter = new Intl.NumberFormat("en-US");
function formatScore(score) {
  return scoreFormatter.format(Math.max(0, Math.round(score)));
}
function initials(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = Array.from(parts[0])[0] ?? "?";
  const second = parts.length > 1 ? Array.from(parts[1])[0] ?? "" : "";
  return `${first}${second}`.toUpperCase();
}
function ordinal(value) {
  const mod100 = value % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${value}th`;
  switch (value % 10) {
    case 1:
      return `${value}st`;
    case 2:
      return `${value}nd`;
    case 3:
      return `${value}rd`;
    default:
      return `${value}th`;
  }
}
function reasonLabel(reason) {
  switch (reason) {
    case "completed":
      return "The quiz wrapped up.";
    case "host_disconnected":
      return "The host disconnected, so the game ended.";
    case "host_ended":
      return "The host ended the quiz early.";
    default:
      return "The game has ended.";
  }
}
function truncate(value, max = 32) {
  const chars = Array.from(value);
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}\u2026` : value;
}
function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}
export {
  formatScore,
  initials,
  ordinal,
  pluralize,
  reasonLabel,
  truncate
};
