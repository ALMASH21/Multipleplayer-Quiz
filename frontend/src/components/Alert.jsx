import clsx from "clsx";
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react";
const TONES = {
  error: {
    wrapper: "border-danger bg-coral/15 text-ink",
    icon: <AlertCircle className="h-5 w-5 text-danger" aria-hidden="true" />
  },
  warning: {
    wrapper: "border-ink bg-amber/40 text-ink",
    icon: <TriangleAlert className="h-5 w-5" aria-hidden="true" />
  },
  info: {
    wrapper: "border-ink bg-sky/25 text-ink",
    icon: <Info className="h-5 w-5" aria-hidden="true" />
  },
  success: {
    wrapper: "border-ink bg-lime/45 text-ink",
    icon: <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
  }
};
function Alert({
  tone = "error",
  title,
  children,
  action,
  className
}) {
  const config = TONES[tone];
  return <div
    role={tone === "error" ? "alert" : "status"}
    className={clsx(
      "flex items-start gap-3 rounded-[14px] border-2 px-4 py-3 text-sm",
      config.wrapper,
      className
    )}
  >
      <span className="mt-0.5 shrink-0">{config.icon}</span>
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold leading-snug">{title}</p>}
        <div className={clsx("leading-snug", title && "mt-0.5")}>{children}</div>
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>;
}
export {
  Alert
};
