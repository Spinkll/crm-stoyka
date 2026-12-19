"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.StaffModule = exports.StaffController = exports.StaffDto = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const bcrypt = __importStar(require("bcryptjs"));
const class_transformer_1 = require("class-transformer");
const business_module_1 = require("../business/business.module");
const class_validator_1 = require("class-validator");
const entities_1 = require("../entities");
const auth_1 = require("../common/auth");
const util_1 = require("../common/util");
const audit_module_1 = require("../audit/audit.module");
class StaffDto {
}
exports.StaffDto = StaffDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], StaffDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], StaffDto.prototype, "position", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], StaffDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^#[0-9a-fA-F]{6}$/),
    __metadata("design:type", String)
], StaffDto.prototype, "color", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], StaffDto.prototype, "commissionPercent", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], StaffDto.prototype, "bookable", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], StaffDto.prototype, "active", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.IsInt)({ each: true }),
    __metadata("design:type", Array)
], StaffDto.prototype, "serviceIds", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_, v) => v !== null),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => business_module_1.DayHoursDto),
    __metadata("design:type", Array)
], StaffDto.prototype, "schedule", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.Matches)(/^\d{4}-\d{2}-\d{2}$/, { each: true }),
    __metadata("design:type", Array)
], StaffDto.prototype, "daysOff", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['admin', 'staff']),
    __metadata("design:type", String)
], StaffDto.prototype, "role", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEmail)({}, { message: 'Укажите корректный email' }),
    __metadata("design:type", String)
], StaffDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(6, { message: 'Пароль — минимум 6 символов' }),
    __metadata("design:type", String)
], StaffDto.prototype, "password", void 0);
let StaffController = class StaffController {
    constructor(users, audit) {
        this.users = users;
        this.audit = audit;
    }
    list(u) {
        return this.users.find({ where: { businessId: u.bid }, order: { active: 'DESC', id: 'ASC' } });
    }
    async create(u, dto) {
        if (!dto.name)
            throw new common_1.BadRequestException('Укажите имя сотрудника');
        const user = this.users.create({ businessId: u.bid, serviceIds: [], role: 'staff' });
        await this.apply(u, user, dto);
        const saved = await this.users.save(user);
        await this.audit.log(u, 'staff.create', 'user', saved.id, { name: saved.name, role: saved.role });
        return this.strip(saved);
    }
    async update(u, id, dto) {
        const user = (0, util_1.orFail)(await this.users.findOneBy({ id, businessId: u.bid }), 'Сотрудник не найден');
        if (user.role === 'owner' && u.role !== 'owner')
            throw new common_1.ForbiddenException('Владельца может изменить только он сам');
        if (user.role === 'owner')
            delete dto.role;
        if (user.id === u.sub)
            delete dto.active;
        const wasRole = user.role;
        const wasActive = user.active;
        await this.apply(u, user, dto);
        const saved = await this.users.save(user);
        if (user.role !== wasRole)
            await this.audit.log(u, 'staff.role', 'user', id, { name: user.name, old: wasRole, new: user.role });
        if (dto.password)
            await this.audit.log(u, 'staff.password', 'user', id, { name: user.name });
        if (wasActive && dto.active === false)
            await this.audit.log(u, 'staff.deactivate', 'user', id, { name: user.name });
        if (!wasActive && dto.active === true)
            await this.audit.log(u, 'staff.activate', 'user', id, { name: user.name });
        return this.strip(saved);
    }
    async remove(u, id) {
        const user = (0, util_1.orFail)(await this.users.findOneBy({ id, businessId: u.bid }), 'Сотрудник не найден');
        if (user.role === 'owner' || user.id === u.sub)
            throw new common_1.ForbiddenException('Нельзя отключить этого пользователя');
        user.active = false;
        user.bookable = false;
        await this.users.save(user);
        await this.audit.log(u, 'staff.deactivate', 'user', id, { name: user.name });
        return { ok: true };
    }
    async apply(u, user, dto) {
        if (dto.schedule && dto.schedule.length !== 7)
            delete dto.schedule;
        const { password, email, role, ...rest } = dto;
        Object.assign(user, rest);
        if (role) {
            if (role === 'admin' && u.role !== 'owner')
                throw new common_1.ForbiddenException('Назначать администраторов может только владелец');
            user.role = role;
        }
        if (email !== undefined) {
            const normalized = email ? email.trim().toLowerCase() : null;
            if (normalized && (await this.users.exists({ where: { email: normalized, id: user.id ? (0, typeorm_2.Not)(user.id) : undefined } }))) {
                throw new common_1.ConflictException('Этот email уже используется');
            }
            user.email = normalized;
        }
        if (password)
            user.passwordHash = await bcrypt.hash(password, 10);
    }
    strip(user) {
        delete user.passwordHash;
        return user;
    }
};
exports.StaffController = StaffController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], StaffController.prototype, "list", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Post)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, StaffDto]),
    __metadata("design:returntype", Promise)
], StaffController.prototype, "create", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Patch)(':id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, StaffDto]),
    __metadata("design:returntype", Promise)
], StaffController.prototype, "update", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Delete)(':id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", Promise)
], StaffController.prototype, "remove", null);
exports.StaffController = StaffController = __decorate([
    (0, common_1.Controller)('staff'),
    __param(0, (0, typeorm_1.InjectRepository)(entities_1.User)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        audit_module_1.AuditService])
], StaffController);
let StaffModule = class StaffModule {
};
exports.StaffModule = StaffModule;
exports.StaffModule = StaffModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([entities_1.User])],
        controllers: [StaffController],
    })
], StaffModule);
//# sourceMappingURL=staff.module.js.map