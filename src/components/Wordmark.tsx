/** One of these letters is lying. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`font-display wordmark font-medium ${className}`}
      role="img"
      aria-label="Bluff"
    >
      <span aria-hidden="true">
        Bluf<em className="ml-[-.02em] text-ember">f</em>
      </span>
    </span>
  );
}
