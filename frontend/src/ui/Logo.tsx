import { cn } from "./cn";

export function LogoMark({ className }: { className?: string }) {
  return (
    <img
      src="/caretlab-logo-mark.svg"
      alt="CaretLab logo"
      className={cn("size-7 shrink-0 rounded-lg object-contain", className)}
    />
  );
}

export function Logo({ className, subtitle }: { className?: string; subtitle?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="grid leading-tight">
        <span className="text-[17px] font-bold tracking-[-0.03em] text-text">
          CaretLab<span className="ml-0.5 text-danger">^</span>
        </span>
        {subtitle && <span className="text-[11px] text-muted">{subtitle}</span>}
      </span>
    </span>
  );
}
