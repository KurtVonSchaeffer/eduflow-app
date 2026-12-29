import { test, expect } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb, sql } from "./helpers";

test.beforeAll(() => resetDb());

test("home explains EduFlow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Teachers' admin, made simple." })).toBeVisible();
  for (const role of ["School office", "Teachers", "Administrators", "Parents"]) {
    await expect(page.getByRole("heading", { name: role, exact: true })).toBeVisible();
  }
  for (const task of ["Registers", "Marks and reports", "Homework", "Permission slips"]) {
    await expect(page.locator("#for-teachers").getByRole("heading", { name: task, exact: true })).toBeVisible();
  }
});

test("no dead links on public pages", async ({ page }) => {
  const checked = new Set<string>();
  for (const path of ["/", "/security", "/privacy", "/terms"]) {
    await page.goto(path);
    const hrefs = await page.locator("header a[href], footer a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
    expect(hrefs.length, path).toBeGreaterThan(0);
    expect(hrefs, path).not.toContain("#");
    for (const href of hrefs.filter((h) => h.startsWith("/") && !checked.has(h.split("#")[0]))) {
      checked.add(href.split("#")[0]);
      const res = await page.request.get(href.split("#")[0]);
      expect(res.status(), href).toBe(200);
    }
  }
});

test("robots.txt keeps crawlers out of the portals and every sitemap page loads", async ({ page }) => {
  const robots = await (await page.request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
  expect(robots).toContain("Disallow: /parent");
  expect(robots).toMatch(/Sitemap: .*\/sitemap\.xml/);
  const sitemap = await (await page.request.get("/sitemap.xml")).text();
  const paths = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(paths).toContain("/security");
  for (const path of paths) expect((await page.request.get(path)).status(), path).toBe(200);
});

test("health check reports ok while Supabase is up", async ({ page }) => {
  const res = await page.request.get("/health");
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ status: "ok" });
});

test("legal pages are marked as drafts", async ({ page }) => {
  for (const path of ["/privacy", "/terms"]) {
    await page.goto(path);
    await expect(page.getByText("Draft: to be reviewed by a legal adviser before launch.")).toBeVisible();
  }
});

test("signed-in admin sees Go to dashboard", async ({ page }) => {
  await login(page, SEED.emails.admin);
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Go to dashboard" })).toHaveAttribute("href", "/admin/dashboard");
});

test("deactivated user sees Sign in", async ({ page }) => {
  await login(page, SEED.emails.teacher2);
  await expect(page).toHaveURL(/\/teacher\/dashboard/);
  sql(`update public.profiles set status = 'deactivated' where email = '${SEED.emails.teacher2}';`);
  await page.goto("/");
  await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to dashboard" })).toHaveCount(0);
});

test("mobile menu opens and closes after navigating", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "Security & POPIA" })).toBeVisible();
  await page.getByRole("banner").getByRole("link", { name: "Request a demo" }).click();
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByRole("banner").getByRole("link", { name: "Security & POPIA" })).toBeHidden();
});

test("security page discloses platform administrator access", async ({ page }) => {
  await page.goto("/security");
  await expect(page.getByText(/EduFlow's platform administrators can view school records/)).toBeVisible();
});

test("legal pages have social preview metadata", async ({ page }) => {
  for (const path of ["/privacy", "/terms"]) {
    await page.goto(path);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /EduFlow/);
  }
});

test("pages expose an Open Graph image", async ({ page }) => {
  for (const path of ["/", "/security", "/demo"]) {
    await page.goto(path);
    const url = await page.locator('meta[property="og:image"]').first().getAttribute("content");
    expect(url, path).toBeTruthy();
    const res = await page.request.get(url!);
    expect(res.status(), path).toBe(200);
    expect(res.headers()["content-type"], path).toBe("image/png");
  }
});

const THANKS = "Thanks! We'll be in touch within two working days.";

async function fillDemo(page: import("@playwright/test").Page, school = "Hillview Primary", email = "Head@Hillview.co.za") {
  await page.goto("/demo");
  await page.waitForLoadState("networkidle");
  await page.locator('input[name="fullName"]').fill("Thandi Mokoena");
  await page.locator('input[name="role"]').fill("Principal");
  await page.locator('input[name="schoolName"]').fill(school);
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="phone"]').fill("+27 21 555 0100");
  await page.locator('select[name="learnerBand"]').selectOption("200_500");
  await page.locator('textarea[name="message"]').fill("We have Grades R to 7.");
}

test.describe("request a demo", () => {
  test.beforeEach(() => {
    sql("delete from public.demo_requests;");
  });

  test("visitor requests a demo", async ({ page }) => {
    await fillDemo(page);
    await page.getByRole("checkbox", { name: /I agree that EduFlow may use these details/ }).check();
    await page.getByRole("button", { name: /request a demo/i }).click();
    await expect(page.getByText(THANKS)).toBeVisible();
    expect(sql("select email from public.demo_requests where school_name = 'Hillview Primary';")).toBe("head@hillview.co.za");
  });

  test("honeypot submissions are not saved", async ({ page }) => {
    await fillDemo(page, "Bot School");
    await page.getByRole("checkbox", { name: /I agree/ }).check();
    await page.evaluate(() => {
      (document.querySelector('input[name="hp_field"]') as HTMLInputElement).value = "http://spam.example";
    });
    await page.getByRole("button", { name: /request a demo/i }).click();
    await expect(page.getByText(THANKS)).toBeVisible();
    expect(sql("select count(*) from public.demo_requests;")).toBe("0");
  });

  test("fourth request in an hour is refused", async ({ page }) => {
    await fillDemo(page, "First School");
    await page.getByRole("checkbox", { name: /I agree/ }).check();
    await page.getByRole("button", { name: /request a demo/i }).click();
    await expect(page.getByText(THANKS)).toBeVisible();
    const ipHash = sql("select ip_hash from public.demo_requests limit 1;");
    sql(`insert into public.demo_requests (full_name, role, school_name, email, learner_band, consented_at, ip_hash)
         select 'X', 'Y', 'Filler ' || g, 'f' || g || '@x.co', 'under_200', now(), '${ipHash}' from generate_series(1, 2) g;`);
    await fillDemo(page, "Fourth School");
    await page.getByRole("checkbox", { name: /I agree/ }).check();
    await page.getByRole("button", { name: /request a demo/i }).click();
    await expect(page.getByText("We've received several requests already. Please try again later.")).toBeVisible();
    expect(sql("select count(*) from public.demo_requests where school_name = 'Fourth School';")).toBe("0");
  });

  test("consent is required", async ({ page }) => {
    await fillDemo(page, "No Consent School");
    await page.getByRole("button", { name: /request a demo/i }).click();
    await expect(page.getByText("Please agree so we can contact you.")).toBeVisible();
    await expect(page.getByRole("checkbox", { name: /I agree/ })).toHaveAttribute("aria-invalid", "true");
    expect(sql("select count(*) from public.demo_requests;")).toBe("0");
  });

  test("fields keep their values after an error", async ({ page }) => {
    await fillDemo(page, "Keep My Values School");
    await page.getByRole("button", { name: /request a demo/i }).click();
    await expect(page.getByText("Please agree so we can contact you.")).toBeVisible();
    await expect(page.locator('input[name="schoolName"]')).toHaveValue("Keep My Values School");
    await expect(page.locator('input[name="fullName"]')).toHaveValue("Thandi Mokoena");
    await expect(page.locator('select[name="learnerBand"]')).toHaveValue("200_500");
    await expect(page.locator('textarea[name="message"]')).toHaveValue("We have Grades R to 7.");
    await page.getByRole("checkbox", { name: /I agree/ }).check();
    await page.getByRole("button", { name: /request a demo/i }).click();
    await expect(page.getByText(THANKS)).toBeVisible();
  });

  test("submit button is disabled while sending", async ({ page }) => {
    await fillDemo(page, "Double Click School");
    await page.getByRole("checkbox", { name: /I agree/ }).check();
    await page.getByRole("button", { name: /request a demo/i }).dblclick();
    await expect(page.getByText(THANKS)).toBeVisible();
    expect(sql("select count(*) from public.demo_requests where school_name = 'Double Click School';")).toBe("1");
  });
});

test.describe("super-admin demo requests", () => {
  test.beforeEach(() => {
    sql("delete from public.demo_requests;");
    sql(`insert into public.demo_requests (full_name, role, school_name, email, phone, learner_band, message, consented_at, ip_hash)
         values ('Lindiwe Dube', 'Deputy Principal', 'Oakridge High', 'lindiwe@oakridge.co.za', '082 555 0101', '500_1000', 'Keen to see parent links.', now(), 'seeded');`);
  });

  test("super-admin manages a demo request", async ({ page }) => {
    await login(page, SEED.emails.superAdmin);
    await expect(page).toHaveURL(/\/super-admin\/dashboard/);
    await expect(page.getByRole("link", { name: "Demo requests (1)" })).toBeVisible();
    await page.getByRole("link", { name: "Demo requests (1)" }).click();
    await expect(page).toHaveURL(/\/super-admin\/demo-requests/);
    const row = page.getByTestId("demo-request").filter({ hasText: "Oakridge High" });
    await expect(row).toContainText("500–1,000");
    await expect(row).toContainText("New");

    await row.getByRole("button", { name: "Mark contacted" }).click();
    await expect(row).toContainText("Contacted");
    await row.locator('textarea[name="internalNote"]').fill("Called, demo booked Tuesday");
    await row.getByRole("button", { name: "Save note" }).click();
    await expect(row.getByText("Note saved.")).toBeVisible();
    await page.reload();
    await expect(page.getByTestId("demo-request").filter({ hasText: "Oakridge High" }).locator('textarea[name="internalNote"]')).toHaveValue(
      "Called, demo booked Tuesday",
    );

    await page.getByTestId("demo-request").filter({ hasText: "Oakridge High" }).getByRole("link", { name: "Create school" }).click();
    await expect(page).toHaveURL(/\/super-admin\/dashboard\?name=Oakridge/);
    await expect(page.locator('input[name="name"]')).toHaveValue("Oakridge High");
  });

  test("school admins cannot open demo requests", async ({ page }) => {
    await login(page, SEED.emails.admin);
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    await page.goto("/super-admin/demo-requests");
    await expect(page).toHaveURL(/\/admin\/dashboard/);
  });
});
