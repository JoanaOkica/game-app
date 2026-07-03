import { expect, test } from "@playwright/test";

test.describe("landing page", () => {
  test("renders hero, species preview, creator and donation sections", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Petal Meadow");
    await expect(page.getByRole("link", { name: /create your pet/i })).toBeVisible();
    // all five starter species are previewed
    for (const species of ["Bluebird", "Lion Cub", "Dragonling", "Spotted Pup", "Swirl Cat"]) {
      await expect(page.getByText(species, { exact: true })).toBeVisible();
    }
    await expect(page.getByRole("heading", { name: /hi, i made this/i })).toBeVisible();
    await expect(page.getByText(/raised so far/i)).toBeVisible();
    // donation goes OUT to the org — never an in-app payment form
    await expect(page.getByRole("link", { name: /donate directly/i })).toHaveAttribute(
      "target",
      "_blank"
    );
  });

  test("has SEO/OG meta tags", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      /petal meadow/i
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{20,}/);
  });
});

test.describe("auth pages", () => {
  test("signup form enforces client-side constraints", async ({ page }) => {
    await page.goto("/signup");
    const username = page.getByLabel(/player name/i);
    const password = page.getByLabel(/password/i);
    await expect(username).toHaveAttribute("pattern", "[a-zA-Z0-9_]+");
    await expect(password).toHaveAttribute("minlength", "10");
  });

  test("login and signup link to each other", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: /sign up/i }).click();
    await expect(page).toHaveURL(/\/signup/);
    await page.getByRole("link", { name: /log in/i }).click();
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("auth gate (middleware)", () => {
  for (const path of ["/home", "/adopt", "/shop", "/play", "/profile"]) {
    test(`redirects anonymous visitors from ${path} to /login`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path)}`));
    });
  }
});

test.describe("API auth", () => {
  test("mutation endpoints reject unauthenticated requests", async ({ request }) => {
    for (const endpoint of [
      "/api/pet/adopt",
      "/api/pet/feed",
      "/api/pet/play",
      "/api/shop/purchase",
      "/api/minigame/start",
      "/api/minigame/complete",
    ]) {
      const res = await request.post(endpoint, { data: {} });
      expect(res.status(), endpoint).toBe(401);
    }
  });

  test("cross-origin requests are rejected (CSRF)", async ({ request }) => {
    const res = await request.post("/api/pet/play", {
      data: {},
      headers: { origin: "https://evil.example.com" },
    });
    expect(res.status()).toBe(403);
  });
});

test("404 page is designed, not a default error", async ({ page }) => {
  await page.goto("/no-such-meadow");
  await expect(page.getByRole("heading", { name: /this path leads nowhere/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /back to the meadow/i })).toBeVisible();
});
