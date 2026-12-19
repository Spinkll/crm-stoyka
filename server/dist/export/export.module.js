"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExportModule = exports.ExportController = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("typeorm");
const typeorm_2 = require("typeorm");
const entities_1 = require("../entities");
const auth_1 = require("../common/auth");
const time_1 = require("../common/time");
const i18n_1 = require("../common/i18n");
const memberships_module_1 = require("../memberships/memberships.module");
const H = {
    name: ['Имя', 'Ім’я', 'Name'],
    phone: ['Телефон', 'Телефон', 'Phone'],
    email: ['Email', 'Email', 'Email'],
    birthday: ['День рождения', 'День народження', 'Birthday'],
    tags: ['Метки', 'Мітки', 'Tags'],
    source: ['Источник', 'Джерело', 'Source'],
    visits: ['Визиты', 'Візити', 'Visits'],
    spent: ['Потратил', 'Витратив', 'Spent'],
    bonus: ['Бонусы', 'Бонуси', 'Points'],
    discount: ['Скидка, %', 'Знижка, %', 'Discount, %'],
    lastVisit: ['Последний визит', 'Останній візит', 'Last visit'],
    notes: ['Заметка', 'Нотатка', 'Note'],
    created: ['Создан', 'Створено', 'Created'],
    number: ['№', '№', '#'],
    date: ['Дата', 'Дата', 'Date'],
    time: ['Время', 'Час', 'Time'],
    client: ['Клиент', 'Клієнт', 'Client'],
    staff: ['Сотрудник', 'Працівник', 'Staff'],
    items: ['Состав', 'Склад', 'Items'],
    subtotal: ['Сумма', 'Сума', 'Subtotal'],
    discountSum: ['Скидка', 'Знижка', 'Discount'],
    bonusUsed: ['Оплачено бонусами', 'Оплачено бонусами', 'Paid with points'],
    total: ['Итого', 'Разом', 'Total'],
    method: ['Оплата', 'Оплата', 'Payment'],
    status: ['Статус', 'Статус', 'Status'],
    membership: ['Абонемент', 'Абонемент', 'Membership'],
    price: ['Цена', 'Ціна', 'Price'],
    start: ['Начало', 'Початок', 'Start'],
    end: ['Окончание', 'Закінчення', 'End'],
    visitsTotal: ['Посещений всего', 'Відвідувань усього', 'Visits total'],
    visitsUsed: ['Использовано', 'Використано', 'Used'],
    state: ['Состояние', 'Стан', 'State'],
    category: ['Статья', 'Стаття', 'Category'],
    amount: ['Сумма', 'Сума', 'Amount'],
    comment: ['Комментарий', 'Коментар', 'Comment'],
};
const idx = (l) => (l === 'uk' ? 1 : l === 'en' ? 2 : 0);
const V = {
    cash: ['Наличные', 'Готівка', 'Cash'],
    card: ['Карта', 'Картка', 'Card'],
    transfer: ['Перевод', 'Переказ', 'Transfer'],
    paid: ['Оплачен', 'Оплачено', 'Paid'],
    unpaid: ['Не оплачен', 'Не оплачено', 'Unpaid'],
    refunded: ['Возврат', 'Повернення', 'Refunded'],
    active: ['Действует', 'Діє', 'Active'],
    frozen: ['Заморожен', 'Заморожено', 'Frozen'],
    scheduled: ['Ещё не начался', 'Ще не почався', 'Not started'],
    expired: ['Закончился', 'Закінчився', 'Expired'],
    used: ['Посещения закончились', 'Відвідування закінчилися', 'No visits left'],
    cancelled: ['Отменён', 'Скасовано', 'Cancelled'],
    'walk-in': ['Пришёл сам', 'Прийшов сам', 'Walk-in'],
    online: ['Онлайн-запись', 'Онлайн-запис', 'Online booking'],
    phone: ['По телефону', 'Телефоном', 'By phone'],
    instagram: ['Instagram', 'Instagram', 'Instagram'],
    referral: ['По рекомендации', 'За рекомендацією', 'Referral'],
    rent: ['Аренда', 'Оренда', 'Rent'],
    salary: ['Зарплата', 'Зарплата', 'Salaries'],
    supplies: ['Закупки и расходники', 'Закупівлі й витратні матеріали', 'Supplies'],
    utilities: ['Коммунальные услуги', 'Комунальні послуги', 'Utilities'],
    marketing: ['Реклама', 'Реклама', 'Marketing'],
    equipment: ['Оборудование и ремонт', 'Обладнання й ремонт', 'Equipment and repairs'],
    taxes: ['Налоги', 'Податки', 'Taxes'],
    other: ['Другое', 'Інше', 'Other'],
};
const val = (l, code) => (code ? (V[code]?.[idx(l)] ?? code) : '');
function csv(lang, cols, rows) {
    const cell = (v) => {
        const s = v === null || v === undefined ? '' : String(v);
        return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const head = cols.map((c) => H[c]?.[idx(lang)] ?? c);
    return '\uFEFF' + [head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
}
const uah = (kop) => (kop / 100).toFixed(2).replace('.', ',');
let ExportController = class ExportController {
    constructor(ds) {
        this.ds = ds;
    }
    range(from, to) {
        if (!(0, time_1.isValidDate)(from) || !(0, time_1.isValidDate)(to))
            throw new common_1.BadRequestException('Некорректный период');
        return (0, typeorm_2.Between)(from, to);
    }
    async clients(u, req) {
        const l = (0, i18n_1.langOf)(req);
        const list = await this.ds.getRepository(entities_1.Client).find({ where: { businessId: u.bid }, order: { name: 'ASC' } });
        return csv(l, ['name', 'phone', 'email', 'birthday', 'tags', 'source', 'visits', 'spent', 'bonus', 'discount', 'lastVisit', 'notes', 'created'], list.map((c) => [c.name, c.phone, c.email, c.birthday, c.tags.join(', '), val(l, c.source), c.visits, uah(c.totalSpent), uah(c.bonusBalance), c.discountPercent, c.lastVisit, c.notes, new Date(c.createdAt).toISOString().slice(0, 10)]));
    }
    async orders(u, req, from, to) {
        const l = (0, i18n_1.langOf)(req);
        const list = await this.ds.getRepository(entities_1.Order).find({
            where: { businessId: u.bid, localDate: this.range(from, to) },
            relations: { items: true, client: true, staff: true },
            order: { id: 'ASC' },
        });
        return csv(l, ['number', 'date', 'time', 'client', 'staff', 'items', 'subtotal', 'discountSum', 'bonusUsed', 'total', 'method', 'status'], list.map((o) => [
            o.number,
            o.localDate,
            o.paidAt?.slice(11, 16),
            o.client?.name,
            o.staff?.name,
            o.items.map((i) => (i.qty > 1 ? `${i.name} x${i.qty}` : i.name)).join(', '),
            uah(o.subtotal),
            uah(o.discount),
            uah(o.bonusUsed),
            uah(o.total),
            val(l, o.paymentMethod),
            val(l, o.paymentStatus),
        ]));
    }
    async memberships(u, req) {
        const l = (0, i18n_1.langOf)(req);
        const b = await this.ds.getRepository(entities_1.Business).findOneBy({ id: u.bid });
        const today = (0, time_1.localNow)(b.timezone).date;
        const list = await this.ds.getRepository(entities_1.ClientMembership).find({ where: { businessId: u.bid }, relations: { client: true }, order: { startDate: 'DESC' } });
        return csv(l, ['client', 'phone', 'membership', 'price', 'start', 'end', 'visitsTotal', 'visitsUsed', 'state'], list.map((m) => [m.client?.name, m.client?.phone, m.name, uah(m.price), m.startDate, m.endDate, m.visitsTotal ?? '∞', m.visitsUsed, val(l, (0, memberships_module_1.describe)(m, today).state)]));
    }
    async expenses(u, req, from, to) {
        const list = await this.ds.getRepository(entities_1.Expense).find({ where: { businessId: u.bid, date: this.range(from, to) }, order: { date: 'ASC' } });
        const l = (0, i18n_1.langOf)(req);
        return csv(l, ['date', 'category', 'amount', 'method', 'comment'], list.map((e) => [e.date, val(l, e.category), uah(e.amount), val(l, e.method), e.comment]));
    }
};
exports.ExportController = ExportController;
__decorate([
    (0, common_1.Get)('clients'),
    (0, common_1.Header)('Content-Type', 'text/csv; charset=utf-8'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], ExportController.prototype, "clients", null);
__decorate([
    (0, common_1.Get)('orders'),
    (0, common_1.Header)('Content-Type', 'text/csv; charset=utf-8'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Query)('from')),
    __param(3, (0, common_1.Query)('to')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, String, String]),
    __metadata("design:returntype", Promise)
], ExportController.prototype, "orders", null);
__decorate([
    (0, common_1.Get)('memberships'),
    (0, common_1.Header)('Content-Type', 'text/csv; charset=utf-8'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], ExportController.prototype, "memberships", null);
__decorate([
    (0, common_1.Get)('expenses'),
    (0, common_1.Header)('Content-Type', 'text/csv; charset=utf-8'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Query)('from')),
    __param(3, (0, common_1.Query)('to')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, String, String]),
    __metadata("design:returntype", Promise)
], ExportController.prototype, "expenses", null);
exports.ExportController = ExportController = __decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Controller)('export'),
    __metadata("design:paramtypes", [typeorm_1.DataSource])
], ExportController);
let ExportModule = class ExportModule {
};
exports.ExportModule = ExportModule;
exports.ExportModule = ExportModule = __decorate([
    (0, common_1.Module)({ controllers: [ExportController] })
], ExportModule);
//# sourceMappingURL=export.module.js.map