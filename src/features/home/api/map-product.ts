import { compareDecimalStrings } from '@/lib/format/decimal';
import {
  mapApiProductToCard,
  mapSectionProductToCard,
} from '@/lib/mappers/product-card-mapper';
import type { HomeSectionNode } from '../types/home.types';

export { compareDecimalStrings, mapSectionProductToCard };
export { mapApiProductToCard as mapFeaturedProductToCard };

/**
 * Recursively sorts merchandising sections by `displayOrder` ASC (Order 1 first),
 * breaking ties by `name` ASC. Returns a new sorted tree without mutating input.
 */
export function sortSectionsByDisplayOrder(sections: HomeSectionNode[]): HomeSectionNode[] {
  return [...sections]
    .sort((a, b) => {
      if (a.displayOrder !== b.displayOrder) {
        return a.displayOrder - b.displayOrder;
      }
      return a.name.localeCompare(b.name);
    })
    .map((section) => ({
      ...section,
      children: section.children ? sortSectionsByDisplayOrder(section.children) : [],
    }));
}

/**
 * Flattens a sorted section tree in pre-order (parent followed by its ordered children)
 * so nested subsections render cleanly in order on the Home page.
 */
export function flattenOrderedSections(sections: HomeSectionNode[]): HomeSectionNode[] {
  const ordered = sortSectionsByDisplayOrder(sections);
  const result: HomeSectionNode[] = [];

  function visit(nodes: HomeSectionNode[]) {
    for (const node of nodes) {
      result.push(node);
      if (node.children && node.children.length > 0) {
        visit(node.children);
      }
    }
  }

  visit(ordered);
  return result;
}
