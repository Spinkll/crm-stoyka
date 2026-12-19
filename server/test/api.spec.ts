/**
 * Интеграционные тесты API: настоящее приложение, SQLite в памяти, запросы через supertest.
 * Проверяют деньги (скидки, бонусы, возвраты, смены), абонементы, изоляцию заведений и переводы ошибок.
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/setup-app';
import { addDays, localNow } from '../src/common/time';

let app: INestApplication;
let http: any;

type Session = { token: string; business: any };

async function register(type: string, email: string, extra: object = {}): Promise<Session> {
  const res = await request(http)
    .post('/api/auth/register')
    .send({ businessName: `Test ${type}`, type, ownerName: 'Owner', email, password: 'secret1', locale: 'uk', ...extra })
    .expect(201);
  return { token: res.body.token, business: res.body.business };
}

/** Запрос от имени заведения */
const as = (s: Session, lang = 'uk') => ({
  get: (url: string) => request(http).get(url).set('Authorization', `Bearer ${s.token}`).set('Accept-Language', lang),
  post: (url: string, body: object = {}) =>
    request(http).post(url).set('Authorization', `Bearer ${s.token}`).set('Accept-Language', lang).send(body),
  patch: (url: string, body: object = {}) =>
    request(http).patch(url).set('Authorization', `Bearer ${s.token}`).set('Accept-Language', lang).send(body),
  del: (url: string) => request(http).delete(url).set('Authorization', `Bearer ${s.token}`).set('Accept-Language', lang),
});

async function catalog(s: Session) {
  return (await as(s).get('/api/catalog').expect(200)).body.items as any[];
}

beforeAll(async () => {
  const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(mod.createNestApplication());
  await app.init();
  http = app.getHttpServer();
});

afterAll(async () => {
  await app.close();
});

describe('первичная настройка и вход', () => {
  it('до регистрации система просит пройти мастер', async () => {
    const res = await request(http).get('/api/setup/status').expect(200);
    expect(res.body.needsSetup).toBe(true);
  });

  it('после регистрации мастер больше не нужен, ошибки входа переведены', async () => {
    await register('barbershop', 'owner1@test.ua');
    expect((await request(http).get('/api/setup/status')).body.needsSetup).toBe(false);
    const res = await request(http).post('/api/auth/login').set('Accept-Language', 'uk').send({ email: 'owner1@test.ua', password: 'wrong!' }).expect(401);
    expect(res.body.message).toBe('Невірний email або пароль');
  });

  it('валидация говорит на языке интерфейса', async () => {
    const res = await request(http)
      .post('/api/auth/register')
      .set('Accept-Language', 'en')
      .send({ businessName: 'X Y', type: 'cafe', ownerName: 'Ann', email: 'not-an-email', password: 'secret1' })
      .expect(400);
    expect(res.body.message).toBe('Enter a valid email');
  });

  it('без токена — 401', async () => {
    await request(http).get('/api/clients').expect(401);
  });
});

describe('чеки, скидки, бонусы, остатки, возврат', () => {
  let s: Session;
  let product: any;
  let client: any;

  beforeAll(async () => {
    s = await register('barbershop', 'shop@test.ua');
    product = (await catalog(s)).find((i) => i.kind === 'product' && i.stock !== null);
    client = (await as(s).post('/api/clients', { name: 'Петро', phone: '0671112233', discountPercent: 10 }).expect(201)).body;
  });

  it('цена берётся из каталога, а не из запроса', async () => {
    const res = await as(s)
      .post('/api/orders', { items: [{ itemId: product.id, qty: 1, price: 1 }], pay: { method: 'card' } })
      .expect(201);
    expect(res.body.subtotal).toBe(product.price);
  });

  it('персональная скидка, бонусы, статистика клиента и склад', async () => {
    const res = await as(s)
      .post('/api/orders', { items: [{ itemId: product.id, qty: 2 }], clientId: client.id, pay: { method: 'cash' } })
      .expect(201);
    const subtotal = product.price * 2;
    const discount = Math.round(subtotal * 0.1);
    expect(res.body.discount).toBe(discount);
    expect(res.body.total).toBe(subtotal - discount);
    expect(res.body.bonusEarned).toBe(Math.floor(((subtotal - discount) * 5) / 100));

    const c = (await as(s).get(`/api/clients/${client.id}`)).body.client;
    expect(c.visits).toBe(1);
    expect(c.totalSpent).toBe(subtotal - discount);
    expect(c.bonusBalance).toBe(res.body.bonusEarned);

    const after = (await catalog(s)).find((i) => i.id === product.id);
    expect(after.stock).toBe(product.stock - 3); // 1 из прошлого теста + 2
  });

  it('бонусами можно оплатить не больше 30% и не больше баланса', async () => {
    const before = (await as(s).get(`/api/clients/${client.id}`)).body.client.bonusBalance;
    const res = await as(s)
      .post('/api/orders', { items: [{ itemId: product.id, qty: 1 }], clientId: client.id, pay: { method: 'card', bonusUsed: 10_000_000 } })
      .expect(201);
    const afterDiscount = res.body.subtotal - res.body.discount;
    expect(res.body.bonusUsed).toBe(Math.min(before, Math.floor(afterDiscount * 0.3)));
  });

  it('возврат откатывает статистику клиента, бонусы и склад', async () => {
    const c0 = (await as(s).get(`/api/clients/${client.id}`)).body.client;
    const stock0 = (await catalog(s)).find((i) => i.id === product.id).stock;
    const order = (await as(s).post('/api/orders', { items: [{ itemId: product.id, qty: 1 }], clientId: client.id, pay: { method: 'cash' } })).body;
    await as(s).post(`/api/orders/${order.id}/refund`).expect(201);
    const c1 = (await as(s).get(`/api/clients/${client.id}`)).body.client;
    expect(c1.visits).toBe(c0.visits);
    expect(c1.totalSpent).toBe(c0.totalSpent);
    expect(c1.bonusBalance).toBe(c0.bonusBalance);
    expect((await catalog(s)).find((i) => i.id === product.id).stock).toBe(stock0);
  });

  it('данные другого заведения недоступны', async () => {
    const other = await register('cafe', 'other@test.ua');
    await as(other).get(`/api/clients/${client.id}`).expect(404);
    await as(other).post('/api/orders', { items: [{ itemId: product.id, qty: 1 }] }).expect(400);
  });
});

describe('записи и онлайн-запись', () => {
  let s: Session;
  let staffId: number;
  let service: any;
  const date = addDays(localNow('Europe/Kyiv').date, 2);

  beforeAll(async () => {
    s = await register('barbershop', 'appt@test.ua');
    staffId = (await as(s).post('/api/staff', { name: 'Майстер', bookable: true }).expect(201)).body.id;
    service = (await catalog(s)).find((i) => i.kind === 'service');
  });

  it('нельзя записать двоих на одно время к одному мастеру', async () => {
    await as(s).post('/api/appointments', { staffId, serviceId: service.id, date, start: 12 * 60 }).expect(201);
    const res = await as(s).post('/api/appointments', { staffId, serviceId: service.id, date, start: 12 * 60 + 15 }).expect(400);
    expect(res.body.message).toBe('У майстра вже є запис на 12:00 — оберіть інший час');
  });

  it('онлайн-запись не предлагает занятое время и учитывает личный график', async () => {
    const slug = s.business.slug;
    const slots = (await request(http).get(`/api/public/${slug}/slots?serviceId=${service.id}&date=${date}&staffId=${staffId}`)).body as number[];
    expect(slots).not.toContain(12 * 60);
    const week = Array.from({ length: 7 }, () => ({ open: '15:00', close: '18:00', off: false }));
    await as(s).patch(`/api/staff/${staffId}`, { schedule: week }).expect(200);
    const narrowed = (await request(http).get(`/api/public/${slug}/slots?serviceId=${service.id}&date=${date}&staffId=${staffId}`)).body as number[];
    expect(Math.min(...narrowed)).toBe(15 * 60);
    expect(Math.max(...narrowed) + service.duration).toBeLessThanOrEqual(18 * 60);
  });
});

describe('спортзал: абонементы и посещения', () => {
  let s: Session;
  let plan12: any;
  let anna: any;
  let ivan: any;

  beforeAll(async () => {
    s = await register('gym', 'gym@test.ua');
    plan12 = (await catalog(s)).find((i) => i.kind === 'membership' && i.visits === 12);
    anna = (await as(s).post('/api/clients', { name: 'Анна', phone: '0670000001' })).body;
    ivan = (await as(s).post('/api/clients', { name: 'Іван', phone: '0670000002' })).body;
  });

  it('абонемент нельзя продать без клиента', async () => {
    const res = await as(s).post('/api/orders', { items: [{ itemId: plan12.id, qty: 1 }], pay: { method: 'cash' } }).expect(400);
    expect(res.body.message).toBe('Абонемент продається лише клієнту — оберіть клієнта');
  });

  it('без абонемента вход не отмечается', async () => {
    const res = await as(s).post('/api/visits', { clientId: anna.id }).expect(400);
    expect(res.body.code).toBe('none');
  });

  it('продажа, вход, повторный вход, отмена отметки', async () => {
    await as(s).post('/api/memberships/sell', { clientId: anna.id, itemId: plan12.id, method: 'card' }).expect(201);
    const first = (await as(s).post('/api/visits', { clientId: anna.id }).expect(201)).body;
    expect(first.membership.visitsLeft).toBe(11);
    const again = await as(s).post('/api/visits', { clientId: anna.id }).expect(400);
    expect(again.body.code).toBe('already');
    await as(s).post('/api/visits', { clientId: anna.id, force: true }).expect(201);
    const today = (await as(s).get('/api/visits')).body;
    await as(s).del(`/api/visits/${today[0].id}`).expect(200);
    const ms = (await as(s).get(`/api/memberships?clientId=${anna.id}`)).body[0];
    expect(ms.visitsLeft).toBe(11);
  });

  it('заморозка в пределах лимита сдвигает срок, разморозка возвращает дни', async () => {
    await as(s).post('/api/memberships/sell', { clientId: ivan.id, itemId: plan12.id, method: 'cash' }).expect(201);
    const m = (await as(s).get(`/api/memberships?clientId=${ivan.id}`)).body[0];
    await as(s).post(`/api/memberships/${m.id}/freeze`, { days: plan12.freezeDays + 1 }).expect(400);
    const frozen = (await as(s).post(`/api/memberships/${m.id}/freeze`, { days: 3 }).expect(201)).body;
    expect(frozen.state).toBe('frozen');
    expect(frozen.endDate).toBe(addDays(m.endDate, 3));
    const blocked = await as(s).post('/api/visits', { clientId: ivan.id }).expect(400);
    expect(blocked.body.code).toBe('frozen');
    const back = (await as(s).post(`/api/memberships/${m.id}/unfreeze`).expect(201)).body;
    expect(back.state).toBe('active');
    expect(back.endDate).toBe(m.endDate);
    expect(back.freezeDaysLeft).toBe(m.freezeDaysLeft);
  });

  it('продление начинается после окончания текущего, возврат отменяет абонемент', async () => {
    const current = (await as(s).get(`/api/memberships?clientId=${ivan.id}`)).body[0];
    const order = (
      await as(s).post('/api/memberships/sell', { clientId: ivan.id, itemId: plan12.id, method: 'cash', startDate: addDays(current.endDate, 1) }).expect(201)
    ).body;
    const list = (await as(s).get(`/api/memberships?clientId=${ivan.id}`)).body;
    const next = list.find((x: any) => x.orderId === order.id);
    expect(next.state).toBe('scheduled');
    await as(s).post(`/api/orders/${order.id}/refund`).expect(201);
    const after = (await as(s).get(`/api/memberships?clientId=${ivan.id}`)).body.find((x: any) => x.orderId === order.id);
    expect(after.state).toBe('cancelled');
  });

  it('групповое занятие: лимит мест, двойная запись, отметка списывает занятие', async () => {
    const today = localNow('Europe/Kyiv').date;
    const [session] = (await as(s).post('/api/classes', { name: 'Йога', date: today, start: 23 * 60, capacity: 1 }).expect(201)).body;
    const withAnna = (await as(s).post(`/api/classes/${session.id}/bookings`, { clientId: anna.id }).expect(201)).body;
    await as(s).post(`/api/classes/${session.id}/bookings`, { clientId: anna.id }).expect(400);
    await as(s).post(`/api/classes/${session.id}/bookings`, { clientId: ivan.id }).expect(400);
    // Анна уже была сегодня — повторного списания нет
    const before = (await as(s).get(`/api/memberships?clientId=${anna.id}`)).body[0].visitsLeft;
    await as(s).patch(`/api/classes/bookings/${withAnna.bookings[0].id}`, { status: 'attended' }).expect(200);
    expect((await as(s).get(`/api/memberships?clientId=${anna.id}`)).body[0].visitsLeft).toBe(before);
  });
});

describe('онлайн-запись на групповые занятия', () => {
  it('клиент записывается сам, лимит мест и повторная запись проверяются', async () => {
    const s = await register('gym', 'public-classes@test.ua');
    const tomorrow = addDays(localNow('Europe/Kyiv').date, 1);
    const [session] = (await as(s).post('/api/classes', { name: 'Кросфіт', date: tomorrow, start: 18 * 60, capacity: 1 }).expect(201)).body;
    const list = (await request(http).get(`/api/public/${s.business.slug}/classes`).expect(200)).body;
    expect(list.find((c: any) => c.id === session.id).free).toBe(1);
    await request(http).post(`/api/public/${s.business.slug}/classes/${session.id}/book`).send({ name: 'Олена', phone: '0931112233' }).expect(201);
    const dup = await request(http).post(`/api/public/${s.business.slug}/classes/${session.id}/book`).set('Accept-Language', 'uk').send({ name: 'Олена', phone: '+38 093 111 22 33' }).expect(400);
    expect(dup.body.message).toBe('Ви вже записані на це заняття');
    await request(http).post(`/api/public/${s.business.slug}/classes/${session.id}/book`).send({ name: 'Ігор', phone: '0931112244' }).expect(400);
    const clients = (await as(s).get('/api/clients?q=Олена')).body.items;
    expect(clients[0].source).toBe('online');
  });
});

describe('кассовая смена', () => {
  it('считает, сколько должно быть в кассе, и расхождение', async () => {
    const s = await register('coffee', 'shift@test.ua');
    const product = (await catalog(s)).find((i) => i.kind === 'product' && i.stock === null);
    await as(s).post('/api/shifts/open', { openingCash: 50000 }).expect(201);
    await as(s).post('/api/shifts/open', { openingCash: 1 }).expect(400);
    await as(s).post('/api/orders', { items: [{ itemId: product.id, qty: 2 }], type: 'takeaway', pay: { method: 'cash' } }).expect(201);
    await as(s).post('/api/orders', { items: [{ itemId: product.id, qty: 1 }], type: 'takeaway', pay: { method: 'card' } }).expect(201);
    await as(s).post('/api/shifts/cash', { type: 'out', amount: 20000 }).expect(201);
    await as(s).post('/api/shifts/cash', { type: 'in', amount: 5000 }).expect(201);
    await as(s).post('/api/expenses', { date: localNow('Europe/Kyiv').date, category: 'supplies', amount: 3000, method: 'cash' }).expect(201);
    const cur = (await as(s).get('/api/shifts/current')).body;
    const expected = 50000 + product.price * 2 + 5000 - 20000 - 3000;
    expect(cur.totals.expectedCash).toBe(expected);
    expect(cur.totals.card).toBe(product.price);
    const closed = (await as(s).post('/api/shifts/close', { closingCash: expected - 300 }).expect(201)).body;
    expect(closed.summary.difference).toBe(-300);
    await as(s).post('/api/shifts/cash', { type: 'in', amount: 1 }).expect(400);
  });
});

describe('отчёт о прибыли', () => {
  it('выручка − себестоимость − расходы = прибыль', async () => {
    const s = await register('cafe', 'profit@test.ua');
    const item = (await catalog(s)).find((i) => i.kind === 'product' && i.cost > 0);
    const today = localNow('Europe/Kyiv').date;
    await as(s).post('/api/orders', { items: [{ itemId: item.id, qty: 3 }], type: 'takeaway', pay: { method: 'card' } }).expect(201);
    await as(s).post('/api/expenses', { date: today, category: 'rent', amount: 10000 }).expect(201);
    const p = (await as(s).get(`/api/reports/summary?from=${today}&to=${today}`)).body.profit;
    expect(p.revenue).toBe(item.price * 3);
    expect(p.cogs).toBe(item.cost * 3);
    expect(p.profit).toBe(item.price * 3 - item.cost * 3 - 10000);
  });
});

describe('журнал действий', () => {
  let s: Session;
  let admin: Session;
  let adminId: number;
  const today = () => localNow('Europe/Kyiv').date;
  const log = async (q = '') => (await as(s).get(`/api/audit?from=${today()}&to=${today()}${q}`).expect(200)).body as any[];

  beforeAll(async () => {
    s = await register('gym', 'audit@test.ua');
    const staff = await as(s).post('/api/staff', { name: 'Олена', role: 'admin', email: 'olena@test.ua', password: 'secret1' }).expect(201);
    adminId = staff.body.id;
    const res = await request(http).post('/api/auth/login').send({ email: 'olena@test.ua', password: 'secret1' }).expect(201);
    admin = { token: res.body.token, business: res.body.business };
  });

  it('возврат, ручная скидка и удаление клиента записываются от имени того, кто их сделал', async () => {
    const product = (await catalog(admin)).find((i) => i.kind === 'product');
    const client = (await as(admin).post('/api/clients', { name: 'Марта', phone: '0505550011' }).expect(201)).body;
    const order = (
      await as(admin)
        .post('/api/orders', { items: [{ itemId: product.id, qty: 1 }], clientId: client.id, discountPercent: 50, pay: { method: 'cash' } })
        .expect(201)
    ).body;
    await as(admin).post(`/api/orders/${order.id}/refund`).expect(201);
    await as(admin).del(`/api/clients/${client.id}`).expect(200);

    const entries = await log();
    const refund = entries.find((e) => e.action === 'order.refund');
    expect(refund).toMatchObject({ important: true, userId: adminId, entityId: order.id });
    expect(refund.details).toMatchObject({ number: order.number, sum: order.total, client: 'Марта' });
    expect(refund.user.name).toBe('Олена');
    expect(entries.find((e) => e.action === 'order.discount').details).toMatchObject({ pct: 50, sum: order.discount });
    expect(entries.find((e) => e.action === 'client.delete').details.client).toBe('Марта');
    expect(entries.some((e) => e.action === 'auth.login' && e.userId === adminId)).toBe(true);
  });

  it('персональная скидка клиента не считается ручной', async () => {
    const product = (await catalog(s)).find((i) => i.kind === 'product');
    const vip = (await as(s).post('/api/clients', { name: 'VIP', phone: '0505550012', discountPercent: 10 }).expect(201)).body;
    const before = (await log()).filter((e) => e.action === 'order.discount').length;
    await as(s).post('/api/orders', { items: [{ itemId: product.id, qty: 1 }], clientId: vip.id, pay: { method: 'card' } }).expect(201);
    await as(s).post('/api/orders', { items: [{ itemId: product.id, qty: 1 }], clientId: vip.id, discountPercent: 10, pay: { method: 'card' } }).expect(201);
    expect((await log()).filter((e) => e.action === 'order.discount').length).toBe(before);
  });

  it('абонемент: отмена, правка срока, вход в обход правил и отмена отметки', async () => {
    const plan = (await catalog(s)).find((i) => i.kind === 'membership' && i.visits === 12);
    const c = (await as(s).post('/api/clients', { name: 'Тарас', phone: '0505550013' }).expect(201)).body;
    await as(admin).post('/api/visits', { clientId: c.id, force: true }).expect(201);
    await as(admin).post('/api/memberships/sell', { clientId: c.id, itemId: plan.id, method: 'cash' }).expect(201);
    const m = (await as(s).get(`/api/memberships?clientId=${c.id}`)).body[0];
    await as(admin).patch(`/api/memberships/${m.id}`, { endDate: addDays(m.endDate, 30) }).expect(200);
    const visits = (await as(s).get('/api/visits')).body;
    await as(admin).del(`/api/visits/${visits[0].id}`).expect(200);
    await as(admin).post(`/api/memberships/${m.id}/cancel`).expect(201);

    const entries = await log();
    expect(entries.find((e) => e.action === 'visit.force').details).toMatchObject({ client: 'Тарас', reason: 'none' });
    expect(entries.find((e) => e.action === 'membership.update').details).toMatchObject({ fromEnd: m.endDate, toEnd: addDays(m.endDate, 30) });
    expect(entries.find((e) => e.action === 'visit.undo').details.client).toBe('Тарас');
    expect(entries.find((e) => e.action === 'membership.cancel')).toMatchObject({ important: true, userId: adminId });
  });

  it('смена с расхождением — важное событие, без расхождения — обычное', async () => {
    // смена считает продажи с точностью до секунды: даём пройти секунде после продажи абонемента выше
    await new Promise((r) => setTimeout(r, 1100));
    await as(admin).post('/api/shifts/open', { openingCash: 1000 }).expect(201);
    await as(admin).post('/api/shifts/close', { closingCash: 1000 }).expect(201);
    await as(admin).post('/api/shifts/open', { openingCash: 1000 }).expect(201);
    await as(admin).post('/api/shifts/cash', { type: 'out', amount: 400 }).expect(201);
    await as(admin).post('/api/shifts/close', { closingCash: 500 }).expect(201);
    const closes = (await log()).filter((e) => e.action === 'shift.close');
    expect(closes.map((e) => e.important)).toEqual([true, false]);
    expect(closes[0].details).toMatchObject({ expected: 600, counted: 500, diff: -100 });
  });

  it('смена цены и попытка входа с неверным паролем видны владельцу', async () => {
    const item = (await catalog(s))[0];
    await as(admin).patch(`/api/catalog/items/${item.id}`, { price: item.price + 5000 }).expect(200);
    await request(http).post('/api/auth/login').send({ email: 'olena@test.ua', password: 'wrong-one' }).expect(401);
    const entries = await log();
    expect(entries.find((e) => e.action === 'item.price').details).toMatchObject({ old: item.price, new: item.price + 5000 });
    expect(entries.some((e) => e.action === 'auth.failed' && e.userId === adminId)).toBe(true);
  });

  it('фильтры по сотруднику и важности, «важное сегодня» на главном', async () => {
    const mine = await log(`&userId=${adminId}`);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((e) => e.userId === adminId)).toBe(true);
    const important = await log('&important=1');
    expect(important.every((e) => e.important)).toBe(true);
    const dash = (await as(s).get('/api/reports/dashboard').expect(200)).body;
    expect(dash.audit.count).toBe(important.length);
    expect((await as(admin).get('/api/reports/dashboard').expect(200)).body.audit).toBeNull();
  });

  it('журнал видит только владелец, удалить или изменить записи нельзя', async () => {
    await as(admin).get(`/api/audit?from=${today()}&to=${today()}`).expect(403);
    const [first] = await log();
    await as(s).del(`/api/audit/${first.id}`).expect(404);
    await as(s).patch(`/api/audit/${first.id}`, { important: false }).expect(404);
  });

  it('журнал одного заведения не виден другому', async () => {
    const other = await register('cafe', 'audit-other@test.ua');
    const entries = (await as(other).get(`/api/audit?from=${today()}&to=${today()}`).expect(200)).body;
    expect(entries.every((e: any) => e.businessId === other.business.id)).toBe(true);
    expect(entries.some((e: any) => e.user?.name === 'Олена')).toBe(false);
  });
});
