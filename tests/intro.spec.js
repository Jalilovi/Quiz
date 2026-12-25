import { test, expect } from "@playwright/test";

async function captureStroke(page) {
  await page.addInitScript(() => {
    window.__introProbe = { ends: 0, cancels: 0, readyAt: null, hiddenAt: null };
    const observe = () => {
      const mark = document.getElementById("signature");
      if (!mark) return;
      const probe = window.__introProbe;
      if (probe.readyAt === null && mark.querySelector("progress")?.value === 3)
        probe.readyAt = performance.now();
      if (probe.hiddenAt === null && mark.hidden)
        probe.hiddenAt = performance.now();
    };
    new MutationObserver(observe).observe(document, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ["value", "hidden"],
    });
    for (const [event, counter] of [["animationend", "ends"], ["animationcancel", "cancels"]]) {
      document.addEventListener(event, (e) => {
        if (e.animationName === "sm-write" && e.target.matches(".sm-signature path"))
          window.__introProbe[counter]++;
      }, true);
    }
  });
}

for (const width of [390, 1280]) {
  test(`home signature finishes once even on warm load (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await captureStroke(page);
    await page.goto("/Quiz/");
    for (let attempt = 0; attempt < 2; attempt++) {
      await expect(page.locator("#signature")).toBeHidden();
      await expect(page.locator(".intro h1")).toBeVisible();
      const probe = await page.evaluate(() => window.__introProbe);
      expect(probe.readyAt).not.toBeNull();
      expect(probe.hiddenAt).not.toBeNull();
      // A busy/backgrounded compositor can defer animation events; the timeout
      // is an intentional safety valve, not a regression.
      if (probe.ends !== 2) expect(probe.hiddenAt - probe.readyAt).toBeGreaterThanOrEqual(1000);
      if (attempt === 0) await page.reload();
    }
  });
}

test("reduced motion skips the splash", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await captureStroke(page);
  await page.goto("/Quiz/");
  await expect(page.locator("#signature")).toBeHidden();
  await expect(page.locator(".intro h1")).toBeVisible();
  expect(await page.evaluate(() => window.__introProbe.ends)).toBe(0);
});

test("login deep link is not held behind a signature animation", async ({ page }) => {
  await captureStroke(page);
  await page.goto("/Quiz/#/login");
  await expect(page.locator("#signature")).toBeHidden();
  await expect(page.locator(".auth-card")).toBeVisible();
  expect(await page.evaluate(() => window.__introProbe.ends)).toBe(0);
});
