import { render } from "@testing-library/react";
import { expect, test } from "vitest";

import { CategoryPhoto } from "@/features/catalog/components/category-photo";

test("a category we have a photo for shows it, whatever its capitals", () => {
  const { container } = render(<CategoryPhoto category="Power Tools" />);
  expect(container.querySelector("img")?.getAttribute("src")).toContain("power-tools");
});

test("a category someone made up shows an icon instead of a broken picture", () => {
  const { container } = render(<CategoryPhoto category="Garden" />);
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector("svg")).not.toBeNull();
});
