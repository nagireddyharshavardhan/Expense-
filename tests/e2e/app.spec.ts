import { test, expect } from "@playwright/test";

const DEMO_EMAIL = "demo@expenseplusplus.app";
const DEMO_PASS = "DemoPass123!";

test.describe("Expense++ End-to-End Flows", () => {
  test("redirects unauthenticated user from /dashboard to /login", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("logs in as demo user, enforces user-scoped auth, and renders dashboard", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/login");
    await page.getByLabel("Email address").fill(DEMO_EMAIL);
    await page.getByLabel("Password").fill(DEMO_PASS);
    await page.getByRole("button", { name: "Sign In" }).click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
    await expect(page.getByText("Total Balance")).toBeVisible();
    await expect(page.getByText("AI Weekly Insights")).toBeVisible();

    // Standard user must be blocked from admin API
    const adminRes = await page.request.get("/api/admin/stats");
    expect(adminRes.status()).toBe(403);

    // Non-existent / unauthorized transaction ID returns 404
    const idorRes = await page.request.get("/api/transactions/nonexistent-id-123");
    expect(idorRes.status()).toBe(404);

    // Toggle dark/light theme
    await page.getByRole("button", { name: "Toggle color theme" }).click();

    expect(consoleErrors).toEqual([]);
  });

  test("creates and deletes a transaction, and interacts with AI Assistant", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel("Email address").fill(DEMO_EMAIL);
    await page.getByLabel("Password").fill(DEMO_PASS);
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

    // Navigate to Transactions and add one
    await page.goto("/transactions");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.getByLabel("Title").fill("E2E Playwright Coffee");
    await page.getByLabel("Amount").fill("320");
    await page.getByRole("button", { name: "Add Transaction" }).click();
    await expect(page.getByText("E2E Playwright Coffee")).toBeVisible({ timeout: 10_000 });

    // Delete the created transaction
    await page.getByRole("button", { name: "Delete E2E Playwright Coffee" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText("E2E Playwright Coffee")).toHaveCount(0, {
      timeout: 10_000,
    });

    // AI Assistant flow
    await page.goto("/assistant");
    await page
      .getByPlaceholder(/Ask about spending/i)
      .fill("I spent 250 on lunch today");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText(/Confirm & Save Transaction/i)).toBeVisible({
      timeout: 15_000,
    });
  });

  test("mobile viewport renders bottom navigation cleanly", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await page.getByLabel("Email address").fill(DEMO_EMAIL);
    await page.getByLabel("Password").fill(DEMO_PASS);
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
    await expect(
      page.getByRole("navigation", { name: "Mobile Bottom Navigation" })
    ).toBeVisible();
  });
});
