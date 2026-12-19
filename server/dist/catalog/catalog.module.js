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
exports.CatalogModule = exports.CatalogController = exports.ItemDto = exports.CategoryDto = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const class_validator_1 = require("class-validator");
const entities_1 = require("../entities");
const auth_1 = require("../common/auth");
const util_1 = require("../common/util");
const audit_module_1 = require("../audit/audit.module");
class CategoryDto {
}
exports.CategoryDto = CategoryDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], CategoryDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['service', 'product', 'membership']),
    __metadata("design:type", String)
], CategoryDto.prototype, "kind", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], CategoryDto.prototype, "sort", void 0);
class ItemDto {
}
exports.ItemDto = ItemDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], ItemDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['service', 'product', 'membership']),
    __metadata("design:type", String)
], ItemDto.prototype, "kind", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_, v) => v !== null),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], ItemDto.prototype, "categoryId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ItemDto.prototype, "description", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], ItemDto.prototype, "price", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], ItemDto.prototype, "cost", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(24 * 60),
    __metadata("design:type", Number)
], ItemDto.prototype, "duration", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_, v) => v !== null),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], ItemDto.prototype, "stock", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ItemDto.prototype, "active", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], ItemDto.prototype, "sort", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_, v) => v !== null),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(3660),
    __metadata("design:type", Number)
], ItemDto.prototype, "validDays", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_, v) => v !== null),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(1000),
    __metadata("design:type", Number)
], ItemDto.prototype, "visits", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(365),
    __metadata("design:type", Number)
], ItemDto.prototype, "freezeDays", void 0);
let CatalogController = class CatalogController {
    constructor(categories, items, audit) {
        this.categories = categories;
        this.items = items;
        this.audit = audit;
    }
    async list(u) {
        const [categories, items] = await Promise.all([
            this.categories.find({ where: { businessId: u.bid }, order: { sort: 'ASC', id: 'ASC' } }),
            this.items.find({ where: { businessId: u.bid }, order: { sort: 'ASC', id: 'ASC' } }),
        ]);
        return { categories, items };
    }
    createCategory(u, dto) {
        return this.categories.save(this.categories.create({ kind: 'service', name: 'Новая категория', ...dto, businessId: u.bid }));
    }
    async updateCategory(u, id, dto) {
        const c = (0, util_1.orFail)(await this.categories.findOneBy({ id, businessId: u.bid }), 'Категория не найдена');
        return this.categories.save(Object.assign(c, dto));
    }
    async removeCategory(u, id) {
        (0, util_1.orFail)(await this.categories.findOneBy({ id, businessId: u.bid }), 'Категория не найдена');
        await this.items.update({ businessId: u.bid, categoryId: id }, { categoryId: null });
        await this.categories.delete({ id, businessId: u.bid });
        return { ok: true };
    }
    createItem(u, dto) {
        return this.items.save(this.items.create({ kind: 'service', name: 'Новая позиция', ...dto, businessId: u.bid }));
    }
    async updateItem(u, id, dto) {
        const it = (0, util_1.orFail)(await this.items.findOneBy({ id, businessId: u.bid }), 'Позиция не найдена');
        const oldPrice = it.price;
        const saved = await this.items.save(Object.assign(it, dto));
        if (dto.price !== undefined && dto.price !== oldPrice) {
            await this.audit.log(u, 'item.price', 'item', id, { name: it.name, old: oldPrice, new: dto.price });
        }
        return saved;
    }
    async removeItem(u, id) {
        const it = (0, util_1.orFail)(await this.items.findOneBy({ id, businessId: u.bid }), 'Позиция не найдена');
        it.active = false;
        await this.items.save(it);
        await this.audit.log(u, 'item.hide', 'item', id, { name: it.name });
        return { ok: true };
    }
};
exports.CatalogController = CatalogController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], CatalogController.prototype, "list", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Post)('categories'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CategoryDto]),
    __metadata("design:returntype", void 0)
], CatalogController.prototype, "createCategory", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Patch)('categories/:id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, CategoryDto]),
    __metadata("design:returntype", Promise)
], CatalogController.prototype, "updateCategory", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Delete)('categories/:id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", Promise)
], CatalogController.prototype, "removeCategory", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Post)('items'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, ItemDto]),
    __metadata("design:returntype", void 0)
], CatalogController.prototype, "createItem", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Patch)('items/:id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, ItemDto]),
    __metadata("design:returntype", Promise)
], CatalogController.prototype, "updateItem", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Delete)('items/:id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", Promise)
], CatalogController.prototype, "removeItem", null);
exports.CatalogController = CatalogController = __decorate([
    (0, common_1.Controller)('catalog'),
    __param(0, (0, typeorm_1.InjectRepository)(entities_1.Category)),
    __param(1, (0, typeorm_1.InjectRepository)(entities_1.CatalogItem)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        audit_module_1.AuditService])
], CatalogController);
let CatalogModule = class CatalogModule {
};
exports.CatalogModule = CatalogModule;
exports.CatalogModule = CatalogModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([entities_1.Category, entities_1.CatalogItem])],
        controllers: [CatalogController],
    })
], CatalogModule);
//# sourceMappingURL=catalog.module.js.map