import { chromium } from 'playwright';
const BASE = 'http://localhost:4174';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
const visit = async (path, label, sel='h1') => {
  await page.goto(BASE + '/#' + path, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const h1 = await page.locator(sel).first().textContent().catch(() => null);
  const body = (await page.locator('body').innerText()).slice(0, 200);
  console.log(`${label.padEnd(34)} => ${path.padEnd(28)} | ${(h1||'NO H1').slice(0,60)}`);
  if (!h1) errors.push('MISSING H1 on ' + path + ' body=' + body.replace(/\n/g,' '));
};
await visit('/', 'Home');
await page.screenshot({ path: '/tmp/home.png', fullPage: false });
await visit('/bikes', 'Bike catalogue');
const cards = await page.locator('.bike-card').count();
console.log('bike cards:', cards);
if (cards < 6) errors.push('Too few bike cards: ' + cards);
await page.locator('.filter-panel .check-row').nth(1).click();
await page.waitForTimeout(300);
console.log('filtered cards:', await page.locator('.bike-card').count());
await visit('/bikes/EV-004', 'Bike details');
await visit('/pricing', 'Pricing');
await visit('/hubs', 'Hubs');
await visit('/delivery-partners', 'Delivery partners');

// customer login
await page.goto(BASE + '/#/login', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /^Customer/ }).first().click().catch(()=>{});
await page.locator('.auth-demo button').first().click();
await page.locator('form button[type="submit"]').first().click();
await page.waitForTimeout(1000);
const otpInputs = page.locator('.auth-otp-stage input');
for (let i=0;i<6;i++) await otpInputs.nth(i).fill('123456'[i]);
await page.locator('.auth-otp-stage button[type="submit"]').click();
await page.waitForTimeout(1200);
console.log('after customer login url:', page.url());
if (!page.url().includes('/customer')) errors.push('Customer login failed, at ' + page.url());
await page.screenshot({ path: '/tmp/customer.png', fullPage: false });
const customerRoutes = ['/customer','/customer/browse','/customer/bookings','/customer/active','/customer/history','/customer/tracking','/customer/hubs','/customer/payments','/customer/membership','/customer/offers','/customer/rewards','/customer/kyc','/customer/requests','/customer/complaints','/customer/support','/customer/notifications','/customer/feedback','/customer/profile'];
for (const r of customerRoutes) await page.goto(BASE + '/#' + r, { waitUntil: 'networkidle' }).then(()=>page.waitForTimeout(180));

// logout & delivery login
await page.goto(BASE + '/#/login', { waitUntil: 'networkidle' });
await page.locator('.role-card').nth(1).click();
await page.locator('.auth-demo button').nth(1).click();
await page.locator('form button[type="submit"]').first().click();
await page.waitForTimeout(900);
for (let i=0;i<6;i++) await page.locator('.auth-otp-stage input').nth(i).fill('123456'[i]);
await page.locator('.auth-otp-stage button[type="submit"]').click();
await page.waitForTimeout(1100);
console.log('after delivery login url:', page.url());
if (!page.url().includes('/delivery')) errors.push('Delivery login failed, at ' + page.url());
const deliveryRoutes = ['/delivery','/delivery/tasks','/delivery/pickups','/delivery/returns','/delivery/customers','/delivery/collections','/delivery/inspections','/delivery/performance','/delivery/battery','/delivery/repairs','/delivery/parts','/delivery/complaints','/delivery/reports','/delivery/attendance','/delivery/profile'];
for (const r of deliveryRoutes) await page.goto(BASE + '/#' + r, { waitUntil: 'networkidle' }).then(()=>page.waitForTimeout(160));

// admin login
await page.goto(BASE + '/#/login', { waitUntil: 'networkidle' });
await page.locator('.role-card').nth(2).click();
await page.locator('.auth-demo button').nth(2).click();
await page.locator('form button[type="submit"]').first().click();
await page.waitForTimeout(900);
for (let i=0;i<6;i++) await page.locator('.auth-otp-stage input').nth(i).fill('123456'[i]);
await page.locator('.auth-otp-stage button[type="submit"]').click();
await page.waitForTimeout(1300);
console.log('after admin login url:', page.url());
if (!page.url().includes('/admin')) errors.push('Admin login failed, at ' + page.url());
await page.screenshot({ path: '/tmp/admin.png', fullPage: false });
const adminRoutes = ['/admin','/admin/analytics','/admin/fleet','/admin/bikes','/admin/battery','/admin/hubs','/admin/inspections','/admin/repairs','/admin/inventory','/admin/customers','/admin/delivery','/admin/kyc','/admin/attendance','/admin/reports','/admin/bookings','/admin/payments','/admin/memberships','/admin/offers','/admin/complaints','/admin/requests','/admin/notifications','/admin/settings'];
for (const r of adminRoutes) await page.goto(BASE + '/#' + r, { waitUntil: 'networkidle' }).then(()=>page.waitForTimeout(180));
await page.screenshot({ path: '/tmp/admin-settings.png', fullPage: false });
console.log('\nERRORS (' + errors.length + '):');
errors.slice(0, 30).forEach((e) => console.log(' - ' + e));
await browser.close();
process.exit(errors.length ? 1 : 0);
