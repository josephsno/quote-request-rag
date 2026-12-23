"""GET /api/v1/products and /api/v1/products/{sku}: browse the catalog."""
from typing import Annotated

from fastapi import APIRouter, Path, Query

from ..core.exceptions import NotFound
from ..core.handlers import responses
from ..core.pagination import Page, Paging, paginate
from .deps import Catalog
from .models import Product

router = APIRouter(prefix="/products", tags=["products"])


@router.get("", response_model=Page[Product], responses=responses(422))
def list_products(
    catalog: Catalog,
    page: Paging,
    category: Annotated[str | None, Query(description="Only this category, any case")] = None,
) -> Page[Product]:
    products = catalog.products  # already in catalog order, which is stable
    if category:
        products = [p for p in products if p.category.lower() == category.lower()]
    return paginate(products, page)


@router.get("/{sku}", response_model=Product, responses=responses(404))
def get_product(sku: Annotated[str, Path(description="Such as HPT-2500")], catalog: Catalog) -> Product:
    for product in catalog.products:
        if product.sku.lower() == sku.lower():
            return product
    raise NotFound(f"No product has the SKU {sku}.")
