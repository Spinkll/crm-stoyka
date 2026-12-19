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
exports.ShiftsModule = exports.ShiftsController = exports.ShiftsService = exports.CloseShiftDto = exports.CashDto = exports.OpenShiftDto = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const class_validator_1 = require("class-validator");
const entities_1 = require("../entities");
const auth_1 = require("../common/auth");
const time_1 = require("../common/time");
const util_1 = require("../common/util");
const audit_module_1 = require("../audit/audit.module");
class OpenShiftDto {
}
exports.OpenShiftDto = OpenShiftDto;
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], OpenShiftDto.prototype, "openingCash", void 0);
class CashDto {
}
exports.CashDto = CashDto;
__decorate([
    (0, class_validator_1.IsIn)(['in', 'out']),
    __metadata("design:type", String)
], CashDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    __metadata("design:type", Number)
], CashDto.prototype, "amount", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(200),
    __metadata("design:type", String)
], CashDto.prototype, "comment", void 0);
class CloseShiftDto {
}
exports.CloseShiftDto = CloseShiftDto;
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], CloseShiftDto.prototype, "closingCash", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], CloseShiftDto.prototype, "comment", void 0);
let ShiftsService = class ShiftsService {
    constructor(ds, shifts, moves, audit) {
        this.ds = ds;
        this.shifts = shifts;
        this.moves = moves;
        this.audit = audit;
    }
    async business(bid) {
        return (0, util_1.orFail)(await this.ds.getRepository(entities_1.Business).findOneBy({ id: bid }));
    }
    open(bid) {
        return this.shifts.findOne({ where: { businessId: bid, status: 'open' }, relations: { opener: true, movements: true } });
    }
    async totals(s, untilLocal) {
        const orders = (await this.ds.getRepository(entities_1.Order).find({ where: { businessId: s.businessId, paymentStatus: 'paid', paidAt: (0, typeorm_2.MoreThanOrEqual)(s.openedLocal) } })).filter((o) => o.paidAt <= untilLocal);
        const by = (m) => orders.filter((o) => o.paymentMethod === m).reduce((x, o) => x + o.total, 0);
        const moves = s.movements ?? (await this.moves.find({ where: { shiftId: s.id } }));
        const cashIn = moves.filter((m) => m.type === 'in').reduce((x, m) => x + m.amount, 0);
        const cashOut = moves.filter((m) => m.type === 'out').reduce((x, m) => x + m.amount, 0);
        const opened = new Date(s.openedAt).getTime() - 1000;
        const cashExpenses = (await this.ds.getRepository(entities_1.Expense).find({ where: { businessId: s.businessId, method: 'cash', date: (0, typeorm_2.MoreThanOrEqual)(s.openedLocal.slice(0, 10)) } }))
            .filter((e) => new Date(e.createdAt).getTime() >= opened)
            .reduce((x, e) => x + e.amount, 0);
        const cash = by('cash');
        return {
            receipts: orders.length,
            revenue: orders.reduce((x, o) => x + o.total, 0),
            cash,
            card: by('card'),
            transfer: by('transfer'),
            cashIn,
            cashOut,
            cashExpenses,
            expectedCash: s.openingCash + cash + cashIn - cashOut - cashExpenses,
        };
    }
    async current(bid) {
        const s = await this.open(bid);
        if (!s)
            return { shift: null };
        const b = await this.business(bid);
        return { shift: s, totals: await this.totals(s, (0, time_1.localStamp)(b.timezone)) };
    }
    async openShift(auth, dto) {
        if (await this.open(auth.bid))
            throw new common_1.BadRequestException('Смена уже открыта');
        const b = await this.business(auth.bid);
        const s = await this.shifts.save(this.shifts.create({ businessId: auth.bid, openedBy: auth.sub, openedLocal: (0, time_1.localStamp)(b.timezone), openingCash: dto.openingCash }));
        await this.audit.log(auth, 'shift.open', 'shift', s.id, { cash: dto.openingCash });
        return this.current(auth.bid);
    }
    async cash(auth, dto) {
        const s = await this.open(auth.bid);
        if (!s)
            throw new common_1.BadRequestException('Сначала откройте смену');
        const b = await this.business(auth.bid);
        await this.moves.save(this.moves.create({ businessId: auth.bid, shiftId: s.id, type: dto.type, amount: dto.amount, comment: dto.comment || null, staffId: auth.sub, local: (0, time_1.localStamp)(b.timezone) }));
        await this.audit.log(auth, dto.type === 'out' ? 'cash.out' : 'cash.in', 'shift', s.id, { sum: dto.amount, comment: dto.comment || null });
        return this.current(auth.bid);
    }
    async close(auth, dto) {
        const s = await this.open(auth.bid);
        if (!s)
            throw new common_1.BadRequestException('Открытой смены нет');
        const b = await this.business(auth.bid);
        const now = (0, time_1.localStamp)(b.timezone);
        const totals = await this.totals(s, now);
        s.status = 'closed';
        s.closedBy = auth.sub;
        s.closedLocal = now;
        s.closingCash = dto.closingCash;
        s.expectedCash = totals.expectedCash;
        s.summary = { ...totals, difference: dto.closingCash - totals.expectedCash };
        s.comment = dto.comment || null;
        s.movements = undefined;
        s.opener = undefined;
        await this.shifts.save(s);
        const diff = s.summary.difference;
        await this.audit.log(auth, 'shift.close', 'shift', s.id, { expected: totals.expectedCash, counted: dto.closingCash, diff, comment: s.comment }, { important: diff !== 0 });
        return this.shifts.findOne({ where: { id: s.id }, relations: { opener: true, closer: true } });
    }
    history(bid, limit = 20) {
        return this.shifts.find({
            where: { businessId: bid, status: 'closed' },
            relations: { opener: true, closer: true },
            order: { id: 'DESC' },
            take: Math.min(limit, 100),
        });
    }
};
exports.ShiftsService = ShiftsService;
exports.ShiftsService = ShiftsService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, typeorm_1.InjectRepository)(entities_1.Shift)),
    __param(2, (0, typeorm_1.InjectRepository)(entities_1.CashMovement)),
    __metadata("design:paramtypes", [typeorm_2.DataSource,
        typeorm_2.Repository,
        typeorm_2.Repository,
        audit_module_1.AuditService])
], ShiftsService);
let ShiftsController = class ShiftsController {
    constructor(svc) {
        this.svc = svc;
    }
    current(u) {
        return this.svc.current(u.bid);
    }
    history(u, limit) {
        return this.svc.history(u.bid, Number(limit) || 20);
    }
    open(u, dto) {
        return this.svc.openShift(u, dto);
    }
    cash(u, dto) {
        return this.svc.cash(u, dto);
    }
    close(u, dto) {
        return this.svc.close(u, dto);
    }
};
exports.ShiftsController = ShiftsController;
__decorate([
    (0, common_1.Get)('current'),
    __param(0, (0, auth_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ShiftsController.prototype, "current", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ShiftsController.prototype, "history", null);
__decorate([
    (0, common_1.Post)('open'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, OpenShiftDto]),
    __metadata("design:returntype", void 0)
], ShiftsController.prototype, "open", null);
__decorate([
    (0, common_1.Post)('cash'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CashDto]),
    __metadata("design:returntype", void 0)
], ShiftsController.prototype, "cash", null);
__decorate([
    (0, common_1.Post)('close'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CloseShiftDto]),
    __metadata("design:returntype", void 0)
], ShiftsController.prototype, "close", null);
exports.ShiftsController = ShiftsController = __decorate([
    (0, common_1.Controller)('shifts'),
    __metadata("design:paramtypes", [ShiftsService])
], ShiftsController);
let ShiftsModule = class ShiftsModule {
};
exports.ShiftsModule = ShiftsModule;
exports.ShiftsModule = ShiftsModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([entities_1.Shift, entities_1.CashMovement])],
        controllers: [ShiftsController],
        providers: [ShiftsService],
    })
], ShiftsModule);
//# sourceMappingURL=shifts.module.js.map