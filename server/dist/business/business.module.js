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
exports.BusinessModule = exports.BusinessController = exports.UpdateBusinessDto = exports.ModulesDto = exports.DayHoursDto = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const entities_1 = require("../entities");
const auth_1 = require("../common/auth");
const util_1 = require("../common/util");
const audit_module_1 = require("../audit/audit.module");
class DayHoursDto {
}
exports.DayHoursDto = DayHoursDto;
__decorate([
    (0, class_validator_1.Matches)(/^\d{2}:\d{2}$/),
    __metadata("design:type", String)
], DayHoursDto.prototype, "open", void 0);
__decorate([
    (0, class_validator_1.Matches)(/^\d{2}:\d{2}$/),
    __metadata("design:type", String)
], DayHoursDto.prototype, "close", void 0);
__decorate([
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], DayHoursDto.prototype, "off", void 0);
class ModulesDto {
}
exports.ModulesDto = ModulesDto;
__decorate([
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ModulesDto.prototype, "schedule", void 0);
__decorate([
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ModulesDto.prototype, "pos", void 0);
__decorate([
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ModulesDto.prototype, "kitchen", void 0);
__decorate([
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ModulesDto.prototype, "loyalty", void 0);
__decorate([
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ModulesDto.prototype, "onlineBooking", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ModulesDto.prototype, "memberships", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ModulesDto.prototype, "classes", void 0);
class UpdateBusinessDto {
}
exports.UpdateBusinessDto = UpdateBusinessDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], UpdateBusinessDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['barbershop', 'spa', 'beauty', 'cafe', 'coffee', 'gym', 'other']),
    __metadata("design:type", String)
], UpdateBusinessDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(3),
    __metadata("design:type", String)
], UpdateBusinessDto.prototype, "currency", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['ru', 'uk', 'en']),
    __metadata("design:type", String)
], UpdateBusinessDto.prototype, "locale", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateBusinessDto.prototype, "timezone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateBusinessDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateBusinessDto.prototype, "address", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => DayHoursDto),
    __metadata("design:type", Array)
], UpdateBusinessDto.prototype, "workHours", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => ModulesDto),
    __metadata("design:type", ModulesDto)
], UpdateBusinessDto.prototype, "modules", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(50),
    __metadata("design:type", Number)
], UpdateBusinessDto.prototype, "bonusPercent", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], UpdateBusinessDto.prototype, "bonusMaxPayPercent", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)([5, 10, 15, 20, 30, 60]),
    __metadata("design:type", Number)
], UpdateBusinessDto.prototype, "slotStep", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], UpdateBusinessDto.prototype, "templates", void 0);
let BusinessController = class BusinessController {
    constructor(repo, audit) {
        this.repo = repo;
        this.audit = audit;
    }
    async get(u) {
        return (0, util_1.orFail)(await this.repo.findOneBy({ id: u.bid }));
    }
    async update(u, dto) {
        const b = (0, util_1.orFail)(await this.repo.findOneBy({ id: u.bid }));
        if (dto.workHours && dto.workHours.length !== 7)
            delete dto.workHours;
        const before = JSON.parse(JSON.stringify(b));
        Object.assign(b, dto);
        const saved = await this.repo.save(b);
        const changed = Object.keys(dto).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(dto[k]));
        if (changed.length) {
            this.audit.forget(u.bid);
            await this.audit.log(u, 'settings.update', 'business', u.bid, { keys: changed });
        }
        return saved;
    }
};
exports.BusinessController = BusinessController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], BusinessController.prototype, "get", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Patch)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, UpdateBusinessDto]),
    __metadata("design:returntype", Promise)
], BusinessController.prototype, "update", null);
exports.BusinessController = BusinessController = __decorate([
    (0, common_1.Controller)('business'),
    __param(0, (0, typeorm_1.InjectRepository)(entities_1.Business)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        audit_module_1.AuditService])
], BusinessController);
let BusinessModule = class BusinessModule {
};
exports.BusinessModule = BusinessModule;
exports.BusinessModule = BusinessModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([entities_1.Business])],
        controllers: [BusinessController],
    })
], BusinessModule);
//# sourceMappingURL=business.module.js.map