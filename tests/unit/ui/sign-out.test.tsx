import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";

const signOut = vi.fn(async () => {});
vi.mock("@/features/auth/actions", () => ({ signOut }));

const { SignOut } = await import("@/components/shell/sign-out");

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "serviceWorker");
});

test("signs out even when the push service never answers", async () => {
  const unsubscribe = vi.fn(() => new Promise(() => {}));
  vi.stubGlobal("PushManager", class {});
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistration: async () => ({ pushManager: { getSubscription: async () => ({ unsubscribe }) } }) },
  });
  render(<SignOut />);
  await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await waitFor(() => expect(unsubscribe).toHaveBeenCalled());
  await waitFor(() => expect(signOut).toHaveBeenCalledOnce(), { timeout: 4000 });
});
