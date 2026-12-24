/** Shapes the backend uses on every endpoint. Field names stay snake_case, as the API sends them. */

/** One page of a list: `GET /products?limit=&offset=` and every other list endpoint. */
export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

/** One problem with a single field, such as `{ field: "body.sku", message: "..." }`. */
export interface FieldProblem {
  field: string;
  message: string;
}

/** The body of every error response. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details: FieldProblem[];
  };
}
