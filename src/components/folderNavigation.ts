/** Compose published entries into a folder tree without relying on their URL hierarchy. */
import type { z } from "zod";
import type { navigationSchema } from "../collections/sidebar.mjs";
import { collectionEntryUrl } from "../collections/definition.mjs";

export type Navigation = z.infer<typeof navigationSchema>;
type SortBy = Navigation["sortRules"][number]["sortBy"];

export type NavigationEntry = {
  id: string;
  data: { title: string; publishDate?: Date; navigation?: Navigation };
};

export type NavigationNode = {
  label: string;
  folderName?: string;
  directorySlug?: string;
  href?: string;
  folder: boolean;
  sortBy?: SortBy;
  publishDate?: Date;
  latestNoteDate?: Date;
  children: NavigationNode[];
};

function comparePublishDates(left: Date | undefined, right: Date | undefined, direction: number): number {
  // Undated notes remain last in either direction.
  if (left === undefined && right !== undefined) return 1;
  if (left !== undefined && right === undefined) return -1;
  if (left === undefined || right === undefined) return 0;
  return direction * (left.getTime() - right.getTime());
}

export function buildFolderNavigation(
  entries: NavigationEntry[],
  navigation: Navigation,
  route: string,
): NavigationNode {
  const explorerRoot = navigation.ancestors?.[0] ?? navigation.root;
  const root: NavigationNode = {
    label: explorerRoot.title,
    directorySlug: explorerRoot.slug,
    folder: true,
    children: [],
  };
  const directories = new Map([[explorerRoot.slug, root]]);
  const sortRules = new Map<string, Map<string, SortBy>>();
  const noteEntries = new Map<NavigationNode, NavigationEntry>();

  for (const entry of entries) {
    const descriptor = entry.data.navigation;
    if (!descriptor) continue;
    const ownRoot = descriptor.ancestors?.[0] ?? descriptor.root;
    const location = ownRoot.slug === explorerRoot.slug ? descriptor : descriptor.parent;
    if (!location) continue;
    const ancestors = location.ancestors ?? [];
    if ((ancestors[0] ?? location.root).slug !== explorerRoot.slug) continue;
    // The first parent format used an empty path for an overview link.
    if (location !== descriptor && location.folders.length === 0) {
      root.children.push({
        label: entry.data.title,
        href: collectionEntryUrl(route, entry.id),
        folder: true,
        publishDate: entry.data.publishDate,
        children: [],
      });
      continue;
    }

    let folder = root;
    for (const { slug, title } of [...ancestors, location.root].slice(1)) {
      let directory = directories.get(slug);
      if (!directory) {
        directory = { label: title, directorySlug: slug, folder: true, children: [] };
        directories.set(slug, directory);
        folder.children.push(directory);
      }
      folder = directory;
    }
    const rules = sortRules.get(location.root.slug) ?? new Map<string, SortBy>();
    for (const rule of location.sortRules) {
      rules.set(rule.folders.join("/"), rule.sortBy);
    }
    sortRules.set(location.root.slug, rules);

    for (const [index, folderName] of location.folders.entries()) {
      let child = folder.children.find((node) => node.folder && node.folderName === folderName);
      if (!child) {
        const label = location.folderTitles?.[index] ?? folderName;
        child = { label, folderName, folder: true, children: [] };
        folder.children.push(child);
      }
      folder = child;
    }

    const href = collectionEntryUrl(route, entry.id);
    if (descriptor.overview) {
      folder.href = href;
      folder.label = location.folderTitles?.at(-1) ?? entry.data.title;
      folder.publishDate = entry.data.publishDate;
    } else {
      const note = {
        label: entry.data.title,
        href,
        folder: false,
        publishDate: entry.data.publishDate,
        children: [],
      };
      folder.children.push(note);
      noteEntries.set(note, entry);
    }
  }

  const prepareFolder = (node: NavigationNode, directorySlug: string, folders: string[], inheritedSortBy: SortBy) => {
    const sortBy = sortRules.get(directorySlug)?.get(folders.join("/")) ?? inheritedSortBy;
    node.sortBy = sortBy;
    const direction = sortBy.startsWith("-") ? -1 : 1;
    node.children.sort((left, right) => {
      if (left.folder !== right.folder) return Number(right.folder) - Number(left.folder);

      const titleOrder = left.label.localeCompare(right.label, "en", { numeric: true });
      if (left.folder) {
        const leftKey = left.folderName ?? left.directorySlug ?? left.href ?? "";
        const rightKey = right.folderName ?? right.directorySlug ?? right.href ?? "";
        return titleOrder || leftKey.localeCompare(rightKey, "en");
      }

      const leftEntry = noteEntries.get(left)!;
      const rightEntry = noteEntries.get(right)!;
      const idOrder = leftEntry.id.localeCompare(rightEntry.id, "en");
      if (sortBy === "title" || sortBy === "-title") {
        return direction * titleOrder || idOrder;
      }

      return comparePublishDates(left.publishDate, right.publishDate, direction) || titleOrder || idOrder;
    });
    for (const child of node.children) {
      if (child.directorySlug !== undefined) {
        prepareFolder(child, child.directorySlug, [], "title");
      } else if (child.folderName !== undefined) {
        prepareFolder(child, directorySlug, [...folders, child.folderName], sortBy);
      }

      const date = child.folder ? child.latestNoteDate : child.publishDate;
      if (date && (!node.latestNoteDate || date > node.latestNoteDate)) {
        node.latestNoteDate = date;
      }
    }
  };
  prepareFolder(root, explorerRoot.slug, [], "title");
  return root;
}

export function containsCurrentPage(node: NavigationNode, currentUrl: string): boolean {
  return node.href === currentUrl || node.children.some((child) => containsCurrentPage(child, currentUrl));
}

type FolderPageLink = {
  href: string;
  label: string;
  direction: "Previous" | "Next" | "Older" | "Newer";
};

export type PageLinks = { previous?: FolderPageLink; next?: FolderPageLink };

function pageLink(
  target: NavigationNode | undefined,
  direction: "Previous" | "Next",
  currentDate?: Date,
): FolderPageLink | undefined {
  if (!target?.href) return undefined;

  let linkDirection: FolderPageLink["direction"] = direction;
  if (currentDate && target.publishDate) {
    const dateDifference = target.publishDate.getTime() - currentDate.getTime();
    if (dateDifference < 0) linkDirection = "Older";
    if (dateDifference > 0) linkDirection = "Newer";
  }
  return { href: target.href, label: target.label, direction: linkDirection };
}

/** Link to adjacent sidebar notes, placing older notes first in date-sorted folders. */
export function getFolderPageLinks(
  tree: NavigationNode,
  currentUrl: string,
): PageLinks {
  const notes = tree.children.filter((child) => !child.folder);
  if (tree.href === currentUrl) {
    return { next: pageLink(notes[0], "Next") };
  }

  const index = notes.findIndex((note) => note.href === currentUrl);
  if (index !== -1) {
    const newestFirst = tree.sortBy === "-publishDate";
    const dateSorted = tree.sortBy === "publishDate" || newestFirst;
    const currentDate = dateSorted ? notes[index].publishDate : undefined;
    const sidebarStep = newestFirst ? -1 : 1;
    let previous = notes[index - sidebarStep];
    if (index === 0 && tree.href && !dateSorted) {
      previous = tree;
    }
    return {
      previous: pageLink(previous, "Previous", currentDate),
      next: pageLink(notes[index + sidebarStep], "Next", currentDate),
    };
  }

  for (const child of tree.children) {
    if (child.folder && containsCurrentPage(child, currentUrl)) {
      return getFolderPageLinks(child, currentUrl);
    }
  }
  return {};
}
