export type StatusFilter =
  | "ALL"
  | "DRAFT"
  | "PUBLISHED"
  | "MATCHED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export type SortKey = "id" | "price" | "created_at" | "status";

export type SortDir = "asc" | "desc";
