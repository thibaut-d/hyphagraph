import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import i18n from "../../i18n";
import { NotificationProvider } from "../../notifications/NotificationContext";
import { readHomeReading, saveHomeReading } from "../../components/research/homeReading";
import { SettingsView } from "../SettingsView";

vi.unmock("react-i18next");
const account = vi.hoisted(() => ({ id: "first", email: "reader@example.org" }));
vi.mock("../../auth/AuthContext", () => ({
  useAuthContext: () => ({ user: account, loading: false }),
}));

function settings() {
  return (
    <MemoryRouter initialEntries={["/settings"]}>
      <NotificationProvider>
        <SettingsView />
      </NotificationProvider>
    </MemoryRouter>
  );
}

describe("Home reading preference", () => {
  beforeEach(async () => {
    localStorage.clear();
    account.id = "first";
    await i18n.changeLanguage("en");
  });

  it("uses physician mode without accessing storage for an anonymous visitor", () => {
    const read = vi.spyOn(localStorage, "getItem");
    expect(readHomeReading()).toBe("physician");
    expect(read).not.toHaveBeenCalled();
    expect(() => saveHomeReading("", "research")).toThrow();
  });

  it("saves the signed-in user's choice, keeping other accounts separate", async () => {
    const user = userEvent.setup();
    const { rerender } = render(settings());
    expect(screen.getByRole("radiogroup", { name: "Default mode on the home page" }))
      .toHaveAccessibleDescription(/your account on this browser/);
    expect(screen.getByRole("radio", { name: "Physician" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "Researcher" }));
    expect(screen.getByRole("status")).toHaveTextContent("Home page mode saved.");
    expect(readHomeReading("first")).toBe("research");

    account.id = "second";
    rerender(settings());
    expect(screen.getByRole("radio", { name: "Physician" })).toBeChecked();
    account.id = "first";
    rerender(settings());
    expect(screen.getByRole("radio", { name: "Researcher" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "Physician" }));
    expect(readHomeReading("first")).toBe("physician");
  });

  it("reports unreadable settings and lets the user correct them in French", async () => {
    const user = userEvent.setup();
    await i18n.changeLanguage("fr");
    vi.spyOn(localStorage, "getItem").mockReturnValueOnce("unknown");
    render(settings());
    expect(screen.getByRole("alert")).toHaveTextContent("Impossible de lire votre mode d’accueil");
    expect(screen.queryByRole("radio", { checked: true })).toBeNull();
    await user.click(screen.getByRole("radio", { name: "Chercheur" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Mode d’accueil enregistré.");
    expect(readHomeReading("first")).toBe("research");
  });

  it("preserves the previous choice if the browser blocks storage", async () => {
    const user = userEvent.setup();
    saveHomeReading("first", "research");
    render(settings());
    vi.spyOn(localStorage, "setItem").mockImplementationOnce(() => {
      throw new DOMException("Storage denied", "SecurityError");
    });
    await user.click(screen.getByRole("radio", { name: "Physician" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Unable to save");
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("radio", { name: "Researcher" })).toBeChecked();
    expect(readHomeReading("first")).toBe("research");
  });
});
