import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { Button, TableBody, TableCell, TableHead, TableRow } from "@mui/material";
import LibraryBooksRoundedIcon from "@mui/icons-material/LibraryBooksRounded";

import {
  DataTableCard,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SectionCard,
  StatCard,
  StatusBadge,
} from "..";

describe("PageHeader", () => {
  it("renders the page h1, subtitle and actions", () => {
    render(<PageHeader title="Sources" subtitle="337 sources" actions={<Button>Create</Button>} />);
    expect(screen.getByRole("heading", { level: 1, name: "Sources" })).toBeInTheDocument();
    expect(screen.getByText("337 sources")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();
  });
});

describe("StatCard", () => {
  it("shows label, value and hint", () => {
    render(<StatCard icon={LibraryBooksRoundedIcon} label="Sources" value={337} hint="in the graph" />);
    expect(screen.getByText("Sources")).toBeInTheDocument();
    expect(screen.getByText("337")).toBeInTheDocument();
    expect(screen.getByText("in the graph")).toBeInTheDocument();
  });
});

describe("SectionCard", () => {
  it("renders a titled section with actions", () => {
    render(
      <SectionCard title="Evidence" actions={<Button>Filter</Button>}>
        body
      </SectionCard>,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Evidence" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Filter" })).toBeInTheDocument();
    expect(screen.getByText("body")).toBeInTheDocument();
  });

  it("omits the header when there is neither title nor actions", () => {
    render(<SectionCard>only body</SectionCard>);
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });
});

describe("DataTableCard", () => {
  it("renders a named table with its footer", () => {
    render(
      <DataTableCard title="Relations" aria-label="Relations table" footer="1–10 of 42" dense>
        <TableHead>
          <TableRow>
            <TableCell>Name</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow>
            <TableCell>treats</TableCell>
          </TableRow>
        </TableBody>
      </DataTableCard>,
    );
    const table = screen.getByRole("table", { name: "Relations table" });
    expect(within(table).getByRole("columnheader", { name: "Name" })).toBeInTheDocument();
    expect(within(table).getByRole("cell", { name: "treats" })).toBeInTheDocument();
    expect(screen.getByText("1–10 of 42")).toBeInTheDocument();
  });
});

describe("StatusBadge", () => {
  it("always shows the label next to the icon", () => {
    render(<StatusBadge tone="error" label="Rejected" />);
    expect(screen.getByText("Rejected")).toBeInTheDocument();
  });
});

describe("states", () => {
  it("announces loading", () => {
    render(<LoadingState label="Loading sources" />);
    expect(screen.getByRole("status", { name: "Loading sources" })).toBeInTheDocument();
  });

  it("announces loading rows", () => {
    render(<LoadingState variant="rows" rows={3} />);
    expect(screen.getByRole("status", { name: "Loading…" })).toHaveAttribute("aria-busy", "true");
  });

  it("renders an empty state with its action", () => {
    render(<EmptyState title="No sources" description="Add one" action={<Button>Add</Button>} />);
    expect(screen.getByText("No sources")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add" })).toBeInTheDocument();
  });

  it("renders an error as an alert with retry", () => {
    const onRetry = vi.fn();
    render(<ErrorState message="Server unreachable" onRetry={onRetry} />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("An error occurred");
    expect(alert).toHaveTextContent("Server unreachable");
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });
});
