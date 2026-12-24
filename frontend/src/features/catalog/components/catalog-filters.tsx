import { useEffect, useState } from "react";

import { Chips } from "@/components/ui/chips";
import { Field, Input } from "@/components/ui/field";
import type { CategoryCount } from "@/features/catalog/types";

import styles from "./catalog-filters.module.css";

/** Wait this long after the last key before searching, so each keystroke isn't a request. */
export const SEARCH_DEBOUNCE_MS = 300;

interface CatalogFiltersProps {
  /** Words to find in the SKU, name, category or specs. */
  search: string;
  category: string | null;
  categories: CategoryCount[];
  onSearchChange: (search: string) => void;
  onCategoryChange: (category: string | null) => void;
}

/** The search box and the category chips above the product table. */
export function CatalogFilters({
  search,
  category,
  categories,
  onSearchChange,
  onCategoryChange,
}: CatalogFiltersProps) {
  // What's typed; `search` is what the URL has. They differ for 300 ms while typing.
  const [draft, setDraft] = useState(search);
  const [shownSearch, setShownSearch] = useState(search);
  if (search !== shownSearch) {
    // The URL changed from outside (Back, "Clear search"): show it in the box.
    setShownSearch(search);
    setDraft(search);
  }

  useEffect(() => {
    if (draft.trim() === search) return;
    const timer = setTimeout(() => onSearchChange(draft.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [draft, search, onSearchChange]);

  const options = [
    { value: null, label: "All" },
    ...categories.map((c) => ({ value: c.name, label: c.name })),
  ];

  return (
    <div className={styles.filters}>
      <Field label="Find a product" htmlFor="filter-search" className={styles.search}>
        <Input
          id="filter-search"
          type="search"
          maxLength={100}
          icon="search"
          placeholder="Name, SKU or size"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
      </Field>
      <Chips label="Category" options={options} value={category} onChange={onCategoryChange} />
    </div>
  );
}
