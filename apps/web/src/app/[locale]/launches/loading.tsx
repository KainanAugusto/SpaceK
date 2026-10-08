import { Skeleton } from "@/components/ui/skeleton";

/**
 * Skeleton com a altura final aproximada (docs/06-frontend.md) — sem isto o
 * layout salta quando `/launches` termina de buscar.
 */
export default function LaunchesLoading() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-8 w-40" />

      <div className="flex flex-wrap gap-3">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton className="h-9 w-32" key={index} />
        ))}
      </div>

      <div className="flex flex-col gap-2">
        {Array.from({ length: 10 }).map((_, index) => (
          <Skeleton className="h-10 w-full" key={index} />
        ))}
      </div>
    </div>
  );
}
