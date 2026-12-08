export interface SpacerProps {
  size: "small" | "medium" | "large";
  divider: boolean;
}

const SIZES: Record<SpacerProps["size"], number> = { small: 24, medium: 48, large: 96 };

export function Spacer({ size, divider }: SpacerProps) {
  const height = SIZES[size] ?? SIZES.medium;
  return (
    <div aria-hidden className="flex items-center px-6" style={{ height }}>
      {divider ? <hr className="mx-auto w-full max-w-6xl border-t" style={{ borderColor: "var(--sf-border)" }} /> : null}
    </div>
  );
}
