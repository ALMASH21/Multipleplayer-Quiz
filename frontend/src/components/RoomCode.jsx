import clsx from "clsx";
import { Check, Copy, Link2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
      return true;
    } catch {
      return false;
    }
  }
}
function RoomCode({
  code,
  size = "md",
  showShare = true
}) {
  const [copied, setCopied] = useState(null);
  const timerRef = useRef(null);
  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);
  async function handleCopy(kind) {
    if (!code) return;
    const value = kind === "code" ? code : `${window.location.origin}/play?code=${code}`;
    if (await copyText(value)) {
      setCopied(kind);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(null), 1800);
    }
  }
  const chars = (code ?? "------").padEnd(6, "-").slice(0, 6).split("");
  return <div>
      <div
    className={clsx("grid grid-cols-6 gap-1.5 sm:gap-2.5", size === "lg" && "gap-2 sm:gap-3")}
    aria-label={code ? `Room code ${code.split("").join(" ")}` : "Room code loading"}
  >
        {chars.map((char, index) => <span
    key={`${char}-${index}`}
    className={clsx(
      "grid place-items-center rounded-[12px] border-2 border-ink bg-surface font-display font-extrabold tabular-nums text-ink",
      size === "lg" ? "h-14 text-2xl sm:h-20 sm:rounded-[16px] sm:text-4xl" : "h-12 text-xl sm:h-16 sm:rounded-[14px] sm:text-3xl"
    )}
  >
            {char}
          </span>)}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
    type="button"
    onClick={() => void handleCopy("code")}
    disabled={!code}
    className="press inline-flex min-h-10 items-center gap-2 rounded-full border-2 border-ink bg-surface px-3.5 text-sm font-bold text-ink shadow-hard-sm disabled:opacity-50"
  >
          {copied === "code" ? <Check className="h-4 w-4 text-success" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {copied === "code" ? "Copied!" : "Copy code"}
        </button>

        {showShare && <button
    type="button"
    onClick={() => void handleCopy("link")}
    disabled={!code}
    className="press inline-flex min-h-10 items-center gap-2 rounded-full border-2 border-ink bg-paper px-3.5 text-sm font-bold text-ink shadow-hard-sm disabled:opacity-50"
  >
            {copied === "link" ? <Check className="h-4 w-4 text-success" aria-hidden="true" /> : <Link2 className="h-4 w-4" aria-hidden="true" />}
            {copied === "link" ? "Link copied!" : "Copy join link"}
          </button>}

        <span aria-live="polite" className="sr-only">
          {copied ? copied === "code" ? "Room code copied" : "Join link copied" : ""}
        </span>
      </div>
    </div>;
}
export {
  RoomCode
};
