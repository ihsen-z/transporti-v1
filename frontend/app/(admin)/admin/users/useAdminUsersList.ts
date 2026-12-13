import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { useState, useCallback, useEffect } from "react";
import { type AdminUser } from "@/lib/services/types";
import { getAdminUsersPage } from "@/lib/services/admin";
import type { RoleFilter } from "./adminUsersTypes";

interface useAdminUsersListOptions {
  page: number;
  PAGE_SIZE: 25;
  filter: RoleFilter;
  searchQuery: string;
  setTotalPages: Dispatch<SetStateAction<number>>;
  setTotalCount: Dispatch<SetStateAction<number>>;
}

/** Liste paginée des utilisateurs, relue quand le filtre, la recherche ou la page changent. */
export function useAdminUsersList({
  page,
  PAGE_SIZE,
  filter,
  searchQuery,
  setTotalPages,
  setTotalCount,
}: useAdminUsersListOptions) {
  // Server-side paginated fetch
  const [allUsers, setAllUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page_ = await getAdminUsersPage<AdminUser>({
        page,
        pageSize: PAGE_SIZE,
        role: filter !== "ALL" ? filter : undefined,
        search: searchQuery.trim() || undefined,
      });
      setAllUsers(page_.items);
      setTotalPages(page_.totalPages);
      setTotalCount(page_.count);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Erreur de chargement"));
    } finally {
      setLoading(false);
    }
  }, [page, filter, searchQuery, PAGE_SIZE, setTotalCount, setTotalPages]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  return { fetchUsers, allUsers, loading, error };
}
