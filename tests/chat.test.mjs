import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { openDemo, start } from "./fixture.mjs";

const output = "test-results";
async function ready(page) {
  const prompt = page.getByTestId("user-message").first();
  const reply = page.getByTestId("assistant-message").first();
  await prompt.waitFor();
  await reply.getByText("A safer retry policy").waitFor();
  await page.mouse.move(2, 640);
  await page.evaluate(() => document.fonts.ready);
  return { prompt, reply };
}

async function colors(page, dark) {
  const { prompt, reply } = await ready(page);
  const color = (locator) => locator.first().evaluate((n) => getComputedStyle(n).color);
  assert.equal(
    await color(prompt.locator("[data-message-text]")),
    dark ? "rgb(172, 215, 255)" : "rgb(20, 60, 102)",
  );
  assert.equal(await color(reply.locator("h2")), dark ? "rgb(199, 146, 234)" : "rgb(103, 62, 157)");
  assert.equal(await color(reply.locator("strong")), dark ? "rgb(255, 203, 107)" : "rgb(138, 74, 1)");
  assert.equal(await color(reply.locator("p code")), dark ? "rgb(137, 221, 255)" : "rgb(0, 99, 122)");
  assert.equal(await color(reply.locator("a")), dark ? "rgb(95, 255, 184)" : "rgb(0, 99, 72)");
  const tokens = reply.locator('[data-paseo-markdown-tag="pre"] span');
  await tokens.first().waitFor();
  assert.ok(
    (await tokens.evaluateAll((nodes) => new Set(nodes.map((n) => getComputedStyle(n).color)).size)) >
      2,
  );
  assert.equal(await page.locator("style[data-paseo-carbon-chat]").count(), 1);
  assert.equal(
    await page
      .getByTestId("message-input-root")
      .evaluate((n) => getComputedStyle(n).getPropertyValue("--cc-text")),
    "",
  );
  return { prompt, reply };
}

test("Carbon Chat in an isolated Paseo host", { timeout: 160000 }, async (t) => {
  await mkdir(output, { recursive: true });
  const host = await start();
  t.after(host.close);
  const browser = await chromium.launch({ executablePath: process.env.CARBON_BROWSER });
  t.after(() => browser.close());
  const wide = await openDemo(browser, host, 1260, "dark");
  const compact = await openDemo(browser, host, 390, "light");
  const show = async (page) => {
    if (page === compact) await page.getByTestId("menu-button").click();
    await page.getByText("Demo", { exact: true }).first().click();
    await ready(page);
  };
  try {
    await Promise.all([show(wide), show(compact)]);
    await colors(wide, true);
    await colors(compact, false);
    await compact.screenshot({ path: output + "/light.png" });
    await wide.getByTestId("sidebar-settings").click();
    await wide.getByText("Appearance", { exact: true }).first().click();
    await wide.getByText("Carbon Chat", { exact: true }).first().click();
    await wide.waitForFunction(
      () =>
        getComputedStyle(document.body).getPropertyValue("--colors-background").trim() === "#1c1d23",
    );
    await wide.getByTestId("settings-back-to-workspace").click();
    const { prompt, reply } = await colors(wide, true);
    await wide.screenshot({ path: output + "/carbon.png", animations: "disabled" });
    // Keep the sample text in the test tab, off the developer's system clipboard.
    await wide.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (text) => {
            window.copied = text;
          },
        },
      }),
    );
    await prompt.locator("[data-message-text]").hover();
    await prompt.getByRole("button", { name: "Copy message" }).press("Enter");
    await wide.waitForFunction(() => window.copied?.includes("How should the client"));
    await reply.locator('[data-paseo-markdown-tag="pre"]').hover();
    await reply.getByRole("button", { name: "Copy code" }).press("Enter");
    await wide.waitForFunction(() => window.copied?.includes("const delay"));
    await wide.getByText("Ran 1 command").first().click();
    await wide
      .getByText(/npm test/)
      .first()
      .waitFor();
    await wide.keyboard.press("Escape");
    const finished = host.cli("send", host.agentId, "Stream a preview");
    const heading = compact.getByText("Streaming preview", { exact: true }).last();
    await heading.waitFor();
    assert.equal(await heading.evaluate((n) => getComputedStyle(n).color), "rgb(103, 62, 157)");
    assert.equal(await compact.getByText("bounded retries", { exact: true }).count(), 0);
    await finished;
    await compact.getByText("bounded retries", { exact: true }).waitFor();
    await host.cli("plugin", "disable", "paseo-carbon-chat");
    await compact.locator("style[data-paseo-carbon-chat]").waitFor({ state: "detached" });
    assert.notEqual(await heading.evaluate((n) => getComputedStyle(n).color), "rgb(103, 62, 157)");
    await host.cli("plugin", "enable", "paseo-carbon-chat");
    await compact.locator("style[data-paseo-carbon-chat]").waitFor({ state: "attached" });
    assert.equal(await heading.evaluate((n) => getComputedStyle(n).color), "rgb(103, 62, 157)");
  } catch (err) {
    for (const [i, page] of [wide, compact].entries())
      await page.screenshot({ path: output + "/failure-" + i + ".png" }).catch(() => {});
    throw err;
  }
});
