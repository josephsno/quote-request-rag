import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardBody, CardFoot } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { useProducts } from "@/features/catalog/api/get-products";
import type { ProductInput } from "@/features/catalog/types";
import {
  checkProduct,
  MAX_LENGTH,
  PRODUCT_FIELDS,
  searchText,
  trimProduct,
  type ProductErrors,
  type ProductField,
} from "@/features/catalog/utils/product-rules";
import { ApiError } from "@/lib/api-client";

import styles from "./product-form.module.css";

interface ProductFormProps {
  initial: ProductInput;
  /** Existing categories, offered as suggestions. */
  categories: string[];
  submitLabel: string;
  /** What Cancel does: a URL to go to, or a function to call. */
  onCancel: string | (() => void);
  /** Told whether anything differs from `initial`, each time a field changes. */
  onDirtyChange?: (dirty: boolean) => void;
  /** The product being edited, so a taken SKU isn't reported as its own. */
  productId?: string;
  pending: boolean;
  /** The last failed save, if any. */
  error: unknown;
  /** Disables saving until something changed (editing). */
  requireChange?: boolean;
  /** Shown at the left of the buttons, such as "Last changed ...". */
  footNote?: ReactNode;
  /** Called with trimmed values, only once they pass the same checks as the backend. */
  onSubmit: (values: ProductInput) => void;
}

/** Field errors the API sent: `details[].field` is like "body.sku", and sku_taken belongs to SKU. */
function apiFieldErrors(error: unknown): ProductErrors {
  if (!(error instanceof ApiError)) return {};
  if (error.code === "sku_taken") return { sku: error.message };
  const errors: ProductErrors = {};
  for (const problem of error.details) {
    const field = problem.field.replace(/^body\./, "") as ProductField;
    if (PRODUCT_FIELDS.includes(field)) errors[field] ??= problem.message;
  }
  return errors;
}

/** Add or edit a product. The same form for both, so the rules and the look stay in one place. */
export function ProductForm({
  initial,
  categories,
  submitLabel,
  onCancel,
  onDirtyChange,
  productId,
  pending,
  error,
  requireChange = false,
  footNote,
  onSubmit,
}: ProductFormProps) {
  const [values, setValues] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  // What was last sent: an API error about a field only counts while that field still has it.
  const [sent, setSent] = useState<ProductInput | null>(null);

  const trimmed = trimProduct(values);
  const checks = submitted ? checkProduct(values) : {};
  const fromApi = apiFieldErrors(error);
  const errorFor = (field: ProductField): ReactNode =>
    checks[field] ?? (sent && sent[field] === trimmed[field] ? fromApi[field] : undefined);

  // On sku_taken, find the product that has the SKU so the message can link to it.
  const takenSku = error instanceof ApiError && error.code === "sku_taken" ? sent?.sku : undefined;
  const owner = useProducts({ sku: takenSku, limit: 1, offset: 0 }, { enabled: Boolean(takenSku) })
    .data?.items[0];
  const skuError = errorFor("sku");

  // An error not about one field, such as a network failure, goes above the form.
  const generalError =
    error instanceof ApiError && Object.keys(fromApi).length === 0 && error.code !== "not_found"
      ? error.message
      : null;

  const unchanged = PRODUCT_FIELDS.every((f) => trimmed[f] === initial[f]);

  const set = (field: ProductField) => (event: { target: { value: string } }) => {
    const next = { ...values, [field]: event.target.value };
    setValues(next);
    onDirtyChange?.(PRODUCT_FIELDS.some((f) => next[f] !== initial[f]));
  };

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    const problems = checkProduct(values);
    const first = PRODUCT_FIELDS.find((f) => problems[f]);
    if (first) {
      document.getElementById(`product-${first}`)?.focus();
      return;
    }
    setSent(trimmed);
    onSubmit(trimmed);
  }

  return (
    <div className={styles.layout}>
      <Card>
        <form onSubmit={handleSubmit} noValidate>
          <CardBody className={styles.grid}>
            {generalError && (
              <div className={styles.alert}>
                <Alert tone="danger" title="Not saved.">
                  {generalError}
                </Alert>
              </div>
            )}
            <Field
              label="SKU"
              htmlFor="product-sku"
              hint={
                productId
                  ? "Changing it is fine: links use the product's id."
                  : "Letters, digits and hyphens. Unique."
              }
              error={
                skuError && (
                  <>
                    {skuError}{" "}
                    {takenSku && owner && owner.id !== productId && (
                      <Link to={`/catalog/products/${owner.id}`}>View it</Link>
                    )}
                  </>
                )
              }
            >
              <Input
                id="product-sku"
                mono
                autoComplete="off"
                value={values.sku}
                onChange={set("sku")}
                invalid={Boolean(skuError)}
                maxLength={MAX_LENGTH.sku}
              />
            </Field>
            <Field
              label="Category"
              htmlFor="product-category"
              hint="Pick one, or type a new one."
              error={errorFor("category")}
            >
              <Input
                id="product-category"
                list="product-categories"
                value={values.category}
                onChange={set("category")}
                invalid={Boolean(errorFor("category"))}
                maxLength={MAX_LENGTH.category}
              />
              <datalist id="product-categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
            <Field
              label="Name"
              htmlFor="product-name"
              error={errorFor("name")}
              className={styles.wide}
            >
              <Input
                id="product-name"
                value={values.name}
                onChange={set("name")}
                invalid={Boolean(errorFor("name"))}
                maxLength={MAX_LENGTH.name}
              />
            </Field>
            <Field
              label="Specs"
              htmlFor="product-specs"
              hint="Write sizes with their units (20 t, 950 mm, 230 V). Search uses them to tell similar products apart."
              error={errorFor("specs")}
              className={styles.wide}
            >
              <Input
                id="product-specs"
                value={values.specs}
                onChange={set("specs")}
                invalid={Boolean(errorFor("specs"))}
                maxLength={MAX_LENGTH.specs}
              />
            </Field>
            <Field
              label="Description"
              htmlFor="product-description"
              hint={`${values.description.length.toLocaleString()} / ${MAX_LENGTH.description.toLocaleString()}`}
              error={errorFor("description")}
              className={styles.wide}
            >
              <Textarea
                id="product-description"
                value={values.description}
                onChange={set("description")}
                invalid={Boolean(errorFor("description"))}
                maxLength={MAX_LENGTH.description}
              />
            </Field>
          </CardBody>
          <CardFoot className={styles.foot}>
            {footNote && <span className={styles.note}>{footNote}</span>}
            <div className={styles.footEnd}>
              {typeof onCancel === "string" ? (
                <ButtonLink to={onCancel} variant="ghost">
                  Cancel
                </ButtonLink>
              ) : (
                <Button variant="ghost" onClick={onCancel}>
                  Cancel
                </Button>
              )}
              <Button
                type="submit"
                variant="primary"
                loading={pending}
                disabled={requireChange && unchanged}
              >
                {submitLabel}
              </Button>
            </div>
          </CardFoot>
        </form>
      </Card>
      <aside>
        <Card>
          <CardBody className={styles.preview}>
            <h2>How search sees it</h2>
            <p className={styles.searchText}>{searchText(values) || "Start typing to see it."}</p>
            <p className={styles.previewNote}>
              Quotes are matched against this text: the more exact the specs, the better the match.
            </p>
          </CardBody>
        </Card>
      </aside>
    </div>
  );
}
