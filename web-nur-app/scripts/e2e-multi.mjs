// End-to-end check across the TWO sites against the live shared cloud:
// a test sender creates a multi-order on the sender site, a test courier
// takes it on the courier site and delivers every parcel; then cleanup.
// Run from web-nur-app/: node scripts/e2e-multi.mjs [senderUrl] [courierUrl]
import { chromium } from "playwright";

const SENDER = process.argv[2] ?? "https://zm1962lbtcita8zfwyafk-web-nur-app.rork.live";
const COURIER = process.argv[3] ?? "https://zm1962lbtcita8zfwyafk-web-nur-kuryer.rork.live";
const SYNC = "https://mrdvfhicgecaobahxvul.supabase.co/functions/v1/sync";
const KEY = "sb_publishable_h26iYaVvi_dFfMapZxfVuw_f4qUdc0o";
const SENDER_ID = "e2e-web-sender";
const COURIER_ID = "courier-dbfa259c"; // test account "Тест Тестов Тестович"

const sync = async (pushes = []) =>
  (await fetch(SYNC, {
    method: "POST",
    headers: { apikey: KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ lastVersion: 0, pushes }),
  })).json();
const find = (d, c, id) => d.records.find((r) => r.collection === c && r.recordId === id)?.data;
/** Pulls until `pred` holds (pushes from the browser are debounced). */
const waitFor = async (pred, ms = 15000) => {
  const end = Date.now() + ms;
  let d = await sync();
  while (!pred(d) && Date.now() < end) {
    await new Promise((r) => setTimeout(r, 1500));
    d = await sync();
  }
  return d;
};

// Remove leftovers of an interrupted earlier run.
{
  const old = await sync();
  const t0 = Date.now();
  const stale = old.records.filter(
    (r) =>
      !r.data.deleted &&
      ((r.collection === "orders" && String(r.data.fromAddress ?? "").startsWith("E2E")) ||
        (r.collection === "multi_orders" && String(r.data.fromAddress ?? "").startsWith("E2E"))),
  );
  const staleNums = stale.map((r) => String(r.data.number ?? "")).filter(Boolean);
  const staleNotifs = old.records
    .filter((r) => r.collection === "admin_notifications" && !r.data.read && staleNums.some((n) => String(r.data.body ?? "").includes(n)))
    .map((r) => ({ collection: r.collection, recordId: r.recordId, clientUpdatedAt: t0, data: { ...r.data, read: true } }));
  if (staleNotifs.length) await sync(staleNotifs);
  if (stale.length) {
    await sync(stale.map((r) => ({ collection: r.collection, recordId: r.recordId, clientUpdatedAt: t0, data: { ...r.data, deleted: true, status: r.collection === "orders" ? "CANCELLED" : "COMPLETED" } })));
    console.log("removed stale E2E records:", stale.length);
  }
}

await sync([{
  collection: "users", recordId: SENDER_ID, clientUpdatedAt: Date.now() + 5000,
  data: { id: SENDER_ID, role: "SENDER", name: "Веб Тест", phone: "+992000777666", passcode: "", language: "RU" },
}]);
const courierBefore = find(await sync(), "users", COURIER_ID);

const browser = await chromium.launch();
const errors = [];
const open = async (base, key, value) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  await page.goto(base, { waitUntil: "networkidle" });
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [key, value]);
  return page;
};

// ---- Sender site: entry goes straight to the sender login (no role picker) ----
const probe = await (await browser.newContext()).newPage();
await probe.goto(SENDER, { waitUntil: "networkidle" });
console.log("0a. sender site opens at:", new URL(probe.url()).pathname, "| has courier button:", (await probe.content()).includes("Я курьер"));
await probe.goto(COURIER, { waitUntil: "networkidle" });
console.log("0b. courier site opens at:", new URL(probe.url()).pathname);

const s = await open(SENDER, "nur.session.sender", { userId: SENDER_ID, phone: "+992000777666", at: Date.now() });
await s.goto(`${SENDER}/sender/new-multi`, { waitUntil: "networkidle" });
await s.getByPlaceholder("Магазин, офис, склад…").fill("E2E Мульти: ТЦ Корвон");
const addrs = s.getByPlaceholder("Улица, дом, квартира");
await addrs.nth(0).fill("E2E адрес 1");
await addrs.nth(1).fill("E2E адрес 2");
const phones = s.locator("input[inputmode=numeric]");
await phones.nth(1).fill("901112233");
await phones.nth(2).fill("902223344");
await s.getByPlaceholder("Документы, коробка…").nth(0).fill("Пакет");
await s.getByRole("button", { name: /Создать мульти-заказ/ }).click();
await s.waitForURL(/\/sender\/multi\//, { timeout: 10000 });
const multiId = s.url().split("/").pop();
await s.waitForTimeout(1500);
await s.screenshot({ path: "/tmp/e2e-multi-sender.png" });
let d = await waitFor((x) => Boolean(find(x, "multi_orders", multiId)));
const multi = find(d, "multi_orders", multiId);
console.log("1. multi in cloud:", multi?.number, multi?.status, "sub-orders:", multi?.orderIds?.length);

// ---- Courier site: sees it, takes it, delivers both ----
const c = await open(COURIER, "nur.session.courier", { userId: COURIER_ID, phone: "+992900999888", at: Date.now() });
await c.goto(`${COURIER}/courier/orders`, { waitUntil: "networkidle" });
await c.waitForFunction(
  (num) => document.body.innerText.includes(num),
  multi?.number ?? "???",
  { timeout: 15000 },
).catch(() => undefined);
console.log("2. courier orders tab lists multi:", (await c.content()).includes(multi?.number ?? "???"));
await c.screenshot({ path: "/tmp/e2e-multi-courier-home.png" });
await c.goto(`${COURIER}/courier/multi/${multiId}`, { waitUntil: "networkidle" });
await c.waitForTimeout(1500);
await c.getByRole("button", { name: /Взять весь заказ/ }).click();
await c.waitForURL(/\/courier\/active/, { timeout: 10000 });
d = await waitFor((x) => find(x, "multi_orders", multiId)?.status === "IN_PROGRESS");
console.log("3. after take:", find(d, "multi_orders", multiId)?.status, multi.orderIds.map((id) => find(d, "orders", id)?.status).join(","));

for (const oid of multi.orderIds) {
  await c.goto(`${COURIER}/courier/order/${oid}`, { waitUntil: "networkidle" });
  await c.waitForTimeout(1500);
  await c.getByRole("button", { name: "Я на месте" }).click();
  await c.waitForTimeout(2000);
  await c.getByRole("button", { name: "Завершить заказ" }).click();
  await c.waitForTimeout(2500);
}
d = await waitFor((x) => find(x, "multi_orders", multiId)?.status === "COMPLETED");
const final = find(d, "multi_orders", multiId);
console.log("4. final multi:", final?.status, "| subs:", multi.orderIds.map((id) => find(d, "orders", id)?.status).join(","));
const courierAfter = find(d, "users", COURIER_ID);
console.log("5. courier balance:", courierBefore?.balance, "→", courierAfter?.balance);

for (const path of ["/courier/stats", "/courier/archive", "/courier/invite"]) {
  await c.goto(`${COURIER}${path}`, { waitUntil: "networkidle" });
  await c.waitForTimeout(1200);
  await c.screenshot({ path: `/tmp/e2e${path.replace(/\//g, "-")}.png` });
}
console.log("6. archive shows orders:", (await (async () => {
  await c.goto(`${COURIER}/courier/archive`, { waitUntil: "networkidle" });
  await c.waitForTimeout(1200);
  const html = await c.content();
  return multi.orderIds.every((id) => html.includes(find(d, "orders", id)?.number ?? "???"));
})()));

// ---- Cleanup ----
const t = Date.now() + 1000;
const pushes = [
  { collection: "multi_orders", recordId: multiId, clientUpdatedAt: t, data: { ...final, deleted: true, status: "COMPLETED" } },
  { collection: "users", recordId: SENDER_ID, clientUpdatedAt: t, data: { deleted: true } },
  { collection: "users", recordId: COURIER_ID, clientUpdatedAt: t, data: { ...courierAfter, balance: courierBefore?.balance ?? 0 } },
  ...multi.orderIds.map((id) => ({ collection: "orders", recordId: id, clientUpdatedAt: t, data: { ...find(d, "orders", id), deleted: true } })),
];
const nums = multi.orderIds.map((id) => find(d, "orders", id)?.number);
d.records
  .filter((r) => r.collection === "transactions" && r.data.courierId === COURIER_ID && nums.some((n) => r.data.description?.includes(n)))
  .forEach((r) => pushes.push({ collection: "transactions", recordId: r.recordId, clientUpdatedAt: t, data: { ...r.data, amount: 0, description: "E2E тест (отменено)" } }));
d.records
  .filter((r) => r.collection === "admin_notifications" && [multi.number, ...nums].some((n) => String(r.data.body ?? "").includes(n)))
  .forEach((r) => pushes.push({ collection: "admin_notifications", recordId: r.recordId, clientUpdatedAt: t, data: { ...r.data, read: true } }));
await sync(pushes);
console.log("cleanup done; page errors:", errors.length ? errors : "none");
await browser.close();
