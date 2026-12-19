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
exports.AuthModule = exports.AuthController = exports.AuthService = exports.LoginDto = exports.RegisterDto = exports.signupAllowed = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const jwt_1 = require("@nestjs/jwt");
const typeorm_2 = require("typeorm");
const bcrypt = __importStar(require("bcryptjs"));
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const business_module_1 = require("../business/business.module");
const entities_1 = require("../entities");
const auth_1 = require("../common/auth");
const setup_service_1 = require("../presets/setup.service");
const util_1 = require("../common/util");
const audit_module_1 = require("../audit/audit.module");
const signupAllowed = () => process.env.ALLOW_SIGNUP === 'true';
exports.signupAllowed = signupAllowed;
const TYPES = ['barbershop', 'spa', 'beauty', 'cafe', 'coffee', 'gym', 'other'];
class RegisterDto {
}
exports.RegisterDto = RegisterDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: 'Название заведения — минимум 2 символа' }),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], RegisterDto.prototype, "businessName", void 0);
__decorate([
    (0, class_validator_1.IsIn)(TYPES, { message: 'Выберите тип заведения' }),
    __metadata("design:type", String)
], RegisterDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: 'Укажите ваше имя' }),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], RegisterDto.prototype, "ownerName", void 0);
__decorate([
    (0, class_validator_1.IsEmail)({}, { message: 'Укажите корректный email' }),
    __metadata("design:type", String)
], RegisterDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(6, { message: 'Пароль — минимум 6 символов' }),
    __metadata("design:type", String)
], RegisterDto.prototype, "password", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], RegisterDto.prototype, "demo", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], RegisterDto.prototype, "timezone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], RegisterDto.prototype, "currency", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['ru', 'uk', 'en']),
    __metadata("design:type", String)
], RegisterDto.prototype, "locale", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => business_module_1.ModulesDto),
    __metadata("design:type", business_module_1.ModulesDto)
], RegisterDto.prototype, "modules", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => business_module_1.DayHoursDto),
    __metadata("design:type", Array)
], RegisterDto.prototype, "workHours", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], RegisterDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(200),
    __metadata("design:type", String)
], RegisterDto.prototype, "address", void 0);
class LoginDto {
}
exports.LoginDto = LoginDto;
__decorate([
    (0, class_validator_1.IsEmail)({}, { message: 'Укажите корректный email' }),
    __metadata("design:type", String)
], LoginDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsString)({ message: 'Введите пароль' }),
    __metadata("design:type", String)
], LoginDto.prototype, "password", void 0);
let AuthService = class AuthService {
    constructor(users, businesses, jwt, setup, audit) {
        this.users = users;
        this.businesses = businesses;
        this.jwt = jwt;
        this.setup = setup;
        this.audit = audit;
    }
    async register(dto) {
        if (!(0, exports.signupAllowed)() && (await this.businesses.count()) > 0) {
            throw new common_1.ForbiddenException('Регистрация новых заведений закрыта');
        }
        const email = dto.email.trim().toLowerCase();
        if (await this.users.exists({ where: { email } })) {
            throw new common_1.ConflictException('Пользователь с таким email уже зарегистрирован');
        }
        const { owner } = await this.setup.createBusiness({ ...dto, email });
        return this.session(owner);
    }
    async login(dto) {
        const user = await this.users
            .createQueryBuilder('u')
            .addSelect('u.passwordHash')
            .where('u.email = :email', { email: dto.email.trim().toLowerCase() })
            .getOne();
        if (!user || !user.passwordHash || !user.active || !(await bcrypt.compare(dto.password, user.passwordHash))) {
            if (user)
                await this.audit.log({ sub: user.id, bid: user.businessId }, 'auth.failed', 'user', user.id, { name: user.name, inactive: !user.active });
            throw new common_1.UnauthorizedException('Неверный email или пароль');
        }
        await this.audit.log({ sub: user.id, bid: user.businessId }, 'auth.login', 'user', user.id, { name: user.name });
        return this.session(user);
    }
    async me(auth) {
        const user = (0, util_1.orFail)(await this.users.findOne({ where: { id: auth.sub, businessId: auth.bid } }));
        const business = (0, util_1.orFail)(await this.businesses.findOneBy({ id: auth.bid }));
        return { user, business };
    }
    async session(user) {
        const payload = { sub: user.id, bid: user.businessId, role: user.role };
        const token = await this.jwt.signAsync(payload);
        delete user.passwordHash;
        const business = await this.businesses.findOneBy({ id: user.businessId });
        return { token, user, business };
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(entities_1.User)),
    __param(1, (0, typeorm_1.InjectRepository)(entities_1.Business)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        jwt_1.JwtService,
        setup_service_1.SetupService,
        audit_module_1.AuditService])
], AuthService);
let AuthController = class AuthController {
    constructor(auth) {
        this.auth = auth;
    }
    register(dto) {
        return this.auth.register(dto);
    }
    login(dto) {
        return this.auth.login(dto);
    }
    me(user) {
        return this.auth.me(user);
    }
};
exports.AuthController = AuthController;
__decorate([
    (0, auth_1.Public)(),
    (0, common_1.Post)('register'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [RegisterDto]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "register", null);
__decorate([
    (0, auth_1.Public)(),
    (0, common_1.Post)('login'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [LoginDto]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "login", null);
__decorate([
    (0, common_1.Get)('me'),
    __param(0, (0, auth_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "me", null);
exports.AuthController = AuthController = __decorate([
    (0, common_1.Controller)('auth'),
    __metadata("design:paramtypes", [AuthService])
], AuthController);
let AuthModule = class AuthModule {
};
exports.AuthModule = AuthModule;
exports.AuthModule = AuthModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([entities_1.User, entities_1.Business])],
        controllers: [AuthController],
        providers: [AuthService, setup_service_1.SetupService],
    })
], AuthModule);
//# sourceMappingURL=auth.module.js.map