import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Product } from "@/features/catalog/types";

interface DeleteProductDialogProps {
  product: Product;
  pending: boolean;
  /** The message of a failed delete, shown so the person can try again. */
  errorMessage?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** "Delete Air Compressor 100?" Says what deleting does, so nobody is surprised. */
export function DeleteProductDialog({
  product,
  pending,
  errorMessage,
  onConfirm,
  onCancel,
}: DeleteProductDialogProps) {
  return (
    <ConfirmDialog
      title={`Delete ${product.name}?`}
      confirmLabel="Delete product"
      tone="danger"
      pending={pending}
      error={errorMessage && <Alert tone="danger">{errorMessage}</Alert>}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <p>
        <code>{product.sku}</code> will no longer be matched in quotes or shown in the catalog. Its
        SKU can be used again for a new product.
      </p>
    </ConfirmDialog>
  );
}
