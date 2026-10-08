import { Skeleton } from "@/components/ui/skeleton";

/** Skeleton com a altura final aproximada (docs/06-frontend.md) — sem salto quando `/map` termina de buscar. */
export default function MapLoading() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-4 w-64" />

      <div className="flex flex-wrap gap-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton className="h-9 w-32" key={index} />
        ))}
      </div>

      <Skeleton className="h-[500px] w-full" />
    </div>
  );
}
