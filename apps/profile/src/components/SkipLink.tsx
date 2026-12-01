export function SkipLink({ to = "#content", label = "Skip to content" }: { to?: string; label?: string }) {
  return (
    <a className="skip" href={to}>
      {label}
    </a>
  );
}
