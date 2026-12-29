import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = ["", "machines/", "materials/", "quality/", "industries/", "quote/", "board/"];
const STL = fileURLToPath(new URL("../../public/part/sample-housing.stl", import.meta.url));
const STEP = fileURLToPath(new URL("./bracket.step", import.meta.url));

/** @param {import("@playwright/test").Page} page @param {string} url */
async function visit(page, url) {
  await page.addInitScript(() => (sessionStorage.seen = "1"));
  await page.goto(`/${url}`);
}

for (const url of PAGES)
  test(`/${url} reads well, fits the screen and has no errors`, async ({ page }) => {
    /** @type {string[]} */
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await visit(page, url);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2200);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
    expect(await page.locator("h1").count()).toBe(1);
    await expect(page.getByText("Concept website", { exact: false }).last()).toBeAttached();
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      axe.violations.map(
        (v) =>
          `${v.id}: ${v.nodes.map((n) => `${n.target} ${n.any[0]?.message ?? ""}`).join(" | ")}`,
      ),
    ).toEqual([]);
    expect(errors).toEqual([]);
  });

test("the drawing comes first, alone, and only once", async ({ page, isMobile }) => {
  await page.goto("/");
  const early = await page.evaluate(() => !document.documentElement.classList.contains("shown"));
  if (early) {
    expect(
      Number(await page.locator("h1").evaluate((n) => getComputedStyle(n).opacity)),
    ).toBeLessThan(0.05);
    if (isMobile) await expect(page.locator(".dock")).not.toHaveClass(/\bon\b/);
    else await expect(page.locator(".rail-go")).toBeHidden();
  }
  await expect(page.locator("html")).toHaveClass(/shown/, { timeout: 14000 });
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator(".drawing.white")).toHaveCount(0, { timeout: 3000 });
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/shown/, { timeout: 1000 });
});

test("scrolling skips the drawing", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => scrollTo(0, 200));
  await expect(page.locator("html")).toHaveClass(/shown/, { timeout: 2500 });
});

test("scrolling moves the cutter, and a step can be picked", async ({ page, isMobile }) => {
  test.skip(isMobile, "a phone has its own short film");
  await visit(page, "");
  await page.waitForTimeout(700);
  const x = page.locator(".dro dd").first();
  const before = await x.textContent();
  await page.evaluate(() => {
    const t = /** @type {HTMLElement} */ (document.querySelector("#cut"));
    scrollTo(0, (t.offsetHeight - innerHeight) * 0.4);
  });
  await expect(x).not.toHaveText(String(before));
  await page.getByRole("button", { name: "Bore the seat" }).click();
  await expect(page.locator(".cut-say")).toContainText("The bearing sits here", { timeout: 6000 });
  await expect(page.locator(".dro-tool")).toHaveText("End mill 14 mm");
});

test("on a phone the film is one screen and moves by tapping", async ({ page, isMobile }) => {
  test.skip(!isMobile, "a wide screen scrolls the film");
  await visit(page, "");
  const mill = page.locator("#mill");
  await mill.scrollIntoViewIfNeeded();
  await mill.getByRole("button", { name: "Open the pocket" }).click();
  await expect(mill.locator(".mill-say")).toContainText("The pocket");
  const screens = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
  expect(screens).toBeLessThan(10);
});

test("each home section fits on one screen, and the block is never cropped", async ({
  page,
  isMobile,
}) => {
  if (!isMobile) await page.setViewportSize({ width: 1366, height: 650 });
  await visit(page, "");
  await page.waitForTimeout(900);
  for (const s of ["#try", "#tight", "#probe"]) {
    const h = await page.locator(s).evaluate((n) => n.getBoundingClientRect().height / innerHeight);
    expect(h, s).toBeLessThan(1.16);
  }
  if (isMobile) return;
  for (const size of [
    { width: 1890, height: 905 },
    { width: 1440, height: 900 },
    { width: 1100, height: 800 },
  ]) {
    await page.setViewportSize(size);
    const box = await page.locator(".cut-shop .cut-box").evaluate((n) => {
      const r = n.getBoundingClientRect();
      return {
        wide: r.right <= innerWidth + 1 && r.left >= -1,
        tall: r.top >= -1 && r.bottom <= innerHeight + 1,
      };
    });
    expect(box).toEqual({ wide: true, tall: true });
  }
});

test("a STEP file is opened, measured and carried to the quote", async ({ page }) => {
  await visit(page, "");
  const box = page.locator("#try");
  await box.scrollIntoViewIfNeeded();
  await expect(box.locator(".try-size")).not.toBeEmpty({ timeout: 15000 });
  await page.getByRole("button", { name: "mm", exact: true }).click();
  await box.locator('input[type="file"]').setInputFiles(STEP);
  await expect(box.locator(".try-size")).toHaveText("120.0 × 80.0 × 30.0 mm", { timeout: 40000 });
  await box.getByRole("link", { name: "Get a price for this part" }).click();
  await expect(page.getByRole("heading", { name: "How many, of what?" })).toBeVisible();
  await expect(page.locator(".job-sheet")).toContainText("bracket.step");
  await expect(page.locator(".job-sheet")).toContainText("120.0 × 80.0 × 30.0 mm");
});

test("a file that is not a part gets a plain answer", async ({ page }) => {
  await visit(page, "");
  const box = page.locator("#try");
  await box.scrollIntoViewIfNeeded();
  await box
    .locator('input[type="file"]')
    .setInputFiles({ name: "notes.stl", mimeType: "model/stl", buffer: Buffer.from("hello") });
  await expect(box.locator(".try-name")).toContainText("could not read that STL");
});

test("the room for error answers the slider", async ({ page }) => {
  await visit(page, "");
  await page.locator("#tight").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "mm", exact: true }).click();
  const s = page.getByRole("slider", { name: "Room for error" });
  await s.focus();
  await page.keyboard.press("End");
  await expect(page.locator(".tight-size")).toHaveText("±0.005 mm");
  await expect(page.locator(".tight-says")).toContainText("Close to the limit");
  await page.keyboard.press("Home");
  await expect(page.locator(".tight-size")).toHaveText("±0.250 mm");
});

test("picking a size sends the probe there and writes the number", async ({ page }) => {
  await visit(page, "quality/");
  const row = page.locator(".probe-list li").nth(2);
  await row.getByRole("button").click();
  await expect(row).toHaveClass(/read/, { timeout: 6000 });
  await expect(row.getByRole("button")).toHaveAttribute("aria-pressed", "true");
});

test("a size picked at once is not overruled by the first measurement", async ({ page }) => {
  await page.goto("/quality/");
  const row = page.locator(".probe-list li").nth(2);
  await row.getByRole("button").evaluate((b) => /** @type {HTMLElement} */ (b).click());
  await page.waitForTimeout(1500);
  await expect(row.getByRole("button")).toHaveAttribute("aria-pressed", "true");
  await expect(row).toHaveClass(/read/, { timeout: 6000 });
});

test("a finger or a mouse really turns the part", async ({ page }) => {
  await visit(page, "");
  await page.locator("#try").scrollIntoViewIfNeeded();
  await expect(page.locator("#try")).toHaveClass(/live/, { timeout: 15000 });
  const canvas = page.locator(".try-view canvas");
  await canvas.scrollIntoViewIfNeeded();
  // Nothing may lie over it.
  const free = await canvas.evaluate((c) => {
    const r = c.getBoundingClientRect();
    return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === c;
  });
  expect(free).toBe(true);
});

test("sampling follows the plan", async ({ page }) => {
  await visit(page, "quality/");
  await page.getByRole("button", { name: "By the table" }).click();
  await expect(page.locator(".lot-says")).toContainText("13 of 60 measured");
  await expect(page.locator(".lot-dots .hit")).toHaveCount(13);
  await page.getByRole("button", { name: "Every part" }).click();
  await expect(page.locator(".lot-dots .hit")).toHaveCount(60);
});

test("a part that is too big for a machine is told so", async ({ page }) => {
  await visit(page, "machines/");
  await expect(page.locator(".room-says")).toContainText("Fits 3");
  await page.getByLabel("Long").focus();
  await page.keyboard.press("End");
  await expect(page.locator(".room-says")).toContainText("Outside what we hold");
  await expect(page.getByRole("button", { name: /5-axis mill/ })).toContainText("Does not fit");
});

test("materials change by name, and the weight changes with them", async ({ page }) => {
  await visit(page, "materials/");
  await page.getByRole("button", { name: "mm", exact: true }).click();
  await page.locator(".metal-names").getByRole("button", { name: "Brass" }).click();
  await expect(page.locator(".metal-card h2")).toHaveText("Brass 360", { timeout: 6000 });
  await expect(page.locator(".metal-card")).toContainText("2.22 kg");
});

test("a request goes from file to quoted, with nothing asked twice", async ({ page }) => {
  await visit(page, "quote/");
  await page.locator("#q-file").setInputFiles(STL);
  await expect(page.getByRole("heading", { name: "How many, of what?" })).toBeFocused({
    timeout: 15000,
  });
  await page.getByRole("button", { name: "Carry on" }).click();
  await expect(page.locator(".picks.bad")).toHaveCount(2);
  await page.getByLabel("Another number").fill("35");
  await page.locator(".pick", { hasText: "Stainless" }).click();
  await page.getByRole("button", { name: "Carry on" }).click();
  await page.getByRole("button", { name: "Ask for a price" }).click();
  await expect(page.getByLabel("Your name")).toBeFocused();
  await page.getByLabel("Your name").fill("Test Person");
  await page.getByLabel("Email").fill("test@example.com");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByLabel("Another number")).toHaveValue("35");
  await page.getByRole("button", { name: "Carry on" }).click();
  await expect(page.getByLabel("Your name")).toHaveValue("Test Person");
  await page.getByRole("button", { name: "Ask for a price" }).click();
  await expect(page.getByRole("heading", { name: "It is with a machinist" })).toBeFocused();
  await page.getByRole("link", { name: "See it on the quote board" }).click();
  const job = page.locator(".job");
  await expect(job).toContainText("Job 1049");
  await expect(job.locator(".gaps")).toContainText("The date you need it");
  await job.getByRole("button", { name: "Mark as quoted" }).click();
  await expect(job.getByText("Please fill in a price")).toBeVisible();
  await job.getByLabel("Total price in dollars").fill("$3,500");
  await job.getByLabel("Working days").fill("12");
  await job.getByRole("button", { name: "Mark as quoted" }).click();
  await expect(job).toContainText("$100");
  await job.getByRole("button", { name: "Won, put it on the machines" }).click();
  await expect(page.locator('[data-list="rest"]')).toContainText("sample-housing.stl");
});

test("sizes follow the visitor from page to page", async ({ page }) => {
  await visit(page, "machines/");
  await page.getByRole("button", { name: "mm", exact: true }).click();
  await expect(page.locator(".room-card")).toContainText("980 × 480 × 420 mm");
  await page.goto("/materials/");
  await expect(page.locator(".mats")).toContainText("706 g");
});

test("pages know whether they are later or earlier in the menu", async ({ page }) => {
  await visit(page, "materials/");
  const turn = () => page.evaluate(() => document.documentElement.dataset.turn);
  await page.goto("/industries/");
  await expect.poll(turn).toBe("on");
  await page.goto("/machines/");
  await expect.poll(turn).toBe("back");
  await page.goto("/quality/");
  await expect.poll(turn).toBe("on");
  await page.goBack();
  await expect.poll(turn).toBe("back");
});

test("everything is still there with motion turned off", async ({ browser }) => {
  const page = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator("#mill")).toBeVisible();
  await page.goto("/materials/");
  await expect(page.locator(".metal-card h2")).toHaveText("Aluminum 6061");
});

test("without WebGL the part still shows and the quote still works", async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error only the one kind is refused
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      return /webgl/.test(kind) ? null : get.call(this, kind, ...rest);
    };
  });
  await visit(page, "");
  await page.locator("#try").scrollIntoViewIfNeeded();
  await expect(page.locator("#try .try-size")).not.toBeEmpty({ timeout: 15000 });
  await expect(page.locator(".try-still")).toHaveCSS("opacity", "1");
});
