import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { useState, useCallback, useEffect } from "react";
import { type AdminJob } from "@/lib/services/types";
import { getAdminJobsPage } from "@/lib/services/admin";
import type { StatusFilter } from "./adminJobsTypes";

interface useAdminJobsListOptions {
  page: number;
  PAGE_SIZE: 25;
  filter: StatusFilter;
  searchQuery: string;
  setTotalPages: Dispatch<SetStateAction<number>>;
  setTotalCount: Dispatch<SetStateAction<number>>;
}

/** Liste paginée des transports, relue quand le filtre ou la page changent. */
export function useAdminJobsList({
  page,
  PAGE_SIZE,
  filter,
  searchQuery,
  setTotalPages,
  setTotalCount,
}: useAdminJobsListOptions) {
  // Server-side paginated fetch
  const [allJobs, setAllJobs] = useState<AdminJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page_ = await getAdminJobsPage<AdminJob>({
        page,
        pageSize: PAGE_SIZE,
        status: filter !== "ALL" ? filter : undefined,
        search: searchQuery.trim() || undefined,
      });
      setAllJobs(page_.items);
      setTotalPages(page_.totalPages);
      setTotalCount(page_.count);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Erreur de chargement"));
    } finally {
      setLoading(false);
    }
  }, [page, filter, searchQuery, PAGE_SIZE, setTotalCount, setTotalPages]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  return { fetchJobs, allJobs, loading, error };
}
