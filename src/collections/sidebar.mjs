/** Shared marker configuration and public navigation metadata for every collection. */
import { z } from "zod";
import { collectionSlugPattern } from "./slug.mjs";

const slug = z.string().regex(collectionSlugPattern, "must use lowercase letters, digits, and single hyphens in slash-separated segments");
const label = z.string().refine((value) => Boolean(value.trim()), "must be nonempty");
const tagsSchema = z.array(z.string({ error: "must be a string" }), {
  error: "must be a list of strings",
});
const sortBySchema = z.enum(["title", "-title", "publishDate", "-publishDate"], {
  error: "must be title, -title, publishDate, or -publishDate",
});

export const sidebarSchema = z.strictObject({ title: label, slug });

/** Directory markers own card Markdown and establish a sidebar root. */
export function withDirectoryProperties(schema) {
  const supportsTagDefaults = Object.hasOwn(schema.shape, "tags");
  return schema.extend({
    directory: z.boolean().optional(),
    flatten: z.boolean().optional(),
    title: label.optional(),
    slug: slug.optional(),
    parent: slug.optional(),
    tags: tagsSchema.optional(),
    sortBy: sortBySchema.optional(),
  }).superRefine((data, context) => {
    if (data.directory === true) {
      for (const property of ["title", "slug"]) {
        if (data[property] === undefined) {
          context.addIssue({ code: "custom", path: [property], message: "is required when directory is true" });
        }
      }
      if (data.metaDescription !== undefined) {
        context.addIssue({ code: "custom", path: ["metaDescription"], message: "belongs to a collection index, not a directory marker" });
      }
    } else {
      for (const property of ["slug", "parent"]) {
        if (data[property] !== undefined) {
          context.addIssue({ code: "custom", path: [property], message: "is only allowed when directory is true" });
        }
      }
      if (!supportsTagDefaults && data.tags !== undefined) {
        context.addIssue({ code: "custom", path: ["tags"], message: "is only allowed when directory is true for this collection" });
      }
    }
  });
}

export const directoryCardSchema = sidebarSchema.extend({
  collection: label,
  tags: tagsSchema.default([]),
});

const locationSchema = z.strictObject({
  root: sidebarSchema,
  // Explicit website parents, from the shared explorer root to the direct parent.
  ancestors: z.array(sidebarSchema).default([]),
  folders: z.array(label),
  // Titles follow the folder path by index. Null uses the physical folder name.
  folderTitles: z.array(label.nullable()).optional(),
  // Ancestor rules travel with descendants even when the ancestor has no public notes.
  sortRules: z.array(z.strictObject({
    folders: z.array(label),
    sortBy: sortBySchema,
  })).default([]),
});

export const navigationSchema = locationSchema.extend({
  overview: z.boolean(),
  // A physically nested root's overview is also a link in its parent explorer.
  parent: locationSchema.optional(),
});
