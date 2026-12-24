import { describe, expect, it } from "vitest";

import type { ProductInput } from "@/features/catalog/types";
import { changedFields, checkProduct, searchText } from "@/features/catalog/utils/product-rules";

const PRESS: ProductInput = {
  sku: "PRS-20",
  name: "Hydraulic Workshop Press",
  category: "Workshop",
  specs: "Force 20 t, working height 950 mm",
  description: "Floor press for bearings, bushes and bending.",
};

describe("checkProduct", () => {
  it("accepts a complete product", () => {
    expect(checkProduct(PRESS)).toEqual({});
  });

  it("asks for every empty field, counting spaces as empty", () => {
    const errors = checkProduct({ ...PRESS, name: "   ", specs: "" });
    expect(Object.keys(errors)).toEqual(["name", "specs"]);
    expect(errors.name).toBe("Give the product a name.");
  });

  it.each(["PRS 20", "-PRS", "PRS_20", "PRS/20"])("refuses the SKU %s", (sku) => {
    expect(checkProduct({ ...PRESS, sku }).sku).toMatch(/letters, digits and hyphens/);
  });

  it("refuses text over the backend's limits", () => {
    expect(checkProduct({ ...PRESS, name: "x".repeat(201) }).name).toBe(
      "Keep it to 200 characters.",
    );
  });
});

describe("changedFields", () => {
  it("lists only the fields whose trimmed value changed", () => {
    const changes = changedFields(PRESS, { ...PRESS, name: " Bench Press ", sku: "PRS-20 " });
    expect(changes).toEqual({ name: "Bench Press" });
  });
});

describe("searchText", () => {
  it("joins the fields the way the backend's search_text does", () => {
    expect(searchText(PRESS)).toBe(
      "Hydraulic Workshop Press. Workshop. Force 20 t, working height 950 mm. Floor press for bearings, bushes and bending.",
    );
  });
});
