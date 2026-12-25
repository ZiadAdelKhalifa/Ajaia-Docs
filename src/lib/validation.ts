import { z } from "zod";
import { MAX_CONTENT_HTML_LENGTH, MAX_TITLE_LENGTH } from "./types";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name must be 80 characters or fewer."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters.")
    .max(128, "Password must be 128 characters or fewer."),
});

export const createDocumentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title cannot be empty.")
    .max(MAX_TITLE_LENGTH, `Title must be ${MAX_TITLE_LENGTH} characters or fewer.`)
    .optional(),
  contentHtml: z
    .string()
    .max(MAX_CONTENT_HTML_LENGTH, "Document content exceeds size limit.")
    .optional(),
});

export const updateDocumentSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Title cannot be empty.")
      .max(MAX_TITLE_LENGTH, `Title must be ${MAX_TITLE_LENGTH} characters or fewer.`)
      .optional(),
    contentHtml: z
      .string()
      .max(MAX_CONTENT_HTML_LENGTH, "Document content exceeds size limit.")
      .optional(),
  })
  .refine((data) => data.title !== undefined || data.contentHtml !== undefined, {
    message: "Provide a title or content update.",
  });

export const shareDocumentSchema = z.object({
  email: z.string().trim().email("Enter a valid teammate email address."),
  permission: z.enum(["viewer", "editor"]),
});
