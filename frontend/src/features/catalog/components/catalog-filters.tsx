import { useEffect, useState } from "react";

import { Chips } from "@/components/ui/chips";
import { Field, Input } from "@/components/ui/field";
import type { CategoryCount } from "@/features/catalog/types";

import styles from "./catalog-filters.module.css";

/** Wait this long after the last key before searching, so each keystroke isn't a request. */
export const SKU_DEBOUNCE_MS = 300;

interface CatalogFiltersProps {
  sku: string;
  category: string | null;
  categories: CategoryCount[];
  onSkuChange: (sku: string) => void;
  onCategoryChange: (category: string | null) => void;
}

/** The SKU search and the category chips above the product table. */
export function CatalogFilters({
  sku,
  category,
  categories,
  onSkuChange,
  onCategoryChange,
}: CatalogFiltersProps) {
  // What's typed; `sku` is what the URL has. They differ for 300 ms while typing.
  const [draft, setDraft] = useState(sku);
  const [shownSku, setShownSku] = useState(sku);
  if (sku !== shownSku) {
    // The URL changed from outside (Back, "Clear search"): show it in the box.
    setShownSku(sku);
    setDraft(sku);
  }

  useEffect(() => {
    if (draft.trim() === sku) return;
    const timer = setTimeout(() => onSkuChange(draft.trim()), SKU_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [draft, sku, onSkuChange]);

  const options = [
    { value: null, label: "All" },
    ...categories.map((c) => ({ value: c.name, label: c.name })),
  ];

  return (
    <div className={styles.filters}>
      <Field label="Find by SKU" htmlFor="filter-sku" className={styles.sku}>
        <Input
          id="filter-sku"
          type="search"
          mono
          icon="⌕"
          placeholder="HPT-2500"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
      </Field>
      <Chips label="Category" options={options} value={category} onChange={onCategoryChange} />
    </div>
  );
}
