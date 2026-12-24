"""Pagination for every endpoint that returns a list.

Lists use `limit` and `offset` query parameters and return a `Page`:

    GET /api/v1/products?limit=20&offset=40
    {"items": [...], "total": 36, "limit": 20, "offset": 40}

Offset paging suits this project: the catalog is small and changes rarely. Switch to
cursor paging for a list that is large or changes while people page through it,
because offsets then skip or repeat rows.
"""
from collections.abc import Sequence
from typing import Annotated, Generic, TypeVar

from fastapi import Depends, Query
from pydantic import BaseModel

T = TypeVar("T")

DEFAULT_LIMIT = 20
MAX_LIMIT = 100  # stops one request from asking for everything at once


class PageParams(BaseModel):
    limit: int
    offset: int


def _page_params(
    limit: Annotated[int, Query(ge=1, le=MAX_LIMIT, description="Items per page")] = DEFAULT_LIMIT,
    offset: Annotated[int, Query(ge=0, description="Items to skip")] = 0,
) -> PageParams:
    return PageParams(limit=limit, offset=offset)


# Use as a route parameter: `def list_things(page: Paging): ...`
Paging = Annotated[PageParams, Depends(_page_params)]


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int  # all matching items, not just this page, so a client can count pages
    limit: int
    offset: int


def page_of(items: Sequence[T], total: int, page: PageParams) -> Page[T]:
    """Wrap one page that was already cut, such as by a database query with LIMIT and OFFSET."""
    return Page[T](items=list(items), total=total, limit=page.limit, offset=page.offset)


def paginate(items: Sequence[T], page: PageParams) -> Page[T]:
    """Cut one page from a list in memory that is already filtered and sorted."""
    return Page[T](
        items=list(items[page.offset : page.offset + page.limit]),
        total=len(items),
        limit=page.limit,
        offset=page.offset,
    )
