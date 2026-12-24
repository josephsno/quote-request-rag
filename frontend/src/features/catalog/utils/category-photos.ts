/**
 * A photo for each category in the catalog PDF. Where each one came from is in
 * designs/assets/README.md. A category typed in the app has none.
 */
import cleaning from "@/features/catalog/assets/cleaning.webp";
import compressedAir from "@/features/catalog/assets/compressed-air.webp";
import lifting from "@/features/catalog/assets/lifting.webp";
import materialHandling from "@/features/catalog/assets/material-handling.webp";
import power from "@/features/catalog/assets/power.webp";
import powerTools from "@/features/catalog/assets/power-tools.webp";
import safety from "@/features/catalog/assets/safety.webp";
import storage from "@/features/catalog/assets/storage.webp";
import welding from "@/features/catalog/assets/welding.webp";

const PHOTOS = new Map([
  ["cleaning", cleaning],
  ["compressed air", compressedAir],
  ["lifting", lifting],
  ["material handling", materialHandling],
  ["power", power],
  ["power tools", powerTools],
  ["safety", safety],
  ["storage", storage],
  ["welding", welding],
]);

/** The category's photo, whatever its capitals; undefined when there is none. */
export function categoryPhoto(category: string): string | undefined {
  return PHOTOS.get(category.trim().toLowerCase());
}
