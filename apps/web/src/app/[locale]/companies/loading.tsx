import { Skeleton } from "@/components/ui/skeleton";

export default function CompaniesLoading() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-4 w-64" />

      <div className="flex flex-wrap gap-3">
        {Array.from({ length: 2 }).map((_, index) => (
          <Skeleton className="h-9 w-40" key={index} />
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
