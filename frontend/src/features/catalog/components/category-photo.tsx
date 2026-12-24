import { Icon } from "@/components/ui/icon";
import { categoryPhoto } from "@/features/catalog/utils/category-photos";

import styles from "./category-photo.module.css";

/**
 * A photo of the kind of thing in a category, or a box icon when it has none. Decoration: the
 * category's name must be beside it. It fills its parent's width; the parent sets the height.
 */
export function CategoryPhoto({ category }: { category: string }) {
  const photo = categoryPhoto(category);
  if (!photo) {
    return (
      <span className={`${styles.photo} ${styles.none}`} aria-hidden="true">
        <Icon name="package" />
      </span>
    );
  }
  return <img className={styles.photo} src={photo} alt="" loading="lazy" />;
}
