"""/api/v1/products: list, read, add, change and remove products.

    GET    /api/v1/products?category=&limit=&offset=
    POST   /api/v1/products
    GET    /api/v1/products/{sku}
    PATCH  /api/v1/products/{sku}
    DELETE /api/v1/products/{sku}

Every change is searchable in the next quote, without a restart.
"""
from typing import Annotated

from fastapi import APIRouter, Path, Query, Response, status

from ..core.handlers import responses
from ..core.pagination import Page, Paging, page_of
from .deps import Catalog
from .schemas import Product, ProductCreate, ProductUpdate

router = APIRouter(prefix="/products", tags=["products"])

SkuPath = Annotated[str, Path(description="Such as HPT-2500. Any case.")]


@router.get("", response_model=Page[Product], responses=responses(422))
def list_products(
    catalog: Catalog,
    page: Paging,
    category: Annotated[str | None, Query(description="Only this category, any case")] = None,
) -> Page[Product]:
    items, total = catalog.list_products(category=category, limit=page.limit, offset=page.offset)
    return page_of(items, total, page)


@router.post("", response_model=Product, status_code=status.HTTP_201_CREATED, responses=responses(409, 422))
def create_product(body: ProductCreate, catalog: Catalog) -> Product:
    return catalog.create_product(body)


@router.get("/{sku}", response_model=Product, responses=responses(404))
def get_product(sku: SkuPath, catalog: Catalog) -> Product:
    return catalog.get_product(sku)


@router.patch("/{sku}", response_model=Product, responses=responses(404, 422))
def update_product(sku: SkuPath, body: ProductUpdate, catalog: Catalog) -> Product:
    return catalog.update_product(sku, body)


@router.delete("/{sku}", status_code=status.HTTP_204_NO_CONTENT, responses=responses(404))
def delete_product(sku: SkuPath, catalog: Catalog) -> Response:
    catalog.delete_product(sku)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
