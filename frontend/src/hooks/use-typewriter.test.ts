import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setTypewriter, useTypewriter } from "@/hooks/use-typewriter";

describe("useTypewriter", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setTypewriter(true);
  });
  afterEach(() => {
    setTypewriter(false);
    vi.useRealTimers();
  });

  it("types the text out over time, then stops at the end", () => {
    const text = "Brightline Motors Ltd asked for the items by 31 January.";
    const { result } = renderHook(() => useTypewriter(text));
    expect(result.current).toBe("");

    act(() => vi.advanceTimersByTime(30));
    expect(result.current.length).toBeGreaterThan(0);
    expect(text.startsWith(result.current)).toBe(true);
    expect(result.current.length).toBeLessThan(text.length);

    act(() => vi.advanceTimersByTime(3000));
    expect(result.current).toBe(text);
  });

  it("carries on from where it was when more text arrives", () => {
    const { result, rerender } = renderHook(({ text }) => useTypewriter(text), {
      initialProps: { text: "Two matched" },
    });
    act(() => vi.advanceTimersByTime(3000));
    expect(result.current).toBe("Two matched");

    rerender({ text: "Two matched, one needs review." });
    act(() => vi.advanceTimersByTime(30));
    expect(result.current.startsWith("Two matched")).toBe(true);
    act(() => vi.advanceTimersByTime(3000));
    expect(result.current).toBe("Two matched, one needs review.");
  });

  it("shows everything at once when asked to", () => {
    const { result } = renderHook(() => useTypewriter("All of it.", true));
    expect(result.current).toBe("All of it.");
  });
});
