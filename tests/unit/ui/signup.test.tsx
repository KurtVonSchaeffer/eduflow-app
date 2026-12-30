import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { signUpParentSchema } from "@/features/auth/schemas";

const signUpParent = vi.fn();
vi.mock("@/features/auth/actions", () => ({ signUpParent }));
const { default: SignupPage } = await import("@/app/auth/signup/page");

it("signs a parent up in the language they pick, errors included, and keeps it after a failed try", async () => {
  signUpParent.mockResolvedValue({ ok: false, error: "Invalid or expired link code." });
  render(<SignupPage />);
  await userEvent.selectOptions(screen.getByLabelText("Language / Taal"), "af");
  expect(screen.getByText("Onderwysers se admin, eenvoudig gemaak.")).toBeTruthy();
  expect(screen.queryByText(/Teachers|Each family|Class lists/)).toBeNull();
  await userEvent.type(screen.getByLabelText("Volle naam"), "Nuwe Ouer");
  await userEvent.type(screen.getByLabelText("E-pos"), "ouer@x.test");
  await userEvent.type(screen.getByLabelText("Wagwoord"), "ParentPass123!");
  await userEvent.type(screen.getByLabelText("Leerder se koppelkode"), "SJA-ABC-DEF");
  await userEvent.click(screen.getByRole("checkbox"));
  await userEvent.click(screen.getByRole("button", { name: "Skep rekening" }));
  expect(await screen.findByText("Ongeldige of vervalde koppelkode.")).toBeTruthy();
  expect(signUpParent.mock.calls[0][1].get("language")).toBe("af");
  expect((screen.getByLabelText("Language / Taal") as HTMLSelectElement).value).toBe("af");
});

it("starts in English when no known language is sent", () => {
  const parent = { fullName: "New Parent", email: "a@x.test", password: "ParentPass123!", code: "SJA-ABC-DEF", acceptPrivacy: "on" };
  for (const language of [null, "xx"]) expect(signUpParentSchema.safeParse({ ...parent, language }).data?.language).toBe("en");
});
