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
exports.AuditModule = exports.AuditController = exports.AuditService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("typeorm");
const entities_1 = require("../entities");
const auth_1 = require("../common/auth");
const time_1 = require("../common/time");
const IMPORTANT = new Set([
    'order.refund',
    'order.cancel',
    'order.discount',
    'client.bonus',
    'client.delete',
    'appointment.delete',
    'membership.cancel',
    'membership.update',
    'visit.undo',
    'visit.force',
    'item.price',
    'staff.role',
    'staff.password',
    'staff.deactivate',
    'cash.out',
    'expense.delete',
    'expense.update',
    'class.delete',
]);
let AuditService = class AuditService {
    constructor(ds) {
        this.ds = ds;
        this.tz = new Map();
    }
    forget(bid) {
        this.tz.delete(bid);
    }
    async timezone(bid) {
        if (!this.tz.has(bid)) {
            const b = await this.ds.getRepository(entities_1.Business).findOneBy({ id: bid });
            this.tz.set(bid, b?.timezone ?? 'UTC');
        }
        return this.tz.get(bid);
    }
    async log(actor, action, entity, entityId, details = {}, opts = {}) {
        const repo = (opts.m ?? this.ds.manager).getRepository(entities_1.AuditLog);
        await repo.save(repo.create({
            businessId: actor.bid,
            userId: actor.sub ?? null,
            action,
            entity,
            entityId,
            details,
            important: opts.important ?? IMPORTANT.has(action),
            local: (0, time_1.localStamp)(await this.timezone(actor.bid)),
        }));
    }
    list(bid, q) {
        if (!(0, time_1.isValidDate)(q.from) || !(0, time_1.isValidDate)(q.to))
            throw new common_1.BadRequestException('Некорректный период');
        const qb = this.ds
            .getRepository(entities_1.AuditLog)
            .createQueryBuilder('a')
            .leftJoinAndSelect('a.user', 'u')
            .where('a.businessId = :bid', { bid })
            .andWhere('a.local >= :from AND a.local < :to', { from: q.from, to: (0, time_1.addDays)(q.to, 1) });
        if (q.userId)
            qb.andWhere('a.userId = :uid', { uid: Number(q.userId) });
        if (q.important === '1')
            qb.andWhere('a.important = :imp', { imp: true });
        return qb
            .orderBy('a.id', 'DESC')
            .take(Math.min(Number(q.limit) || 300, 1000))
            .getMany();
    }
    async importantOn(bid, date) {
        const list = await this.ds
            .getRepository(entities_1.AuditLog)
            .createQueryBuilder('a')
            .leftJoinAndSelect('a.user', 'u')
            .where('a.businessId = :bid AND a.important = :imp', { bid, imp: true })
            .andWhere('a.local >= :from AND a.local < :to', { from: date, to: (0, time_1.addDays)(date, 1) })
            .orderBy('a.id', 'DESC')
            .getMany();
        return { count: list.length, items: list.slice(0, 6) };
    }
};
exports.AuditService = AuditService;
exports.AuditService = AuditService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_1.DataSource])
], AuditService);
let AuditController = class AuditController {
    constructor(svc) {
        this.svc = svc;
    }
    list(u, q) {
        return this.svc.list(u.bid, q);
    }
};
exports.AuditController = AuditController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], AuditController.prototype, "list", null);
exports.AuditController = AuditController = __decorate([
    (0, auth_1.Roles)('owner'),
    (0, common_1.Controller)('audit'),
    __metadata("design:paramtypes", [AuditService])
], AuditController);
let AuditModule = class AuditModule {
};
exports.AuditModule = AuditModule;
exports.AuditModule = AuditModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({
        controllers: [AuditController],
        providers: [AuditService],
        exports: [AuditService],
    })
], AuditModule);
//# sourceMappingURL=audit.module.js.map