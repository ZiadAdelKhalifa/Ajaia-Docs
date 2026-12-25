export type SharePermission = "viewer" | "editor";
export type DocumentAccessRole = "owner" | SharePermission;

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  avatarColor: string;
  createdAt: string;
}

export interface StoredUser extends PublicUser {
  passwordHash: string;
}

export interface ShareRecord {
  id: string;
  documentId: string;
  userId: string;
  permission: SharePermission;
  createdAt: string;
}

export interface ShareDetail extends ShareRecord {
  user: PublicUser;
}

export interface DocumentSummary {
  id: string;
  title: string;
  snippet: string;
  ownerId: string;
  owner: PublicUser;
  accessRole: DocumentAccessRole;
  sourceFilename: string | null;
  shareCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentDetail extends DocumentSummary {
  contentHtml: string;
  shares: ShareDetail[];
}

export interface StoredDocument {
  id: string;
  ownerId: string;
  title: string;
  contentHtml: string;
  sourceFilename: string | null;
  createdAt: string;
  updatedAt: string;
}

export const SUPPORTED_IMPORT_EXTENSIONS = [".txt", ".md", ".docx"] as const;
export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_TITLE_LENGTH = 160;
export const MAX_CONTENT_HTML_LENGTH = 500_000; // ~500 KB HTML

export const DEMO_PASSWORD = "demo-password";

export const DEMO_ACCOUNTS = [
  {
    email: "maya@ajaia.demo",
    name: "Maya Lin",
    roleTitle: "Product Lead",
    avatarColor: "#2563EB",
  },
  {
    email: "omar@ajaia.demo",
    name: "Omar Hassan",
    roleTitle: "Software Engineer",
    avatarColor: "#0D9488",
  },
  {
    email: "sara@ajaia.demo",
    name: "Sara Khalil",
    roleTitle: "Product Designer",
    avatarColor: "#D97706",
  },
] as const;

export function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roleTitle: user.roleTitle,
    avatarColor: user.avatarColor,
    createdAt: user.createdAt,
  };
}
