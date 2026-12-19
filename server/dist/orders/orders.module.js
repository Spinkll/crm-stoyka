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
exports.OrdersModule = exports.OrdersController = exports.OrdersService = exports.StatusDto = exports.UpdateItemsDto = exports.CreateOrderDto = exports.PayDto = exports.LineDto = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const entities_1 = require("../entities");
const auth_1 = require("../common/auth");
const time_1 = require("../common/time");
const util_1 = require("../common/util");
const audit_module_1 = require("../audit/audit.module");
class LineDto {
}
exports.LineDto = LineDto;
__decorate([
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], LineDto.prototype, "itemId", void 0);
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(999),
    __metadata("design:type", Number)
], LineDto.prototype, "qty", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_, v) => v !== null),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], LineDto.prototype, "staffId", void 0);
class PayDto {
}
exports.PayDto = PayDto;
__decorate([
    (0, class_validator_1.IsIn)(['cash', 'card', 'transfer']),
    __metadata("design:type", String)
], PayDto.prototype, "method", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], PayDto.prototype, "bonusUsed", void 0);
class CreateOrderDto {
}
exports.CreateOrderDto = CreateOrderDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1, { message: 'Добавьте хотя бы одну позицию' }),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => LineDto),
    __metadata("design:type", Array)
], CreateOrderDto.prototype, "items", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_, v) => v !== null),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], CreateOrderDto.prototype, "clientId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_, v) => v !== null),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], CreateOrderDto.prototype, "staffId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['sale', 'dine_in', 'takeaway']),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "table", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "comment", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], CreateOrderDto.prototype, "discountPercent", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => PayDto),
    __metadata("design:type", PayDto)
], CreateOrderDto.prototype, "pay", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], CreateOrderDto.prototype, "appointmentId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^\d{4}-\d{2}-\d{2}$/),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "membershipStart", void 0);
class UpdateItemsDto {
}
exports.UpdateItemsDto = UpdateItemsDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => LineDto),
    __metadata("design:type", Array)
], UpdateItemsDto.prototype, "items", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], UpdateItemsDto.prototype, "discountPercent", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_, v) => v !== null),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], UpdateItemsDto.prototype, "clientId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateItemsDto.prototype, "table", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateItemsDto.prototype, "comment", void 0);
class StatusDto {
}
exports.StatusDto = StatusDto;
__decorate([
    (0, class_validator_1.IsIn)(['new', 'preparing', 'ready', 'completed', 'cancelled']),
    __metadata("design:type", String)
], StatusDto.prototype, "status", void 0);
const RELATIONS = { items: true, client: true, staff: true };
let OrdersService = class OrdersService {
    constructor(ds, orders, audit) {
        this.ds = ds;
        this.orders = orders;
        this.audit = audit;
    }
    get(bid, id, m = this.ds.manager) {
        return m.findOne(entities_1.Order, { where: { id, businessId: bid }, relations: RELATIONS }).then((o) => (0, util_1.orFail)(o, 'Заказ не найден'));
    }
    list(bid, q) {
        const qb = this.orders
            .createQueryBuilder('o')
            .leftJoinAndSelect('o.items', 'i')
            .leftJoinAndSelect('o.client', 'c')
            .leftJoinAndSelect('o.staff', 's')
            .where('o.businessId = :bid', { bid });
        if (q.active === '1')
            qb.andWhere('o.status IN (:...st)', { st: ['new', 'preparing', 'ready'] });
        if (q.status)
            qb.andWhere('o.status = :status', { status: q.status });
        if (q.from)
            qb.andWhere('o.localDate >= :from', { from: q.from });
        if (q.to)
            qb.andWhere('o.localDate <= :to', { to: q.to });
        return qb
            .orderBy('o.id', 'DESC')
            .take(Math.min(Number(q.limit) || 100, 500))
            .getMany();
    }
    async buildLines(m, bid, lines) {
        const ids = [...new Set(lines.map((l) => l.itemId))];
        const catalog = await m.find(entities_1.CatalogItem, { where: { businessId: bid, id: (0, typeorm_2.In)(ids) } });
        return lines.map((l) => {
            const it = catalog.find((c) => c.id === l.itemId);
            if (!it)
                throw new common_1.BadRequestException('Позиция каталога не найдена');
            return m.create(entities_1.OrderItem, {
                itemId: it.id,
                name: it.name,
                kind: it.kind,
                price: l.price ?? it.price,
                cost: it.cost,
                qty: l.qty,
                staffId: l.staffId ?? null,
            });
        });
    }
    async discountPercent(m, bid, clientId, explicit) {
        if (explicit !== undefined)
            return explicit;
        if (!clientId)
            return 0;
        const c = await m.findOneBy(entities_1.Client, { id: clientId, businessId: bid });
        return c?.discountPercent ?? 0;
    }
    recalc(o, pct) {
        o.subtotal = o.items.reduce((s, i) => s + i.price * i.qty, 0);
        o.discount = Math.round((o.subtotal * pct) / 100);
        o.total = o.subtotal - o.discount - (o.bonusUsed || 0);
    }
    async create(auth, dto, outer) {
        const run = async (m) => {
            const b = (0, util_1.orFail)(await m.findOneBy(entities_1.Business, { id: auth.bid }));
            if (dto.clientId)
                (0, util_1.orFail)(await m.findOneBy(entities_1.Client, { id: dto.clientId, businessId: auth.bid }), 'Клиент не найден');
            const lines = await this.buildLines(m, b.id, dto.items);
            if (!dto.clientId && lines.some((l) => l.kind === 'membership')) {
                throw new common_1.BadRequestException('Абонемент продаётся только клиенту — выберите клиента');
            }
            await m.increment(entities_1.Business, { id: b.id }, 'orderSeq', 1);
            const { orderSeq } = await m.findOneBy(entities_1.Business, { id: b.id });
            const order = m.create(entities_1.Order, {
                businessId: b.id,
                number: orderSeq,
                clientId: dto.clientId ?? null,
                staffId: dto.staffId ?? auth.sub,
                appointmentId: dto.appointmentId ?? null,
                type: dto.type ?? 'sale',
                table: dto.table || null,
                comment: dto.comment || null,
                status: 'new',
                paymentStatus: 'unpaid',
                localDate: (0, time_1.localNow)(b.timezone).date,
                items: lines,
            });
            this.recalc(order, await this.discountPercent(m, b.id, order.clientId, dto.discountPercent));
            const saved = await m.save(order);
            if (dto.pay)
                await this.payIn(m, b, saved, dto.pay, dto.membershipStart);
            if (saved.discount > 0 && dto.discountPercent !== undefined) {
                const client = saved.clientId ? await m.findOneBy(entities_1.Client, { id: saved.clientId }) : null;
                if (dto.discountPercent !== (client?.discountPercent ?? 0)) {
                    await this.audit.log(auth, 'order.discount', 'order', saved.id, { number: saved.number, pct: dto.discountPercent, sum: saved.discount, client: client?.name ?? null }, { m });
                }
            }
            return this.get(b.id, saved.id, m);
        };
        return outer ? run(outer) : this.ds.transaction(run);
    }
    async updateItems(bid, id, dto) {
        return this.ds.transaction(async (m) => {
            const o = await this.get(bid, id, m);
            if (o.paymentStatus !== 'unpaid')
                throw new common_1.BadRequestException('Оплаченный заказ нельзя изменить');
            if (dto.clientId !== undefined)
                o.clientId = dto.clientId;
            if (dto.table !== undefined)
                o.table = dto.table || null;
            if (dto.comment !== undefined)
                o.comment = dto.comment || null;
            await m.delete(entities_1.OrderItem, { orderId: o.id });
            o.items = await this.buildLines(m, bid, dto.items);
            o.client = undefined;
            this.recalc(o, await this.discountPercent(m, bid, o.clientId, dto.discountPercent));
            await m.save(o);
            return this.get(bid, id, m);
        });
    }
    async pay(bid, id, dto) {
        return this.ds.transaction(async (m) => {
            const b = (0, util_1.orFail)(await m.findOneBy(entities_1.Business, { id: bid }));
            const o = await this.get(bid, id, m);
            await this.payIn(m, b, o, dto);
            return this.get(bid, id, m);
        });
    }
    async payIn(m, b, o, dto, membershipStart) {
        if (o.paymentStatus !== 'unpaid')
            throw new common_1.BadRequestException('Заказ уже оплачен');
        if (o.status === 'cancelled')
            throw new common_1.BadRequestException('Заказ отменён');
        const client = o.clientId ? await m.findOneBy(entities_1.Client, { id: o.clientId, businessId: b.id }) : null;
        const afterDiscount = o.subtotal - o.discount;
        let bonusUsed = 0;
        if (client && b.modules.loyalty && dto.bonusUsed) {
            const cap = Math.floor((afterDiscount * b.bonusMaxPayPercent) / 100);
            bonusUsed = Math.min(dto.bonusUsed, client.bonusBalance, cap);
        }
        o.bonusUsed = bonusUsed;
        o.total = afterDiscount - bonusUsed;
        o.bonusEarned = client && b.modules.loyalty ? Math.floor((o.total * b.bonusPercent) / 100) : 0;
        o.paymentStatus = 'paid';
        o.paymentMethod = dto.method;
        const now = (0, time_1.localNow)(b.timezone);
        o.localDate = now.date;
        o.paidAt = (0, time_1.localStamp)(b.timezone);
        if (!b.modules.kitchen || o.type === 'sale' || o.appointmentId) {
            o.status = 'completed';
        }
        if (client) {
            client.visits += 1;
            client.totalSpent += o.total;
            client.bonusBalance += o.bonusEarned - bonusUsed;
            client.lastVisit = o.localDate;
            await m.save(client);
        }
        await this.moveStock(m, o, -1);
        const items = o.items;
        delete o.items;
        o.client = undefined;
        o.staff = undefined;
        await m.save(o);
        o.items = items;
        await this.issueMemberships(m, o, membershipStart || o.localDate);
    }
    async issueMemberships(m, o, start) {
        for (const line of o.items.filter((l) => l.kind === 'membership')) {
            if (!o.clientId)
                throw new common_1.BadRequestException('Абонемент продаётся только клиенту — выберите клиента');
            const plan = line.itemId ? await m.findOneBy(entities_1.CatalogItem, { id: line.itemId }) : null;
            const days = Math.max(1, plan?.validDays ?? 30);
            for (let i = 0; i < line.qty; i++) {
                await m.save(m.create(entities_1.ClientMembership, {
                    businessId: o.businessId,
                    clientId: o.clientId,
                    itemId: line.itemId,
                    name: line.name,
                    price: line.price,
                    startDate: start,
                    endDate: (0, time_1.addDays)(start, days - 1),
                    visitsTotal: plan?.visits ?? null,
                    freezeDaysLeft: plan?.freezeDays ?? 0,
                    orderId: o.id,
                }));
            }
        }
    }
    async refund(bid, id) {
        return this.ds.transaction(async (m) => {
            const o = await this.get(bid, id, m);
            if (o.paymentStatus !== 'paid')
                throw new common_1.BadRequestException('Возврат возможен только для оплаченного заказа');
            if (o.clientId) {
                const c = await m.findOneBy(entities_1.Client, { id: o.clientId, businessId: bid });
                if (c) {
                    c.visits = Math.max(0, c.visits - 1);
                    c.totalSpent = Math.max(0, c.totalSpent - o.total);
                    c.bonusBalance = Math.max(0, c.bonusBalance - o.bonusEarned + o.bonusUsed);
                    await m.save(c);
                }
            }
            await this.moveStock(m, o, +1);
            await m.update(entities_1.ClientMembership, { orderId: o.id }, { cancelled: true });
            await m.update(entities_1.Order, { id: o.id }, { paymentStatus: 'refunded', status: 'cancelled' });
            return this.get(bid, id, m);
        });
    }
    async setStatus(bid, id, status) {
        const o = await this.get(bid, id);
        if (status === 'cancelled' && o.paymentStatus === 'paid') {
            throw new common_1.BadRequestException('Оплаченный заказ отменяется через возврат');
        }
        await this.orders.update({ id: o.id }, { status });
        return this.get(bid, id);
    }
    async moveStock(m, o, sign) {
        for (const line of o.items) {
            if (line.kind !== 'product' || !line.itemId)
                continue;
            await m
                .createQueryBuilder()
                .update(entities_1.CatalogItem)
                .set({ stock: () => `stock + ${sign * line.qty}` })
                .where('id = :id AND stock IS NOT NULL', { id: line.itemId })
                .execute();
        }
    }
};
exports.OrdersService = OrdersService;
exports.OrdersService = OrdersService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, typeorm_1.InjectRepository)(entities_1.Order)),
    __metadata("design:paramtypes", [typeorm_2.DataSource,
        typeorm_2.Repository,
        audit_module_1.AuditService])
], OrdersService);
let OrdersController = class OrdersController {
    constructor(svc, audit) {
        this.svc = svc;
        this.audit = audit;
    }
    list(u, q) {
        return this.svc.list(u.bid, q);
    }
    get(u, id) {
        return this.svc.get(u.bid, id);
    }
    create(u, dto) {
        return this.svc.create(u, dto);
    }
    updateItems(u, id, dto) {
        return this.svc.updateItems(u.bid, id, dto);
    }
    async status(u, id, dto) {
        const o = await this.svc.setStatus(u.bid, id, dto.status);
        if (dto.status === 'cancelled')
            await this.audit.log(u, 'order.cancel', 'order', o.id, { number: o.number, sum: o.total });
        return o;
    }
    pay(u, id, dto) {
        return this.svc.pay(u.bid, id, dto);
    }
    async refund(u, id) {
        const o = await this.svc.refund(u.bid, id);
        await this.audit.log(u, 'order.refund', 'order', o.id, { number: o.number, sum: o.total, client: o.client?.name ?? null, method: o.paymentMethod });
        return o;
    }
};
exports.OrdersController = OrdersController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], OrdersController.prototype, "list", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", void 0)
], OrdersController.prototype, "get", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CreateOrderDto]),
    __metadata("design:returntype", void 0)
], OrdersController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id/items'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, UpdateItemsDto]),
    __metadata("design:returntype", void 0)
], OrdersController.prototype, "updateItems", null);
__decorate([
    (0, common_1.Patch)(':id/status'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, StatusDto]),
    __metadata("design:returntype", Promise)
], OrdersController.prototype, "status", null);
__decorate([
    (0, common_1.Post)(':id/pay'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, PayDto]),
    __metadata("design:returntype", void 0)
], OrdersController.prototype, "pay", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Post)(':id/refund'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", Promise)
], OrdersController.prototype, "refund", null);
exports.OrdersController = OrdersController = __decorate([
    (0, common_1.Controller)('orders'),
    __metadata("design:paramtypes", [OrdersService,
        audit_module_1.AuditService])
], OrdersController);
let OrdersModule = class OrdersModule {
};
exports.OrdersModule = OrdersModule;
exports.OrdersModule = OrdersModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([entities_1.Order, entities_1.OrderItem, entities_1.CatalogItem, entities_1.Client, entities_1.Business, entities_1.ClientMembership])],
        controllers: [OrdersController],
        providers: [OrdersService],
        exports: [OrdersService],
    })
], OrdersModule);
//# sourceMappingURL=orders.module.js.map