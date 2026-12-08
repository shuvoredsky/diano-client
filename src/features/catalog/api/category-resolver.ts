import type { CategoryNode } from '@/lib/api/shell-data';
import type { ResolvedCategoryPath } from '../types/catalog.types';

/**
 * Walks the cached category tree segment-by-segment for `/categories/[...slug]` at any depth.
 * Returns `null` if any segment does not match an active child along the path.
 */
export function resolveCategoryPath(
  tree: CategoryNode[],
  slugSegments: string[]
): ResolvedCategoryPath | null {
  if (!Array.isArray(slugSegments) || slugSegments.length === 0) {
    return null;
  }

  const trail: ResolvedCategoryPath['trail'] = [];
  let currentLevel: CategoryNode[] = tree;
  let currentNode: CategoryNode | null = null;
  const matchedSlugs: string[] = [];

  for (const rawSeg of slugSegments) {
    const seg = decodeURIComponent(rawSeg).trim().toLowerCase();
    if (!seg) return null;

    const found = currentLevel.find((node) => node.slug.toLowerCase() === seg);
    if (!found) return null;

    matchedSlugs.push(found.slug);
    trail.push({
      id: found.id,
      name: found.name,
      slug: found.slug,
      href: `/categories/${matchedSlugs.map(encodeURIComponent).join('/')}`,
    });

    currentNode = found;
    currentLevel = found.children ?? [];
  }

  if (!currentNode) return null;

  return {
    node: currentNode,
    trail,
    children: currentNode.children ?? [],
    canonicalPath: `/categories/${matchedSlugs.map(encodeURIComponent).join('/')}`,
  };
}

/**
 * Finds the full ancestor breadcrumb trail for a category ID anywhere in the cached tree.
 * Used on product detail pages to link back to the full nested category path.
 */
export function findCategoryTrailById(
  tree: CategoryNode[],
  targetCategoryId: string
): Array<{ id: string; name: string; slug: string; href: string }> {
  const pathNodes: CategoryNode[] = [];

  function dfs(nodes: CategoryNode[]): boolean {
    for (const node of nodes) {
      pathNodes.push(node);
      if (node.id === targetCategoryId) {
        return true;
      }
      if (node.children && node.children.length > 0 && dfs(node.children)) {
        return true;
      }
      pathNodes.pop();
    }
    return false;
  }

  if (!dfs(tree)) return [];

  const slugs: string[] = [];
  return pathNodes.map((node) => {
    slugs.push(node.slug);
    return {
      id: node.id,
      name: node.name,
      slug: node.slug,
      href: `/categories/${slugs.map(encodeURIComponent).join('/')}`,
    };
  });
}
