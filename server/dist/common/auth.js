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
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthGuard = exports.CurrentUser = exports.Manager = exports.Roles = exports.Public = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const jwt_1 = require("@nestjs/jwt");
const IS_PUBLIC = 'isPublic';
const ROLES = 'roles';
const Public = () => (0, common_1.SetMetadata)(IS_PUBLIC, true);
exports.Public = Public;
const Roles = (...roles) => (0, common_1.SetMetadata)(ROLES, roles);
exports.Roles = Roles;
const Manager = () => (0, exports.Roles)('owner', 'admin');
exports.Manager = Manager;
exports.CurrentUser = (0, common_1.createParamDecorator)((_, ctx) => ctx.switchToHttp().getRequest().user);
let AuthGuard = class AuthGuard {
    constructor(jwt, reflector) {
        this.jwt = jwt;
        this.reflector = reflector;
    }
    async canActivate(ctx) {
        const targets = [ctx.getHandler(), ctx.getClass()];
        if (this.reflector.getAllAndOverride(IS_PUBLIC, targets))
            return true;
        const req = ctx.switchToHttp().getRequest();
        const header = req.headers.authorization || '';
        const token = header.startsWith('Bearer ') ? header.slice(7) : null;
        if (!token)
            throw new common_1.UnauthorizedException('Требуется вход в систему');
        try {
            req.user = await this.jwt.verifyAsync(token);
        }
        catch {
            throw new common_1.UnauthorizedException('Сессия истекла, войдите снова');
        }
        const roles = this.reflector.getAllAndOverride(ROLES, targets);
        if (roles?.length && !roles.includes(req.user.role)) {
            throw new common_1.ForbiddenException('Недостаточно прав для этого действия');
        }
        return true;
    }
};
exports.AuthGuard = AuthGuard;
exports.AuthGuard = AuthGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [jwt_1.JwtService,
        core_1.Reflector])
], AuthGuard);
//# sourceMappingURL=auth.js.map