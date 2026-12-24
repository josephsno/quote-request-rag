import { Card, CardBody } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import styles from "./catalog.module.css";

/** Grey bars where a product will be, while it loads. */
export function ProductLoading() {
  return (
    <div aria-busy="true" aria-label="Loading the product">
      <div className={styles.loading} style={{ marginBottom: "var(--s6)" }}>
        <Skeleton width="80px" />
        <Skeleton width="40%" />
      </div>
      <Card>
        <CardBody className={styles.loading}>
          <Skeleton width="70%" />
          <Skeleton width="90%" />
          <Skeleton width="50%" />
        </CardBody>
      </Card>
    </div>
  );
}
