import Image from "next/image";
import Link from "next/link";
import { restaurant } from "@/lib/demo-data";
import { cn } from "@/lib/utils";

/** Circular coffee-cup + leaves mark — primary brand logo. */
export function BrandMark({
  size = 40,
  className,
  priority = false,
  decorative = true,
}: {
  size?: number;
  className?: string;
  priority?: boolean;
  /** When true (default), mark is decorative — nearby text names the brand. */
  decorative?: boolean;
}) {
  // Prefer sized assets so UI does not download the 512px master.
  const src =
    size <= 64
      ? "/brand/garden-mark-64.png"
      : size <= 160
        ? "/brand/garden-mark-128.png"
        : "/brand/garden-mark.png";

  return (
    <Image
      src={src}
      alt={decorative ? "" : restaurant.name}
      width={size}
      height={size}
      priority={priority}
      className={cn(
        "shrink-0 rounded-full bg-[#f7f4ef] object-cover ring-1 ring-[var(--garden-leaf)]/15",
        className,
      )}
    />
  );
}

/** Mark + “Garden Restaurant” wordmark for nav / headers. */
export function BrandLockup({
  href = "/",
  size = 36,
  className,
  nameClassName,
  showName = true,
}: {
  href?: string | null;
  size?: number;
  className?: string;
  nameClassName?: string;
  showName?: boolean;
}) {
  const inner = (
    <>
      <BrandMark size={size} />
      {showName ? (
        <span
          className={cn(
            "font-[family-name:var(--font-display)] text-xl leading-none tracking-tight text-[var(--garden-deep)]",
            nameClassName,
          )}
        >
          {restaurant.name}
        </span>
      ) : null}
    </>
  );

  if (href === null) {
    return (
      <div className={cn("flex items-center gap-2.5", className)}>{inner}</div>
    );
  }

  return (
    <Link
      href={href}
      className={cn("flex items-center gap-2.5", className)}
      aria-label={restaurant.name}
    >
      {inner}
    </Link>
  );
}
