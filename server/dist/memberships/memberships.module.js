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
exports.MembershipsModule = exports.VisitsController = exports.MembershipsController = exports.MembershipsService = exports.CheckInDto = exports.UpdateMembershipDto = exports.FreezeDto = exports.SellDto = void 0;
exports.membershipState = membershipState;
exports.describe = describe;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const class_validator_1 = require("class-validator");
const entities_1 = require("../entities");
const auth_1 = require("../common/auth");
const time_1 = require("../common/time");
const util_1 = require("../common/util");
const orders_module_1 = require("../orders/orders.module");
const audit_module_1 = require("../audit/audit.module");
class SellDto {
}
exports.SellDto = SellDto;
__decorate([
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], SellDto.prototype, "clientId", void 0);
__decorate([
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], SellDto.prototype, "itemId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^\d{4}-\d{2}-\d{2}$/),
    __metadata("design:type", String)
], SellDto.prototype, "startDate", void 0);
__decorate([
    (0, class_validator_1.IsIn)(['cash', 'card', 'transfer']),
    __metadata("design:type", String)
], SellDto.prototype, "method", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], SellDto.prototype, "bonusUsed", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], SellDto.prototype, "discountPercent", void 0);
class FreezeDto {
}
exports.FreezeDto = FreezeDto;
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(365),
    __metadata("design:type", Number)
], FreezeDto.prototype, "days", void 0);
class UpdateMembershipDto {
}
exports.UpdateMembershipDto = UpdateMembershipDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^\d{4}-\d{2}-\d{2}$/),
    __metadata("design:type", String)
], UpdateMembershipDto.prototype, "endDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_, v) => v !== null),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], UpdateMembershipDto.prototype, "visitsTotal", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], UpdateMembershipDto.prototype, "freezeDaysLeft", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateMembershipDto.prototype, "note", void 0);
class CheckInDto {
}
exports.CheckInDto = CheckInDto;
__decorate([
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], CheckInDto.prototype, "clientId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CheckInDto.prototype, "force", void 0);
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
function membershipState(m, today) {
    if (m.cancelled)
        return 'cancelled';
    if (m.startDate > today)
        return 'scheduled';
    if (m.endDate < today)
        return 'expired';
    if (m.visitsTotal !== null && m.visitsUsed >= m.visitsTotal)
        return 'used';
    if (m.frozenFrom && m.frozenUntil && m.frozenFrom <= today && today <= m.frozenUntil)
        return 'frozen';
    return 'active';
}
function describe(m, today) {
    const state = membershipState(m, today);
    const daysLeft = Math.max(0, daysBetween(today, m.endDate) + 1);
    const visitsLeft = m.visitsTotal === null ? null : Math.max(0, m.visitsTotal - m.visitsUsed);
    const expiring = state === 'active' && (daysLeft <= 7 || (visitsLeft !== null && visitsLeft <= 2));
    return { ...m, state, daysLeft, visitsLeft, expiring };
}
let MembershipsService = class MembershipsService {
    constructor(ds, orders, repo, visits, audit) {
        this.ds = ds;
        this.orders = orders;
        this.repo = repo;
        this.visits = visits;
        this.audit = audit;
    }
    mDetails(m) {
        return { client: m.client?.name ?? null, name: m.name, endDate: m.endDate, visitsTotal: m.visitsTotal, visitsUsed: m.visitsUsed };
    }
    async today(bid) {
        const b = (0, util_1.orFail)(await this.ds.getRepository(entities_1.Business).findOneBy({ id: bid }));
        return (0, time_1.localNow)(b.timezone);
    }
    async list(bid, q) {
        const { date } = await this.today(bid);
        const qb = this.repo.createQueryBuilder('m').leftJoinAndSelect('m.client', 'c').where('m.businessId = :bid', { bid });
        if (q.clientId)
            qb.andWhere('m.clientId = :cid', { cid: Number(q.clientId) });
        if (q.q?.trim())
            qb.andWhere('c.search LIKE :term', { term: `%${q.q.trim().toLowerCase()}%` });
        if (q.state === 'active' || q.state === 'expiring')
            qb.andWhere('m.cancelled = :f AND m.endDate >= :d', { f: false, d: date });
        if (q.state === 'expired')
            qb.andWhere('m.cancelled = :f', { f: false }).andWhere(new typeorm_2.Brackets((w) => w.where('m.endDate < :d', { d: date }).orWhere('m.visitsTotal IS NOT NULL AND m.visitsUsed >= m.visitsTotal')));
        const rows = (await qb.orderBy('m.endDate', 'ASC').addOrderBy('m.id', 'DESC').take(500).getMany()).map((m) => describe(m, date));
        if (q.state === 'active')
            return rows.filter((r) => ['active', 'frozen', 'scheduled'].includes(r.state));
        if (q.state === 'expiring')
            return rows.filter((r) => r.expiring);
        if (q.state === 'expired')
            return rows.filter((r) => r.state === 'expired' || r.state === 'used').reverse();
        return rows;
    }
    async sell(auth, dto) {
        const item = (0, util_1.orFail)(await this.ds.getRepository(entities_1.CatalogItem).findOneBy({ id: dto.itemId, businessId: auth.bid, kind: 'membership' }), 'Позиция не найдена');
        const order = await this.orders.create(auth, {
            items: [{ itemId: item.id, qty: 1 }],
            clientId: dto.clientId,
            type: 'sale',
            discountPercent: dto.discountPercent,
            membershipStart: dto.startDate,
            pay: { method: dto.method, bonusUsed: dto.bonusUsed },
        });
        return order;
    }
    async get(bid, id) {
        return (0, util_1.orFail)(await this.repo.findOne({ where: { id, businessId: bid }, relations: { client: true } }), 'Абонемент не найден');
    }
    async freeze(auth, id, days) {
        const bid = auth.bid;
        const m = await this.get(bid, id);
        const { date } = await this.today(bid);
        if (membershipState(m, date) !== 'active')
            throw new common_1.BadRequestException('Заморозить можно только действующий абонемент');
        if (days > m.freezeDaysLeft) {
            throw new common_1.BadRequestException({ message: 'Можно заморозить не больше чем на {n} дн.', params: { n: m.freezeDaysLeft } });
        }
        m.frozenFrom = date;
        m.frozenUntil = (0, time_1.addDays)(date, days - 1);
        m.endDate = (0, time_1.addDays)(m.endDate, days);
        m.freezeDaysLeft -= days;
        const details = { ...this.mDetails(m), days, until: m.frozenUntil };
        m.client = undefined;
        await this.repo.save(m);
        await this.audit.log(auth, 'membership.freeze', 'membership', id, details);
        return describe(await this.get(bid, id), date);
    }
    async unfreeze(auth, id) {
        const bid = auth.bid;
        const m = await this.get(bid, id);
        const { date } = await this.today(bid);
        if (membershipState(m, date) !== 'frozen')
            throw new common_1.BadRequestException('Абонемент не заморожен');
        const unused = daysBetween(date, m.frozenUntil) + 1;
        m.endDate = (0, time_1.addDays)(m.endDate, -unused);
        m.freezeDaysLeft += unused;
        if (m.frozenFrom === date) {
            m.frozenFrom = null;
            m.frozenUntil = null;
        }
        else {
            m.frozenUntil = (0, time_1.addDays)(date, -1);
        }
        const details = { ...this.mDetails(m), returnedDays: unused };
        m.client = undefined;
        await this.repo.save(m);
        await this.audit.log(auth, 'membership.unfreeze', 'membership', id, details);
        return describe(await this.get(bid, id), date);
    }
    async update(auth, id, dto) {
        const bid = auth.bid;
        const m = await this.get(bid, id);
        const before = this.mDetails(m);
        Object.assign(m, dto);
        const after = this.mDetails(m);
        m.client = undefined;
        await this.repo.save(m);
        if (before.endDate !== after.endDate || before.visitsTotal !== after.visitsTotal) {
            await this.audit.log(auth, 'membership.update', 'membership', id, {
                client: before.client,
                name: before.name,
                fromEnd: before.endDate,
                toEnd: after.endDate,
                fromVisits: before.visitsTotal,
                toVisits: after.visitsTotal,
            });
        }
        return describe(await this.get(bid, id), (await this.today(bid)).date);
    }
    async cancel(auth, id) {
        const bid = auth.bid;
        const m = await this.get(bid, id);
        const details = { ...this.mDetails(m), price: m.price };
        m.cancelled = true;
        m.client = undefined;
        await this.repo.save(m);
        await this.audit.log(auth, 'membership.cancel', 'membership', id, details);
        return describe(await this.get(bid, id), (await this.today(bid)).date);
    }
    async desk(bid, q) {
        const { date } = await this.today(bid);
        const term = q.trim().toLowerCase();
        if (!term)
            return { clients: [] };
        const digits = q.replace(/\D/g, '');
        const clients = await this.ds
            .getRepository(entities_1.Client)
            .createQueryBuilder('c')
            .where('c.businessId = :bid', { bid })
            .andWhere(new typeorm_2.Brackets((w) => {
            w.where('c.search LIKE :t', { t: `%${term}%` });
            if (digits.length >= 3)
                w.orWhere('c.phone LIKE :d', { d: `%${digits}%` });
        }))
            .orderBy('c.lastVisit', 'DESC', 'NULLS LAST')
            .take(8)
            .getMany();
        return { clients: await this.withStatus(bid, clients, date) };
    }
    async withStatus(bid, clients, date) {
        if (!clients.length)
            return [];
        const ids = clients.map((c) => c.id);
        const [ms, todays] = await Promise.all([
            this.repo.find({ where: { businessId: bid, clientId: (0, typeorm_2.In)(ids), cancelled: false }, order: { endDate: 'DESC' } }),
            this.visits.find({ where: { businessId: bid, clientId: (0, typeorm_2.In)(ids), date } }),
        ]);
        return clients.map((c) => {
            const mine = ms.filter((m) => m.clientId === c.id).map((m) => describe(m, date));
            const current = mine.filter((m) => ['active', 'frozen', 'scheduled'].includes(m.state));
            const lastEnded = mine.find((m) => m.state === 'expired' || m.state === 'used');
            const visit = todays.find((v) => v.clientId === c.id);
            return { client: c, memberships: lastEnded && !current.some((m) => m.state === 'active') ? [...current, lastEnded] : current, visitedToday: visit ? visit.minutes : null };
        });
    }
    async checkIn(auth, dto) {
        return this.ds.transaction(async (tm) => {
            const b = (0, util_1.orFail)(await tm.findOneBy(entities_1.Business, { id: auth.bid }));
            const now = (0, time_1.localNow)(b.timezone);
            const client = (0, util_1.orFail)(await tm.findOneBy(entities_1.Client, { id: dto.clientId, businessId: auth.bid }), 'Клиент не найден');
            const already = await tm.findOneBy(entities_1.Visit, { businessId: auth.bid, clientId: client.id, date: now.date });
            if (already && !dto.force) {
                const t = `${String(Math.floor(already.minutes / 60)).padStart(2, '0')}:${String(already.minutes % 60).padStart(2, '0')}`;
                throw new common_1.BadRequestException({ message: 'Клиент уже отмечен сегодня в {time}', params: { time: t }, code: 'already' });
            }
            const all = (await tm.find(entities_1.ClientMembership, { where: { businessId: auth.bid, clientId: client.id, cancelled: false } })).map((m) => describe(m, now.date));
            const usable = all.filter((m) => m.state === 'active').sort((a, z) => (a.endDate < z.endDate ? -1 : 1))[0];
            if (dto.force && (already || !usable)) {
                await this.audit.log(auth, 'visit.force', 'client', client.id, { client: client.name, reason: already ? 'already' : 'none' }, { m: tm });
            }
            if (!usable && !dto.force) {
                const frozen = all.find((m) => m.state === 'frozen');
                const ended = all.filter((m) => m.state === 'expired' || m.state === 'used').sort((a, z) => (a.endDate < z.endDate ? 1 : -1))[0];
                const scheduled = all.find((m) => m.state === 'scheduled');
                if (frozen)
                    throw new common_1.BadRequestException({ message: 'Абонемент заморожен до {date}', params: { date: frozen.frozenUntil }, code: 'frozen' });
                if (scheduled)
                    throw new common_1.BadRequestException({ message: 'Абонемент начнёт действовать {date}', params: { date: scheduled.startDate }, code: 'scheduled' });
                if (ended?.state === 'used')
                    throw new common_1.BadRequestException({ message: 'Посещения по абонементу закончились', code: 'used' });
                if (ended)
                    throw new common_1.BadRequestException({ message: 'Абонемент закончился {date}', params: { date: ended.endDate }, code: 'expired' });
                throw new common_1.BadRequestException({ message: 'У клиента нет абонемента', code: 'none' });
            }
            if (usable) {
                await tm.increment(entities_1.ClientMembership, { id: usable.id }, 'visitsUsed', 1);
            }
            const visit = await tm.save(tm.create(entities_1.Visit, {
                businessId: auth.bid,
                clientId: client.id,
                membershipId: usable?.id ?? null,
                date: now.date,
                minutes: now.minutes,
                staffId: auth.sub,
            }));
            await tm.update(entities_1.Client, { id: client.id }, { lastVisit: now.date });
            const membership = usable ? describe(await tm.findOneBy(entities_1.ClientMembership, { id: usable.id }), now.date) : null;
            return { visit, client, membership };
        });
    }
    async undoVisit(auth, id) {
        return this.ds.transaction(async (tm) => {
            const v = (0, util_1.orFail)(await tm.findOne(entities_1.Visit, { where: { id, businessId: auth.bid }, relations: { client: true } }), 'Не найдено');
            if (v.membershipId)
                await tm.decrement(entities_1.ClientMembership, { id: v.membershipId }, 'visitsUsed', 1);
            await tm.delete(entities_1.Visit, { id: v.id });
            await this.audit.log(auth, 'visit.undo', 'client', v.clientId, { client: v.client?.name ?? null, date: v.date, time: v.minutes }, { m: tm });
            return { ok: true };
        });
    }
    async visitsOn(bid, date) {
        const d = date || (await this.today(bid)).date;
        return this.visits.find({
            where: { businessId: bid, date: d },
            relations: { client: true, membership: true },
            order: { minutes: 'DESC', id: 'DESC' },
        });
    }
    async clientVisits(bid, clientId) {
        return this.visits.find({
            where: { businessId: bid, clientId },
            relations: { membership: true },
            order: { date: 'DESC', minutes: 'DESC' },
            take: 60,
        });
    }
};
exports.MembershipsService = MembershipsService;
exports.MembershipsService = MembershipsService = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, typeorm_1.InjectRepository)(entities_1.ClientMembership)),
    __param(3, (0, typeorm_1.InjectRepository)(entities_1.Visit)),
    __metadata("design:paramtypes", [typeorm_2.DataSource,
        orders_module_1.OrdersService,
        typeorm_2.Repository,
        typeorm_2.Repository,
        audit_module_1.AuditService])
], MembershipsService);
let MembershipsController = class MembershipsController {
    constructor(svc) {
        this.svc = svc;
    }
    list(u, q) {
        return this.svc.list(u.bid, q);
    }
    sell(u, dto) {
        return this.svc.sell(u, dto);
    }
    freeze(u, id, dto) {
        return this.svc.freeze(u, id, dto.days);
    }
    unfreeze(u, id) {
        return this.svc.unfreeze(u, id);
    }
    update(u, id, dto) {
        return this.svc.update(u, id, dto);
    }
    cancel(u, id) {
        return this.svc.cancel(u, id);
    }
};
exports.MembershipsController = MembershipsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], MembershipsController.prototype, "list", null);
__decorate([
    (0, common_1.Post)('sell'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, SellDto]),
    __metadata("design:returntype", void 0)
], MembershipsController.prototype, "sell", null);
__decorate([
    (0, common_1.Post)(':id/freeze'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, FreezeDto]),
    __metadata("design:returntype", void 0)
], MembershipsController.prototype, "freeze", null);
__decorate([
    (0, common_1.Post)(':id/unfreeze'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", void 0)
], MembershipsController.prototype, "unfreeze", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Patch)(':id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, UpdateMembershipDto]),
    __metadata("design:returntype", void 0)
], MembershipsController.prototype, "update", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Post)(':id/cancel'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", void 0)
], MembershipsController.prototype, "cancel", null);
exports.MembershipsController = MembershipsController = __decorate([
    (0, common_1.Controller)('memberships'),
    __metadata("design:paramtypes", [MembershipsService])
], MembershipsController);
let VisitsController = class VisitsController {
    constructor(svc) {
        this.svc = svc;
    }
    list(u, date) {
        return this.svc.visitsOn(u.bid, date);
    }
    desk(u, q = '') {
        return this.svc.desk(u.bid, q);
    }
    client(u, id) {
        return this.svc.clientVisits(u.bid, id);
    }
    checkIn(u, dto) {
        return this.svc.checkIn(u, dto);
    }
    undo(u, id) {
        return this.svc.undoVisit(u, id);
    }
};
exports.VisitsController = VisitsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('date')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], VisitsController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('desk'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('q')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], VisitsController.prototype, "desk", null);
__decorate([
    (0, common_1.Get)('client/:id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", void 0)
], VisitsController.prototype, "client", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CheckInDto]),
    __metadata("design:returntype", void 0)
], VisitsController.prototype, "checkIn", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", void 0)
], VisitsController.prototype, "undo", null);
exports.VisitsController = VisitsController = __decorate([
    (0, common_1.Controller)('visits'),
    __metadata("design:paramtypes", [MembershipsService])
], VisitsController);
let MembershipsModule = class MembershipsModule {
};
exports.MembershipsModule = MembershipsModule;
exports.MembershipsModule = MembershipsModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([entities_1.ClientMembership, entities_1.Visit]), orders_module_1.OrdersModule],
        controllers: [MembershipsController, VisitsController],
        providers: [MembershipsService],
        exports: [MembershipsService],
    })
], MembershipsModule);
//# sourceMappingURL=memberships.module.js.map