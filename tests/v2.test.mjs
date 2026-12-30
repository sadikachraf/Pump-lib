import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { prepareOrder } from '../api/order.js';

const html = fs.readFileSync(new URL('../v2.html', import.meta.url), 'utf8');

test('v2 keeps the same pixels, Google tag and conversion label as the main page', () => {
  assert.equal((html.match(/googletagmanager\.com\/gtag\/js/g) || []).length, 1);
  for (const pixel of ['778731385018899', '1298885441635850', '1000479556408931', '1880752159918403']) {
    assert.match(html, new RegExp(`fbq\\('init','${pixel}'\\)`));
  }
  assert.match(html, /AW-17684707346\/zU8ACJ-ZoZodEJLw3PBB/);
});

test('v2 shows the prices the server charges', () => {
  const base = { idempotency_key: 'v2-test-key-1234567890', name: 'T', phone: '0912345678', city: 'طرابلس', area: 'x', upsell_price: 204 };
  const pkgs = Object.fromEntries([...html.matchAll(/(\d):\{sku:'AS41600',price:(\d+),quantity:(\d)\}/g)].map(m => [m[1], [Number(m[2]), Number(m[3])]]));
  for (const id of [1, 2, 3]) {
    const order = prepareOrder({ ...base, package_id: id });
    assert.deepEqual(pkgs[id], [order.orderTotal, order.quantity]);
    assert.ok(html.includes(`${order.orderTotal} د.ل</div></label>`));
  }
  assert.equal(prepareOrder({ ...base, package_id: 1, upsell: true }).orderTotal, 499);
  assert.match(html, /const UPSELL_PRICE=204;/);
});

test('v2 fires purchase only after the server confirms the order', () => {
  const f = html.slice(html.indexOf('async function finalizeOrder'));
  assert.ok(f.indexOf('await postOrder(payload)') < f.indexOf('firePurchase('));
});

test('v2 reports the purchase when the order is sent by leaving during the second-pump offer', () => {
  const f = html.slice(html.indexOf("addEventListener('pagehide'"));
  assert.ok(f.indexOf('navigator.sendBeacon(ORDER_URL') < f.indexOf('purchaseOnLeave('));
  const listed = html.match(/META_PIXELS=\[([^\]]+)\]/)[1].match(/\d+/g);
  const loaded = [...html.matchAll(/fbq\('init','(\d+)'\)/g)].map(m => m[1]);
  assert.deepEqual(listed, loaded);
});
