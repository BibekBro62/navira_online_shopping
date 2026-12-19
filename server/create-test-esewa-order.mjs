// Temporary: create a PENDING eSewa order via the live API for simulator testing.
const API = 'http://localhost:5000/api/v1';
const jar = {};
async function api(path, { method = 'GET', body } = {}) {
  const headers = { origin: 'http://localhost:5173' };
  let payload;
  if (body !== undefined) { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
  const cookie = Object.entries(jar).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join('; ');
  if (cookie) headers.cookie = cookie;
  const res = await fetch(API + path, { method, headers, body: payload });
  const arr = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  for (const c of arr) {
    const [pair] = c.split(';');
    const i = pair.indexOf('=');
    const k = pair.slice(0, i).trim();
    const v = pair.slice(i + 1).trim();
    if (v) jar[k] = v; else delete jar[k];
  }
  return { status: res.status, json: await res.json().catch(() => null) };
}

for (let attempt = 0; attempt < 20; attempt += 1) {
  try {
    const h = await fetch(`${API}/health`);
    if (h.ok) break;
  } catch { /* wait */ }
  await new Promise((r) => setTimeout(r, 1000));
}

let r = await api('/auth/login', { method: 'POST', body: { email: 'customer@aurelle.com', password: 'Customer@123' } });
console.log('login:', r.status);
r = await api('/products?limit=1');
const shirt = r.json.data.products[0];
r = await api('/orders', {
  method: 'POST',
  body: {
    items: [{ productId: shirt._id, sku: 'SHIRT-M-BLK', quantity: 1 }],
    paymentMethod: 'ESEWA',
    shippingAddress: {
      fullName: 'Demo Customer', phone: '9812345678', province: 'Bagmati', district: 'Kathmandu',
      municipality: 'Kathmandu Metropolitan City', addressLine: 'Durbar Marg 12',
    },
  },
});
console.log('create eSewa order:', r.status, r.json?.data?.order?.orderNumber, r.json?.data?.order?.paymentStatus);
