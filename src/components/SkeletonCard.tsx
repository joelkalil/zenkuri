interface SkeletonCardProps {
  portrait?: boolean;
}

export function SkeletonCard({ portrait = false }: SkeletonCardProps) {
  return (
    <div aria-hidden="true" className="motion-safe:animate-pulse">
      <div className={portrait ? 'aspect-[2/3] rounded-sm bg-glass-fill' : 'h-28 rounded-sm bg-glass-fill'} />
      <div className="space-y-2 pt-3">
        <div className="h-3 w-3/4 bg-glass-fill" />
        <div className="h-2.5 w-1/2 bg-glass-fill" />
      </div>
    </div>
  );
}

export function SkeletonRow() {
  return (
    <div aria-hidden="true" className="flex items-center gap-4 border-b border-gray-800 py-3 motion-safe:animate-pulse">
      <div className="h-10 w-10 shrink-0 bg-glass-fill" />
      <div className="flex-1 space-y-2">
        <div className="h-3.5 w-1/2 bg-glass-fill" />
        <div className="h-2.5 w-1/3 bg-glass-fill" />
      </div>
    </div>
  );
}
