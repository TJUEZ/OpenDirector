import assert from "node:assert/strict";
import { join } from "node:path";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE ?? "playwright-core"
);
const base = process.env.CREATION_WEB_URL ?? "http://127.0.0.1:5179";
const shots = process.env.CREATION_SCREENSHOTS;
const copy = {
  "zh-CN": {
    library: "资产库",
    tools: "画布创作工具",
    saved: "已保存到本机",
    search: "搜索资产库",
    insert: "导入画布",
    select: (title) => `选择：${title}`,
    tabs: { assets: "资产", subjects: "主体", canvases: "画布" },
  },
  "en-US": {
    library: "Asset library",
    tools: "Canvas creation tools",
    saved: "Saved on this device",
    search: "Search asset library",
    insert: "Import to canvas",
    select: (title) => `Select: ${title}`,
    tabs: { assets: "Assets", subjects: "Subjects", canvases: "Canvases" },
  },
};
const apiHeaders = {
  "X-OpenDirector-Request": "1",
  "Content-Type": "application/json",
};
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : {}),
  args: ["--no-sandbox"],
  slowMo: 120,
});
const results = [];
try {
  for (const locale of ["zh-CN", "en-US"]) {
    const text = copy[locale];
    const page = await browser.newPage({
      locale,
      viewport: { width: 1400, height: 950 },
      recordVideo: { dir: join(shots, "video", locale), size: { width: 1400, height: 950 } },
    });
    await page.addInitScript((locale) => {
      localStorage.setItem("opendirector.modelSetup.v1", "dismissed");
      localStorage.setItem("opendirector.locale.v1", locale);
    }, locale);
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    try {
      const health = await page.request.get(
        base + "/api/creation-test-health",
        {
          headers: apiHeaders,
        },
      );
      assert.equal((await health.json()).isolated, true);
      const tag = `${locale}-${crypto.randomUUID().slice(0, 6)}`;
      const needle = `needle ${tag}`;
      const bootstrap = (url) =>
        url.origin === new URL(base).origin && url.pathname === "/";
      await page.route(bootstrap, (route) =>
        route.fulfill({
          contentType: "text/html",
          body: "<html><body></body></html>",
        }),
      );
      await page.goto(base + "/");
      const fixture = await page.evaluate(async (needle) => {
        const { createDocument, createNode } =
          await import("/src/features/providers/model.ts");
        const { importWorkspaceDocument } =
          await import("/src/backend/workspace.ts");
        const picture = (label, hue) => {
          const canvas = document.createElement("canvas");
          canvas.width = 160;
          canvas.height = 120;
          const context = canvas.getContext("2d");
          context.fillStyle = `hsl(${hue},45%,45%)`;
          context.fillRect(0, 0, 160, 120);
          context.fillStyle = "#fff";
          context.font = "14px sans-serif";
          context.fillText(label, 8, 64);
          return canvas.toDataURL("image/png");
        };
        const imageNode = (title, hue, x) =>
          createNode(
            "image",
            { x, y: 120 },
            { title, src: picture(title, hue), mediaRole: "asset" },
          );
        const subject = createNode(
          "subject",
          { x: 900, y: 120 },
          {
            title: `${needle} subject`,
            subject: {
              description: needle,
              category: "character",
              main: {
                id: "main",
                kind: "image",
                title: "main.png",
                src: picture("subject", 200),
                mimeType: "image/png",
                width: 160,
                height: 120,
              },
              auxiliaries: [],
            },
          },
        );
        const source = await importWorkspaceDocument({
          ...createDocument(`Source ${needle}`),
          nodes: [
            imageNode(needle, 20, 100),
            imageNode("other image", 120, 500),
            subject,
          ],
        });
        const target = await importWorkspaceDocument({
          ...createDocument(`Target ${needle}`),
          nodes: [imageNode("existing", 280, 100)],
        });
        const { creationClient } =
          await import("/src/backend/creationClient.ts");
        creationClient(source.id).close();
        creationClient(target.id).close();
        await (
          await import("/src/backend/projects.ts")
        ).releaseBackendProject();
        return {
          source: source.id,
          sourceTitle: source.title,
          target: target.id,
          subject: subject.id,
          upload: picture("asset", 330).split(",")[1],
        };
      }, needle);
      await page.unroute(bootstrap);
      for (const name of [`${needle} asset.png`, `other ${tag}.png`]) {
        const response = await page.request.post(
          base + "/api/library/items/upload?name=" + encodeURIComponent(name),
          {
            headers: { ...apiHeaders, "Content-Type": "image/png" },
            data: Buffer.from(fixture.upload, "base64"),
          },
        );
        assert.equal(response.status(), 200, await response.text());
      }
      const backup = await page.request.post(
        base + "/api/library/subjects/from-canvas",
        {
          headers: apiHeaders,
          data: { projectId: fixture.source, nodeId: fixture.subject },
        },
      );
      assert.equal(backup.status(), 200, await backup.text());
      const titles = async () => {
        const response = await page.request.get(
          base + `/api/creation/projects/${fixture.target}`,
          { headers: apiHeaders },
        );
        assert.equal(response.status(), 200);
        return (await response.json()).canvasItems
          .filter((item) => item.visible)
          .map((item) => item.title);
      };
      const waitForTitles = async (expected) => {
        let current = [];
        for (let i = 0; i < 100; i++) {
          current = await titles();
          if (current.length === expected.length) break;
          await page.waitForTimeout(100);
        }
        assert.deepEqual(current.sort(), [...expected].sort());
      };
      await page.goto(`${base}/ai-tool/ai-canvas/${fixture.target}`);
      await page.getByText(text.saved, { exact: true }).waitFor();
      const library = page.getByRole("dialog", {
        name: text.library,
        exact: true,
      });
      const insert = library.getByRole("button", {
        name: text.insert,
        exact: true,
      });
      const check = (title) =>
        library.getByRole("checkbox", {
          name: text.select(title),
          exact: true,
        });
      const searchAndImport = async (tab, title, open) => {
        await page
          .getByRole("toolbar", { name: text.tools, exact: true })
          .getByRole("button", { name: text.library, exact: true })
          .click();
        await library.waitFor();
        const sources =
          open &&
          page.waitForResponse(
            (response) =>
              response
                .url()
                .endsWith(`/api/library/canvases/${fixture.source}/sources`) &&
              response.ok(),
          );
        await library
          .getByRole("tab", { name: text.tabs[tab], exact: true })
          .click();
        if (open) {
          await sources;
          await library
            .getByRole("button", { name: open, exact: true })
            .click();
        }
        await check(title).waitFor();
        const search = library.getByRole("searchbox", {
          name: text.search,
          exact: true,
        });
        const searched = (value) => (response) => {
          const url = new URL(response.url());
          return (
            /\/api\/library\/(items|subjects)$/.test(url.pathname) &&
            url.searchParams.get("query") === value &&
            response.ok()
          );
        };
        for (const [value, fetched] of [
          [needle, true],
          [`${needle} `, true],
          [needle, false],
        ]) {
          const listed =
            fetched && tab !== "canvases" && page.waitForResponse(searched(value));
          await search.fill(value);
          await listed;
          await check(title).waitFor();
        }
        await check(title).click();
        assert.equal(await check(title).getAttribute("aria-checked"), "true");
        let enabled = false;
        for (let i = 0; i < 30 && !enabled; i++) {
          enabled = await insert.isEnabled();
          if (!enabled) await page.waitForTimeout(100);
        }
        if (shots) {
          await insert.hover();
          await page.screenshot({
            path: join(shots, `library-search-${tab}-${locale}.png`),
          });
        }
        assert.equal(
          enabled,
          true,
          `${tab} import stayed disabled: ${await insert.getAttribute("title")}`,
        );
        await insert.click();
        await library.waitFor({ state: "hidden" });
      };
      await searchAndImport("canvases", needle, fixture.sourceTitle);
      await waitForTitles(["existing", `${needle}.png`]);
      await page.waitForTimeout(800);
      await page.screenshot({ path: join(shots, `imported-canvases-${locale}.png`) });
      await searchAndImport("assets", `${needle} asset.png`);
      await waitForTitles(["existing", `${needle}.png`, `${needle} asset.png`]);
      await page.waitForTimeout(800);
      await page.screenshot({ path: join(shots, `imported-assets-${locale}.png`) });
      await searchAndImport("subjects", `${needle} subject`);
      await waitForTitles([
        "existing",
        `${needle}.png`,
        `${needle} asset.png`,
        `${needle} subject`,
      ]);
      await page.waitForTimeout(800);
      await page.screenshot({ path: join(shots, `imported-subjects-${locale}.png`) });
      assert.deepEqual(errors, []);
      results.push({ locale, canvases: true, assets: true, subjects: true });
    } catch (error) {
      await page.screenshot({
        path: `/tmp/opendirector-library-search-${locale}-failure.png`,
      });
      throw error;
    } finally {
      await page.close();
    }
  }
  console.log(JSON.stringify({ passed: true, results }));
} finally {
  await browser.close();
}
