import { chromium } from "playwright-core";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on("console", m => { if (m.type() === "error") errors.push("console: " + m.text().slice(0, 300)); });
page.on("pageerror", e => errors.push("pageerror: " + String(e).slice(0, 300)));
page.on("requestfailed", r => errors.push("reqfail: " + r.url().slice(0, 120) + " " + (r.failure()?.errorText ?? "")));
await page.goto("https://nur-dostavka.rork.app", { waitUntil: "networkidle", timeout: 30000 });
await page.waitForTimeout(3000);
const boot = await page.evaluate(() => ({
  mounted: !!window.__appMounted,
  rootHtml: (document.getElementById("root")?.innerHTML || "").slice(0, 200),
  bodyText: document.body.innerText.slice(0, 300),
}));
console.log("STATE:", JSON.stringify(boot, null, 2));
console.log("ERRORS:", errors.length ? errors.join("\n") : "none");
await page.screenshot({ path: "/tmp/site-mobile.png" });
await browser.close();
