"""/api/v1/products: list, read, add, change and remove products.

    GET    /api/v1/products?category=&q=&sku=&limit=&offset=
    GET    /api/v1/products/categories
    GET    /api/v1/products/catalog-pdf
    POST   /api/v1/products
    GET    /api/v1/products/{product_id}
    PATCH  /api/v1/products/{product_id}
    DELETE /api/v1/products/{product_id}

One product is found by its id, which never changes. To find one by SKU, filter the list: ?sku=HPT-2500.

Every change is searchable in the next quote, without a restart.
"""
import uuid
from typing import Annotated

from fastapi import APIRouter, Path, Query, Response, status
from fastapi.responses import FileResponse

from ..core.handlers import responses
from ..core.pagination import Page, Paging, page_of
from .deps import Catalog
from .schemas import CategoryCount, Product, ProductCreate, ProductUpdate

router = APIRouter(prefix="/products", tags=["products"])

ProductId = Annotated[uuid.UUID, Path(description="The product's id, as the list returns it")]


@router.get("", response_model=Page[Product], responses=responses(422))
def list_products(
    catalog: Catalog,
    page: Paging,
    category: Annotated[str | None, Query(description="Only this category, any case")] = None,
    q: Annotated[
        str | None,
        Query(max_length=100, description="Only products with every one of these words in the SKU, name, category or specs"),
    ] = None,
    sku: Annotated[str | None, Query(description="Only the product with this SKU, any case")] = None,
) -> Page[Product]:
    items, total = catalog.list_products(category=category, sku=sku, q=q, limit=page.limit, offset=page.offset)
    return page_of(items, total, page)


# Declared before /{product_id}, so "categories" is never read as an id.
@router.get("/categories", response_model=list[CategoryCount])
def list_categories(catalog: Catalog) -> list[CategoryCount]:
    """Every category that has a product, A to Z. Not paged: a catalog has few categories."""
    return catalog.list_categories()


@router.get(
    "/catalog-pdf",
    response_class=FileResponse,
    responses={200: {"content": {"application/pdf": {}}}, **responses(404)},
)
def get_catalog_pdf(catalog: Catalog) -> FileResponse:
    """The PDF the products were imported from. Add #page=4 to its address to open page 4."""
    path = catalog.catalog_file()
    # inline: the browser shows it instead of downloading it
    return FileResponse(path, media_type="application/pdf", filename=path.name, content_disposition_type="inline")


@router.post("", response_model=Product, status_code=status.HTTP_201_CREATED, responses=responses(409, 422))
def create_product(body: ProductCreate, catalog: Catalog) -> Product:
    return catalog.create_product(body)


@router.get("/{product_id}", response_model=Product, responses=responses(404, 422))
def get_product(product_id: ProductId, catalog: Catalog) -> Product:
    return catalog.get_product(product_id)


@router.patch("/{product_id}", response_model=Product, responses=responses(404, 409, 422))
def update_product(product_id: ProductId, body: ProductUpdate, catalog: Catalog) -> Product:
    return catalog.update_product(product_id, body)


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT, responses=responses(404, 422))
def delete_product(product_id: ProductId, catalog: Catalog) -> Response:
    catalog.delete_product(product_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
