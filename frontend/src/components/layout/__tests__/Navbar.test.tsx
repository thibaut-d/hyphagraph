import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { Navbar } from "../Navbar";
import { AppThemeProvider } from "../../../theme";
import type { UserRead } from "../../../types/auth";

vi.mock("../../GlobalSearch", () => ({
  GlobalSearch: () => <div data-testid="global-search" />,
}));
vi.mock("../../ProfileMenu", () => ({
  ProfileMenu: () => <div data-testid="profile-menu" />,
}));
const changeLanguage = vi.fn();
vi.mock("i18next", () => ({
  default: {
    language: "en",
    changeLanguage: (lang: string) => changeLanguage(lang),
    use: () => ({ init: () => {} }),
  },
}));

const user = { id: "u1", email: "a@b.c", is_superuser: false } as UserRead;

function renderNavbar(path = "/", currentUser: UserRead | null = null) {
  const onOpenMenu = vi.fn();
  const onOpenSearch = vi.fn();
  render(
    <AppThemeProvider>
      <MemoryRouter initialEntries={[path]}>
        <Navbar user={currentUser} onOpenMenu={onOpenMenu} onOpenSearch={onOpenSearch} />
      </MemoryRouter>
    </AppThemeProvider>,
  );
  return { onOpenMenu, onOpenSearch };
}

const breadcrumb = () => screen.getByRole("navigation", { name: "Breadcrumb" });

describe("Navbar", () => {
  beforeEach(() => {
    window.localStorage.clear();
    changeLanguage.mockClear();
  });

  it("shows section and page in the breadcrumb", () => {
    renderNavbar("/entities/fibromyalgia");
    expect(breadcrumb()).toHaveTextContent("Explore/Entities");
  });

  it.each([
    ["/", "Explore/Home"],
    ["/?q=fibrom", "Explore/Home"],
    ["/?topic=fibromyalgia&claim=one", "Explore/Researcher"],
    ["/?topic=fibromyalgia&work=1&workNode=node", "Explore/Researcher/My graph"],
    ["/?topic=fibromyalgia&work=1&mode=physician", "Explore/Physician"],
    ["/?mode=physician&area=fibromyalgia&goal=consultation&facet=consultation-08", "Explore/Physician"],
    ["/?area=fibromyalgia&goal=treatments&facet=exercise", "Explore/Researcher"],
    ["/?mode=physician", "Explore/Home"],
    ["/?topic=fibromyalgia&prepare=", "Explore/Prepare"],
    ["/?review=id&topic=fibromyalgia&work=1", "Explore/Review"],
    ["/entities/fibromyalgia?topic=fibromyalgia", "Explore/Entities"],
  ])("identifies the active view at %s", (path, expected) => {
    renderNavbar(path);
    expect(breadcrumb().textContent).toBe(expected);
  });

  it("names pages outside the sidebar", () => {
    renderNavbar("/search");
    expect(breadcrumb()).toHaveTextContent("Search");
  });

  it("uses the Contribute section for contribution pages", () => {
    renderNavbar("/sources/new", user);
    expect(breadcrumb()).toHaveTextContent("Contribute/Add a source");
  });

  it("renders the global search", () => {
    renderNavbar();
    expect(screen.getByTestId("global-search")).toBeInTheDocument();
  });

  it("offers login to visitors and the profile menu to users", () => {
    renderNavbar();
    expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/account");
    expect(screen.queryByTestId("profile-menu")).not.toBeInTheDocument();
  });

  it("shows the profile menu when signed in", () => {
    renderNavbar("/", user);
    expect(screen.getByTestId("profile-menu")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Login" })).not.toBeInTheDocument();
  });

  it("toggles the colour mode and remembers it", () => {
    renderNavbar();
    fireEvent.click(screen.getByRole("button", { name: "Switch to dark mode" }));
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeInTheDocument();
    expect(window.localStorage.getItem("hyphagraph.colorMode")).toBe("dark");
  });

  it("switches language", () => {
    renderNavbar();
    fireEvent.click(screen.getByRole("button", { name: "FR" }));
    expect(changeLanguage).toHaveBeenCalledWith("fr");
  });

  it("opens the menu and the search dialog", () => {
    const { onOpenMenu, onOpenSearch } = renderNavbar();
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(onOpenMenu).toHaveBeenCalled();
    expect(onOpenSearch).toHaveBeenCalled();
  });
});
