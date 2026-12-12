import { cn } from "@/lib/utils";

export function Logo({ className, showWord = true }: { className?: string; showWord?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg viewBox="0 0 32 32" className="size-4 shrink-0" aria-hidden>
        <rect
          width="32"
          height="32"
          rx="8"
          fill="#0a0a0a"
          stroke="rgba(255,255,255,0.09)"
        />
        <circle cx="9.5" cy="22.5" r="2.2" fill="#f2f2ef" />
        <path
          d="M11.7 20.3 20 12"
          stroke="#f2f2ef"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <rect x="18.5" y="8.5" width="6.5" height="6.5" rx="2" fill="#9a9a93" />
      </svg>
      {showWord && <span className="font-mono text-[13px] font-medium tracking-[-0.01em]">links</span>}
    </span>
  );
}
