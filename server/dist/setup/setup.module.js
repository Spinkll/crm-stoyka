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
exports.SetupModule = exports.SetupController = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const entities_1 = require("../entities");
const auth_1 = require("../common/auth");
const presets_1 = require("../presets/presets");
const auth_module_1 = require("../auth/auth.module");
let SetupController = class SetupController {
    constructor(businesses) {
        this.businesses = businesses;
    }
    async status() {
        const count = await this.businesses.count();
        return { needsSetup: count === 0, allowSignup: count === 0 || (0, auth_module_1.signupAllowed)() };
    }
    presets(q) {
        const locale = q === 'uk' || q === 'en' ? q : 'ru';
        return Object.keys(presets_1.PRESETS).map((type) => {
            const p = presets_1.PRESETS[type];
            return {
                type,
                modules: p.modules,
                hours: p.hours,
                staffPosition: (0, presets_1.pick)(p.staffPosition, locale),
                categories: p.categories.map((c) => ({
                    name: (0, presets_1.pick)(c.name, locale),
                    kind: c.kind,
                    count: c.items.length,
                    sample: c.items.slice(0, 3).map((i) => (0, presets_1.pick)(i.name, locale)),
                })),
            };
        });
    }
};
exports.SetupController = SetupController;
__decorate([
    (0, common_1.Get)('status'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], SetupController.prototype, "status", null);
__decorate([
    (0, common_1.Get)('presets'),
    __param(0, (0, common_1.Query)('locale')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], SetupController.prototype, "presets", null);
exports.SetupController = SetupController = __decorate([
    (0, auth_1.Public)(),
    (0, common_1.Controller)('setup'),
    __param(0, (0, typeorm_1.InjectRepository)(entities_1.Business)),
    __metadata("design:paramtypes", [typeorm_2.Repository])
], SetupController);
let SetupModule = class SetupModule {
};
exports.SetupModule = SetupModule;
exports.SetupModule = SetupModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([entities_1.Business])],
        controllers: [SetupController],
    })
], SetupModule);
//# sourceMappingURL=setup.module.js.map