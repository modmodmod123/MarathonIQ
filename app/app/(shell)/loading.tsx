import { Skeleton } from "@/components/ui/surface";
export default function Loading() {
  return <div role="status"><span className="sr-only">Loading</span><Skeleton className="mb-8 h-10 w-64" /><div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-64 lg:col-span-2" /><Skeleton className="h-64" /><Skeleton className="h-48 lg:col-span-3" /></div></div>;
}
