import { test, expect } from "@playwright/test";
import { SEED } from "./seed-ids";
import { generateCodeFor, login, resetDb, sql } from "./helpers";

test.beforeAll(() => resetDb());

test("a parent can switch to Afrikaans and back", async ({ page }) => {
  await login(page, SEED.emails.parent);
  await expect(page).toHaveURL(/\/parent\/dashboard/);
  await page.goto("/parent/settings");
  await page.waitForLoadState("networkidle");
  const form = page.getByTestId("my-language");
  await form.getByLabel("Language / Taal").selectOption("af");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Instellings" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "af");
  await expect(form.getByLabel("Language / Taal")).toHaveValue("af");

  await page.goto("/parent/dashboard");
  await expect(page.getByRole("heading", { level: 1, name: "U kinders" })).toBeVisible();
  await page.goto(`/parent/children/${SEED.students[0].id}`);
  await expect(page.getByRole("heading", { name: "Meld 'n afwesigheid aan" })).toBeVisible();
  await page.getByRole("link", { name: "Kry 'n afskrif" }).click();
  await expect(page.getByTestId("child-copy")).toContainText("Toelatingsnommer");

  await page.goto("/parent/settings");
  await page.waitForLoadState("networkidle");
  await form.getByLabel("Language / Taal").selectOption("en");
  await form.getByRole("button", { name: "Stoor" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
});

test("a parent can sign up in Afrikaans", async ({ page }) => {
  const code = generateCodeFor("SJA-010");
  const email = "afrikaanse.ouer@stjude.test";
  await page.goto("/auth/signup");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Language / Taal").selectOption("af");
  await page.getByLabel("Volle naam").fill("Nuwe Ouer");
  await page.getByLabel("E-pos").fill(email);
  await page.getByLabel("Wagwoord").fill("ParentPass123!");
  await page.getByLabel("Leerder se koppelkode").fill(code);
  await page.getByRole("checkbox", { name: /privaatheidsbeleid/ }).check();
  await page.getByRole("button", { name: "Skep rekening" }).click();
  await expect(page.getByRole("heading", { name: "Kyk in u e-pos" })).toBeVisible();
  expect(sql(`select language from public.profiles where email = '${email}';`)).toBe("af");
});
