// End-to-end check of the web app against the LIVE shared cloud:
// a test sender creates an order in the browser, a test courier takes it and
// delivers it, then everything is verified in the cloud and cleaned up.
// Run from web-nur-app/: node scripts/e2e-web.mjs <previewUrl>
import { chromium } from "playwright";

const BASE = process.argv[2] ?? "https://zm1962lbtcita8zfwyafk-web-nur-app.rork.live";
const SYNC = "https://mrdvfhicgecaobahxvul.supabase.co/functions/v1/sync";
const AUTH = "https://mrdvfhicgecaobahxvul.supabase.co/functions/v1/courier-auth";
const KEY = "sb_publishable_h26iYaVvi_dFfMapZxfVuw_f4qUdc0o";
const SENDER_ID = "e2e-web-sender";
const COURIER_ID = "courier-dbfa259c"; // "Тест Тестов Тестович", test account

async function sync(pushes = []) {
  const r = await fetch(SYNC, {
    method: "POST",
    headers: { apikey: KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ lastVersion: 0, pushes }),
  });
  return r.json();
}
const find = (d, c, id) => d.records.find((r) => r.collection === c && r.recordId === id)?.data;
const authProbe = async () =>
  (await fetch(AUTH, {
    method: "POST",
    headers: { apikey: KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ action: "login", phone: "+992900999888", password: "000001" }),
  }).then((r) => r.json())).error;

console.log("password state before:", await authProbe());

const now = Date.now();
await sync([{
  collection: "users", recordId: SENDER_ID, clientUpdatedAt: now,
  data: { id: SENDER_ID, role: "SENDER", name: "Веб Тест", phone: "+992000777666", passcode: "", language: "RU" },
}]);
const before = await sync();
const courierBefore = find(before, "users", COURIER_ID);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));

await page.goto(BASE, { waitUntil: "networkidle" });
await page.evaluate(([s, c]) => {
  localStorage.setItem("nur.session.sender", JSON.stringify({ userId: s, phone: "+992000777666", at: Date.now() }));
  localStorage.setItem("nur.session.courier", JSON.stringify({ userId: c, phone: "+992900999888", at: Date.now() }));
}, [SENDER_ID, COURIER_ID]);

// ---- Sender creates an order ----
await page.goto(`${BASE}/sender/new`, { waitUntil: "networkidle" });
await page.getByPlaceholder("Улица, дом, ориентир").fill("E2E ул. Рудаки 1");
await page.getByPlaceholder("Улица, дом, квартира").fill("E2E пр. Сомони 2");
await page.getByPlaceholder("Документы, коробка, пакет…").fill("Тест-документы");
await page.locator("input[inputmode=numeric]").nth(1).fill("901112233");
await page.getByRole("button", { name: /Заказать за/ }).click();
await page.waitForURL(/\/sender\/order\//, { timeout: 10000 });
const orderId = page.url().split("/").pop();
await page.waitForTimeout(3000);
await page.screenshot({ path: "/tmp/e2e-sender-order.png" });
let d = await sync();
let order = find(d, "orders", orderId);
console.log("1. order in cloud:", order?.number, order?.status, order?.senderName);

// ---- Courier takes and delivers it ----
await page.goto(`${BASE}/courier/order/${orderId}`, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
await page.getByRole("button", { name: /Взять заказ/ }).click();
await page.waitForTimeout(3000);
d = await sync();
console.log("2. after take:", find(d, "orders", orderId)?.status, find(d, "orders", orderId)?.courierName);
for (const label of ["Иду за посылкой", "Посылка у меня — в путь", "Завершить заказ"]) {
  await page.getByRole("button", { name: label }).click();
  await page.waitForTimeout(2500);
}
await page.screenshot({ path: "/tmp/e2e-courier-done.png" });
await page.waitForTimeout(2500);
d = await sync();
order = find(d, "orders", orderId);
const courierAfter = find(d, "users", COURIER_ID);
const hist = d.records.filter((r) => r.collection === "order_history" && r.data.orderId === orderId).map((r) => r.data.actionKey);
console.log("3. final status:", order?.status, "| history:", hist.join(", "));
console.log("4. courier balance:", courierBefore?.balance, "→", courierAfter?.balance);
console.log("5. password state after:", await authProbe());

// ---- Sender sees it as delivered ----
await page.goto(`${BASE}/sender/history`, { waitUntil: "networkidle" });
await page.waitForTimeout(2000);
await page.screenshot({ path: "/tmp/e2e-sender-history.png" });
console.log("6. sender history shows order:", (await page.content()).includes(order?.number ?? "???"));

// ---- Cleanup: hide test order, restore courier balance, tombstone test sender ----
const t = Date.now() + 1000;
const pushes = [
  { collection: "orders", recordId: orderId, clientUpdatedAt: t, data: { ...order, deleted: true } },
  { collection: "users", recordId: SENDER_ID, clientUpdatedAt: t, data: { deleted: true } },
  { collection: "users", recordId: COURIER_ID, clientUpdatedAt: t, data: { ...courierAfter, balance: courierBefore?.balance ?? 0 } },
];
d.records
  .filter((r) => r.collection === "transactions" && r.data.description?.includes(order?.number) && r.data.courierId === COURIER_ID)
  .forEach((r) => pushes.push({ collection: "transactions", recordId: r.recordId, clientUpdatedAt: t, data: { ...r.data, amount: 0, description: "E2E тест (отменено)" } }));
d.records
  .filter((r) => r.collection === "admin_notifications" && String(r.data.body ?? "").includes(order?.number ?? "???"))
  .forEach((r) => pushes.push({ collection: "admin_notifications", recordId: r.recordId, clientUpdatedAt: t, data: { ...r.data, read: true } }));
await sync(pushes);
console.log("cleanup done; page errors:", errors.length ? errors : "none");
await browser.close();
