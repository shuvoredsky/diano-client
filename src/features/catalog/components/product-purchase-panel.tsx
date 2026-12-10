'use client';

import { useState } from 'react';
import { Check, CheckCircle2, Copy, ShoppingBag, Truck, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { PriceText } from '@/components/shared/price-text';
import { QuantityStepper } from '@/components/shared/quantity-stepper';
import { WishlistToggleButton } from '@/components/shared/wishlist-toggle-button';
import { cn } from '@/lib/utils';
import {
  extractAttributeGroups,
  findMatchingVariant,
  getVariantAttributesRecord,
  isAttributeOptionAvailable,
  isVariantAvailable,
} from '../api/variant-utils';
import type { CatalogProductDetail, CatalogVariant } from '../types/catalog.types';

export interface ProductPurchasePanelProps {
  product: CatalogProductDetail;
}

export function ProductPurchasePanel({ product }: ProductPurchasePanelProps) {
  const variants = product.variants ?? [];
  const defaultVariant =
    variants.find(isVariantAvailable) ?? variants[0] ?? null;
  const attributeGroups = extractAttributeGroups(variants);

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    defaultVariant?.id ?? null
  );
  const [selectedAttrs, setSelectedAttrs] = useState<Record<string, string>>(() =>
    defaultVariant ? getVariantAttributesRecord(defaultVariant) : {}
  );
  const [quantity, setQuantity] = useState(1);
  const [copiedSku, setCopiedSku] = useState(false);

  const activeVariant: CatalogVariant | null =
    attributeGroups.length > 0
      ? (findMatchingVariant(variants, selectedAttrs) ??
          variants.find((v) => v.id === selectedVariantId) ??
          defaultVariant)
      : (variants.find((v) => v.id === selectedVariantId) ?? defaultVariant);

  const inStock = activeVariant ? isVariantAvailable(activeVariant) : false;
  const displayPrice = activeVariant?.price ?? product.pricing?.sellingPrice ?? '0';
  const displayCompareAt = activeVariant?.compareAtPrice ?? product.pricing?.mrp ?? null;
  const maxQty = activeVariant?.stock && activeVariant.stock > 0 ? activeVariant.stock : 10;

  function handleCopySku() {
    if (!activeVariant?.sku) return;
    void navigator.clipboard?.writeText(activeVariant.sku).then(() => {
      setCopiedSku(true);
      setTimeout(() => setCopiedSku(false), 1800);
    });
  }

  function handleSelectAttribute(attrName: string, attrValue: string) {
    const nextAttrs = { ...selectedAttrs, [attrName]: attrValue };
    setSelectedAttrs(nextAttrs);
    const match = findMatchingVariant(variants, nextAttrs);
    if (match) {
      setSelectedVariantId(match.id);
      setQuantity(1);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        {product.category ? (
          <p className="text-xs font-semibold tracking-wider text-forest uppercase dark:text-primary">
            {product.category.name}
          </p>
        ) : null}

        <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          {product.name}
        </h1>

        {activeVariant?.sku ? (
          <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/60 px-2.5 py-1 text-xs text-muted-foreground">
            <span>
              Code:{' '}
              <span data-testid="pdp-sku" className="font-mono font-semibold text-foreground">
                {activeVariant.sku}
              </span>
            </span>
            <button
              type="button"
              onClick={handleCopySku}
              aria-label="Copy product code"
              className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-forest hover:bg-mint dark:text-primary"
            >
              {copiedSku ? (
                <Check className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Copy className="h-3 w-3" aria-hidden="true" />
              )}
              <span>{copiedSku ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        ) : null}
      </div>

      {/* Price Block (Decimal strings only) */}
      <div className="rounded-2xl border border-border bg-card p-4" data-testid="pdp-price-block">
        <PriceText
          price={displayPrice}
          compareAtPrice={displayCompareAt}
          size="lg"
          showDiscountBadge
        />
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          {inStock ? (
            <Badge className="bg-mint text-mint-foreground" data-testid="pdp-stock-status">
              <CheckCircle2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              {product.inventoryType === 'PRE_ORDER' ? 'Pre-order' : 'In Stock'}
            </Badge>
          ) : (
            <Badge variant="destructive" data-testid="pdp-stock-status">
              <XCircle className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              Out of Stock
            </Badge>
          )}
          {product.freeShipping ? (
            <Badge variant="secondary">
              <Truck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              Free Shipping
            </Badge>
          ) : null}
        </div>
      </div>

      {product.shortDescription ? (
        <p className="text-sm leading-relaxed text-muted-foreground">{product.shortDescription}</p>
      ) : null}

      {/* Variant Selector */}
      {attributeGroups.length > 0 ? (
        <div className="space-y-4">
          {attributeGroups.map((group) => (
            <div key={group.name} className="space-y-2">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                {group.name}:{' '}
                <span className="text-foreground">{selectedAttrs[group.name] ?? 'Select'}</span>
              </p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={group.name}>
                {group.values.map((val) => {
                  const isSelected = selectedAttrs[group.name] === val;
                  const available = isAttributeOptionAvailable(
                    variants,
                    selectedAttrs,
                    group.name,
                    val
                  );
                  return (
                    <button
                      key={val}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={!available}
                      onClick={() => handleSelectAttribute(group.name, val)}
                      data-testid={`variant-option-${group.name.toLowerCase()}-${val.toLowerCase()}`}
                      className={cn(
                        'inline-flex h-10 min-w-12 cursor-pointer items-center justify-center rounded-xl border px-3.5 text-sm font-semibold transition-colors',
                        isSelected
                          ? 'border-forest bg-forest text-white'
                          : 'border-border bg-card text-foreground hover:border-forest hover:bg-mint',
                        !available && 'cursor-not-allowed line-through opacity-40 hover:border-border hover:bg-card'
                      )}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : variants.length > 1 ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Option
          </p>
          <div className="flex flex-wrap gap-2">
            {variants.map((variant) => {
              const isSelected = activeVariant?.id === variant.id;
              const available = isVariantAvailable(variant);
              return (
                <button
                  key={variant.id}
                  type="button"
                  disabled={!available}
                  onClick={() => {
                    setSelectedVariantId(variant.id);
                    setQuantity(1);
                  }}
                  data-testid={`variant-btn-${variant.sku}`}
                  className={cn(
                    'inline-flex h-10 cursor-pointer items-center justify-center rounded-xl border px-3.5 text-sm font-semibold transition-colors',
                    isSelected
                      ? 'border-forest bg-forest text-white'
                      : 'border-border bg-card text-foreground hover:border-forest hover:bg-mint',
                    !available && 'cursor-not-allowed line-through opacity-40'
                  )}
                >
                  {variant.name}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Quantity + Honest Phase 4 CTAs */}
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <QuantityStepper
          value={quantity}
          min={1}
          max={maxQty}
          disabled={!inStock}
          onChange={setQuantity}
        />

        <button
          type="button"
          disabled
          title="Cart checkout opens in Phase 6"
          data-testid="pdp-add-to-cart"
          className="inline-flex h-11 flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-forest px-5 text-sm font-semibold text-white opacity-60"
        >
          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          <span>{inStock ? 'Add to cart — Available soon' : 'Out of Stock'}</span>
        </button>

        <WishlistToggleButton
          variantId={activeVariant?.id}
          productId={product.id}
          productSlug={product.slug}
          productName={product.name}
          price={displayPrice}
          size="md"
        />
      </div>

      {/* Sticky mobile purchase bar (above mobile bottom nav) */}
      <div
        data-testid="pdp-sticky-mobile-bar"
        className="fixed inset-x-0 bottom-16 z-30 border-t border-border bg-background/95 px-4 py-2.5 shadow-lg backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs text-muted-foreground">{product.name}</p>
            <PriceText price={displayPrice} compareAtPrice={displayCompareAt} size="sm" />
          </div>
          <button
            type="button"
            disabled
            title="Cart checkout opens in Phase 6"
            className="inline-flex h-10 shrink-0 cursor-not-allowed items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground opacity-65"
          >
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{inStock ? 'Available soon' : 'Out of Stock'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
