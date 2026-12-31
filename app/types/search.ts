export type AdminSearchItemType =
  | "Page"
  | "Product"
  | "Project"
  | "Blog"
  | "News"
  | "Service";

export interface AdminSearchItem {
  title: string;
  description: string;
  type: AdminSearchItemType;
  href: string;
  keywords?: string;
  codes?: string[];
  image?: string;
  isHidden?: boolean;
}
