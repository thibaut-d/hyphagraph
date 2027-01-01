import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { computeMetaAnalysis } from "../../api/workshop";
import { resultOf, twoStudies } from "../../test/dossier";
import { useDossier } from "../useDossier";

vi.mock("../../api/workshop", async (original) => ({
  ...(await original<typeof import("../../api/workshop")>()), computeMetaAnalysis: vi.fn(),
}));

describe("useDossier", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.mocked(computeMetaAnalysis).mockResolvedValue(resultOf());
  });

  const withWork = () => {
    const view = renderHook(() => useDossier());
    act(() => view.result.current.change(twoStudies()));
    return view;
  };

  it("survives a reload and remembers it was not exported", () => {
    withWork().unmount();
    const { result } = renderHook(() => useDossier());
    expect(result.current.dossier).toEqual(twoStudies());
    expect(result.current.unsaved).toBe(true);
    act(() => result.current.exported());
    expect(renderHook(() => useDossier()).result.current.unsaved).toBe(false);
  });

  it("says so when the storage is refused, and goes on", () => {
    const refuse = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full"); });
    const { result } = withWork();
    expect(result.current.storageRefused).toBe(true);
    expect(result.current.dossier.studies).toHaveLength(2);
    refuse.mockRestore();
  });

  it.each([
    [{ code: "VALIDATION_ERROR" }, "invalid"], [{ code: "NETWORK_ERROR" }, "unreachable"],
  ])("keeps the open dossier when a file is refused: %o", async (failure, problem) => {
    const { result } = withWork();
    vi.mocked(computeMetaAnalysis).mockRejectedValue(failure);
    let answer: unknown;
    await act(async () => { answer = await result.current.open(JSON.stringify({ ...twoStudies(), name: "Autre" })); });
    expect(answer).toBe(problem);
    expect(result.current.dossier).toEqual(twoStudies());
  });

  it("replaces the dossier once the file is accepted", async () => {
    const { result } = withWork();
    await act(async () => { await result.current.open(JSON.stringify({ ...twoStudies(), name: "Autre" })); });
    expect([result.current.dossier.name, result.current.unsaved]).toEqual(["Autre", false]);
  });

  it("keeps what was typed while a file was being checked", async () => {
    const { result } = withWork();
    let accept: (value: ReturnType<typeof resultOf>) => void = () => undefined;
    vi.mocked(computeMetaAnalysis).mockReturnValue(new Promise((resolve) => { accept = resolve; }));
    let answer: unknown;
    await act(async () => {
      const opening = result.current.open(JSON.stringify({ ...twoStudies(), name: "Autre" }));
      result.current.change({ ...twoStudies(), name: "Saisi entre-temps" });
      accept(resultOf());
      answer = await opening;
    });
    expect(answer).toBe("changed");
    expect(result.current.dossier.name).toBe("Saisi entre-temps");
  });

  it("warns before closing only while something is not exported", () => {
    const { result } = withWork();
    const leave = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
    expect(leave()).toBe(true);
    act(() => result.current.exported());
    expect(leave()).toBe(false);
  });
});
