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
exports.ExpensesModule = exports.ExpensesController = exports.ExpenseDto = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const class_validator_1 = require("class-validator");
const entities_1 = require("../entities");
const auth_1 = require("../common/auth");
const time_1 = require("../common/time");
const util_1 = require("../common/util");
const audit_module_1 = require("../audit/audit.module");
class ExpenseDto {
}
exports.ExpenseDto = ExpenseDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^\d{4}-\d{2}-\d{2}$/),
    __metadata("design:type", String)
], ExpenseDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(entities_1.EXPENSE_CATEGORIES),
    __metadata("design:type", String)
], ExpenseDto.prototype, "category", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    __metadata("design:type", Number)
], ExpenseDto.prototype, "amount", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['cash', 'card', 'transfer']),
    __metadata("design:type", String)
], ExpenseDto.prototype, "method", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], ExpenseDto.prototype, "comment", void 0);
let ExpensesController = class ExpensesController {
    constructor(repo, audit) {
        this.repo = repo;
        this.audit = audit;
    }
    details(e) {
        return { date: e.date, category: e.category, sum: e.amount, comment: e.comment };
    }
    list(u, from, to) {
        if (!(0, time_1.isValidDate)(from) || !(0, time_1.isValidDate)(to))
            throw new common_1.BadRequestException('Некорректный период');
        return this.repo.find({ where: { businessId: u.bid, date: (0, typeorm_2.Between)(from, to) }, order: { date: 'DESC', id: 'DESC' } });
    }
    async create(u, dto) {
        if (!dto.date || !dto.amount)
            throw new common_1.BadRequestException('Укажите дату и сумму');
        const e = await this.repo.save(this.repo.create({ category: 'other', method: 'cash', ...dto, staffId: u.sub, businessId: u.bid }));
        await this.audit.log(u, 'expense.create', 'expense', e.id, this.details(e));
        return e;
    }
    async update(u, id, dto) {
        const e = (0, util_1.orFail)(await this.repo.findOneBy({ id, businessId: u.bid }));
        const before = this.details(e);
        const saved = await this.repo.save(Object.assign(e, dto));
        const after = this.details(saved);
        await this.audit.log(u, 'expense.update', 'expense', id, { ...after, old: before.sum }, { important: before.sum !== after.sum });
        return saved;
    }
    async remove(u, id) {
        const e = (0, util_1.orFail)(await this.repo.findOneBy({ id, businessId: u.bid }));
        await this.repo.delete({ id, businessId: u.bid });
        await this.audit.log(u, 'expense.delete', 'expense', id, this.details(e));
        return { ok: true };
    }
};
exports.ExpensesController = ExpensesController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('from')),
    __param(2, (0, common_1.Query)('to')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], ExpensesController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, ExpenseDto]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, ExpenseDto]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "remove", null);
exports.ExpensesController = ExpensesController = __decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Controller)('expenses'),
    __param(0, (0, typeorm_1.InjectRepository)(entities_1.Expense)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        audit_module_1.AuditService])
], ExpensesController);
let ExpensesModule = class ExpensesModule {
};
exports.ExpensesModule = ExpensesModule;
exports.ExpensesModule = ExpensesModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([entities_1.Expense])],
        controllers: [ExpensesController],
    })
], ExpensesModule);
//# sourceMappingURL=expenses.module.js.map