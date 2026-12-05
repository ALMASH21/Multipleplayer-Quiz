import clsx from "clsx";
import { initials } from "../lib/format";
const COLORS = ["bg-lime", "bg-sky", "bg-violet", "bg-coral", "bg-amber"];
function colorFor(name) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)) % 997;
  return COLORS[hash % COLORS.length];
}
function Avatar({
  name,
  size = "md",
  className
}) {
  const sizes = {
    sm: "h-8 w-8 rounded-[9px] text-[11px]",
    md: "h-11 w-11 rounded-[12px] text-sm",
    lg: "h-16 w-16 rounded-[18px] text-xl"
  };
  return <span
    aria-hidden="true"
    className={clsx(
      "grid shrink-0 place-items-center border-2 border-ink font-display font-extrabold uppercase text-ink",
      colorFor(name),
      sizes[size],
      className
    )}
  >
      {initials(name)}
    </span>;
}
export {
  Avatar
};
