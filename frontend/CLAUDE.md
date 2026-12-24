# Frontend

Not started. The designs come first; the stack, structure and conventions go here once they are agreed.

What is already fixed, because the backend sets it:

- Talk to the backend only through `/api/v1` (see the URL, error and pagination sections of [../docs/CONVENTIONS.md](../docs/CONVENTIONS.md)).
- Decide what to show from `error.code`, never by parsing `error.message`. The message is safe to show the user as it is.
- Lists come back as `{"items", "total", "limit", "offset"}`. Page with `limit` and `offset`.
- JSON fields are `snake_case`. Keep them that way in API types rather than renaming them.
- Every match carries `source.document` and `source.page`. Show them, so a person can check the match. Both are `null` for a product added in the app rather than imported from the PDF: say so instead of showing an empty page.
- Products can be added (`POST /api/v1/products`), and changed (`PATCH`, any field, the SKU too) or removed (`DELETE`) at `/api/v1/products/{id}`. Always link to a product by its `id`, never its SKU: SKUs can change.
- Each match carries `product_id`, so a match can link straight to its product.
- An item with `status: "needs_review"` must stand out to the user.
