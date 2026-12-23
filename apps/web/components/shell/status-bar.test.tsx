import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PlatformTestProviders } from "@/test/providers";
import { StatusBar } from "./status-bar";

describe("StatusBar", () => {
  it("stays out of the way while everything is fine", () => {
    render(
      <PlatformTestProviders>
        <StatusBar />
      </PlatformTestProviders>,
    );
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
  });
});
