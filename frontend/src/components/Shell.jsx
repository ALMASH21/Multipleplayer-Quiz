import clsx from "clsx";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Logo } from "./Logo";
function Page({
  children,
  className
}) {
  return <div className={clsx("flex min-h-dvh flex-col", className)}>
      {children}
    </div>;
}
function Container({
  children,
  className,
  size = "default"
}) {
  const widths = {
    narrow: "max-w-2xl",
    default: "max-w-5xl",
    wide: "max-w-7xl"
  };
  return <div className={clsx("mx-auto w-full px-5 sm:px-8", widths[size], className)}>
      {children}
    </div>;
}
function Screen({
  children,
  className
}) {
  return <main className={clsx("animate-rise flex-1 py-6 sm:py-10", className)}>
      {children}
    </main>;
}
function TopBar({
  right,
  backTo,
  backLabel = "Back",
  roleLabel,
  sticky = false
}) {
  return <header
    className={clsx(
      "safe-top z-30 border-b-2 border-ink/10 bg-paper/95",
      sticky && "sticky top-0"
    )}
  >
      <Container className="flex min-h-16 items-center justify-between gap-4 py-3">
        <div className="flex min-w-0 items-center gap-4">
          <Link
    to="/"
    aria-label="Quizpop home"
    className="shrink-0 rounded-[12px] focus-visible:outline-3"
  >
            <Logo />
          </Link>
          {roleLabel && <span className="hidden rounded-full border-2 border-ink bg-surface px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-ink sm:inline-flex">
              {roleLabel}
            </span>}
          {backTo && <Link
    to={backTo}
    className="press inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 border-ink bg-surface px-3 text-sm font-bold text-ink shadow-hard-sm sm:hidden"
  >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {backLabel}
            </Link>}
        </div>
        <div className="flex shrink-0 items-center gap-2">{right}</div>
      </Container>
    </header>;
}
function FooterNote({ children }) {
  return <p className="safe-bottom px-5 py-6 text-center text-xs font-medium leading-relaxed text-muted">
      {children}
    </p>;
}
export {
  Container,
  FooterNote,
  Page,
  Screen,
  TopBar
};
