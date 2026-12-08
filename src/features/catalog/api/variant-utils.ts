import { compareDecimal, maxDecimal, minDecimal } from '@/lib/format/decimal';
import type { CatalogVariant } from '../types/catalog.types';

export interface AttributeOptionGroup {
  name: string;
  values: string[];
}

export interface VariantPriceRange {
  min: string;
  max: string;
  hasRange: boolean;
}

export function isVariantAvailable(variant: CatalogVariant): boolean {
  if (!variant.isActive) return false;
  if (variant.stock !== undefined && variant.stock <= 0) return false;
  return true;
}

export function getVariantPriceRange(variants: CatalogVariant[]): VariantPriceRange | null {
  if (variants.length === 0) return null;
  const active = variants.filter(isVariantAvailable);
  const pool = active.length > 0 ? active : variants;
  const prices = pool.map((v) => v.price);
  const min = minDecimal(prices);
  const max = maxDecimal(prices);
  if (!min || !max) return null;
  return {
    min,
    max,
    hasRange: compareDecimal(min, max) !== 0,
  };
}

export function extractAttributeGroups(variants: CatalogVariant[]): AttributeOptionGroup[] {
  const map = new Map<string, Set<string>>();

  for (const variant of variants) {
    const attrs = variant.attributes ?? {};
    for (const [key, rawVal] of Object.entries(attrs)) {
      if (rawVal === null || rawVal === undefined) continue;
      const val = String(rawVal).trim();
      if (!val) continue;
      if (!map.has(key)) {
        map.set(key, new Set());
      }
      map.get(key)!.add(val);
    }
  }

  return Array.from(map.entries()).map(([name, valueSet]) => ({
    name,
    values: Array.from(valueSet),
  }));
}

export function getVariantAttributesRecord(variant: CatalogVariant): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(variant.attributes ?? {})) {
    if (v !== null && v !== undefined && String(v).trim()) {
      out[k] = String(v).trim();
    }
  }
  return out;
}

export function findMatchingVariant(
  variants: CatalogVariant[],
  selected: Record<string, string>
): CatalogVariant | null {
  const keys = Object.keys(selected);
  if (keys.length === 0) return variants[0] ?? null;

  return (
    variants.find((variant) => {
      const attrs = getVariantAttributesRecord(variant);
      return keys.every((k) => attrs[k] === selected[k]);
    }) ?? null
  );
}

export function isAttributeOptionAvailable(
  variants: CatalogVariant[],
  selected: Record<string, string>,
  attrName: string,
  attrValue: string
): boolean {
  const candidate = { ...selected, [attrName]: attrValue };
  return variants.some((variant) => {
    if (!isVariantAvailable(variant)) return false;
    const attrs = getVariantAttributesRecord(variant);
    return Object.entries(candidate).every(([k, v]) => attrs[k] === v);
  });
}
