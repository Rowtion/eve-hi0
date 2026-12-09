import { cn } from "@/lib/utils";

const HI0_H_PATH =
  "M 52 50 A 12 12 0 0 1 76 50 L 76 73 Q 76 82 85 82 L 111 82 Q 120 82 120 73 L 120 50 A 12 12 0 0 1 144 50 L 144 136 A 12 12 0 0 1 120 136 L 120 113 Q 120 104 111 104 L 85 104 Q 76 104 76 113 L 76 136 A 12 12 0 0 1 52 136 Z";

const HI0_ZERO_PATH =
  "M 200 71.8 A 36.2 36.2 0 0 1 236.2 35.6 L 238.8 35.6 A 36.2 36.2 0 0 1 275 71.8 L 275 114.2 A 36.2 36.2 0 0 1 238.8 150.4 L 236.2 150.4 A 36.2 36.2 0 0 1 200 114.2 Z M 223.2 73.1 A 14.3 14.3 0 0 1 251.8 73.1 L 251.8 112.9 A 14.3 14.3 0 0 1 223.2 112.9 Z";

export function EveMark({ className }: { readonly className?: string }) {
  return (
    <svg
      aria-label="eve"
      className={cn("h-3.5 w-auto", className)}
      fill="none"
      role="img"
      viewBox="0 34 102 34"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M49.28 66.94 75.03 34.96h-6.89L47.91 60.11l-5.49 6.83h6.86ZM0 34.96h42.4v5.11H0zm0 13.32h27.66v5.11H0zm0 13.54h27.66v5.11H0zm69.63-26.86H102v5.11H69.63zm4.71 13.32H102v5.11H74.34zm0 13.54H102v5.11H74.34z"
        fill="currentColor"
      />
    </svg>
  );
}

export function Hi0Mark({ className }: { readonly className?: string }) {
  return (
    <svg
      aria-label="Hi0"
      className={cn("h-4 w-auto", className)}
      fill="none"
      role="img"
      viewBox="44 26 239 134"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g fill="currentColor">
        <path d={HI0_H_PATH} />
        <rect height="76" rx="12" width="24" x="160" y="72" />
        <circle cx="172" cy="48.5" r="13.5" />
        <path d={HI0_ZERO_PATH} fillRule="evenodd" />
      </g>
    </svg>
  );
}

export function BrandLockup({
  size = "sm",
  className,
}: {
  readonly size?: "sm" | "md";
  readonly className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center select-none text-foreground",
        size === "md" ? "gap-2.5" : "gap-1.5",
        className,
      )}
    >
      <EveMark className={size === "md" ? "h-[16px]" : "h-[12.5px]"} />
      <span
        aria-hidden="true"
        className={cn(
          "font-normal leading-none text-muted-foreground/45",
          size === "md" ? "text-[0.875rem]" : "text-[0.6875rem]",
        )}
      >
        ×
      </span>
      <Hi0Mark className={size === "md" ? "h-[20px]" : "h-[15.5px]"} />
    </span>
  );
}
