import { expect, test } from "@playwright/test";

test.describe("first look", () => {
  test.setTimeout(120000);
  test("the lights come on, and a finger cuts the block", async ({ page }) => {
    /** @type {string[]} */
    const wrong = [];
    page.on("pageerror", (e) => wrong.push(e.message));
    await page.goto("/first-look/");
    const has3d = await page.evaluate(() =>
      Boolean(document.createElement("canvas").getContext("webgl2")),
    );
    test.skip(!has3d, "no WebGL 2 on this machine: the still version is shown");
    const html = page.locator("html");
    await expect(html).toHaveClass(/is-read/, { timeout: 45000 });
    await expect(page.locator(".low .ask")).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => scrollTo(0, innerHeight * 2.3));
    await expect(html).toHaveClass(/is-two/, { timeout: 45000 });
    const box = await page.locator("[data-stage]").boundingBox();
    if (!box) throw new Error("no stage");
    await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.42);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5, { steps: 5 });
    await expect
      .poll(async () => Number(await page.locator("[data-z]").textContent()), { timeout: 45000 })
      .toBeLessThan(0);
    await page.mouse.up();
    expect(wrong).toEqual([]);
  });
  test("nothing runs off the side", async ({ page }) => {
    await page.goto("/first-look/");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
  });
});
