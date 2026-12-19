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
exports.ClientsModule = exports.ClientsController = exports.BonusDto = exports.ClientDto = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const class_validator_1 = require("class-validator");
const entities_1 = require("../entities");
const auth_1 = require("../common/auth");
const util_1 = require("../common/util");
const audit_module_1 = require("../audit/audit.module");
class ClientDto {
}
exports.ClientDto = ClientDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], ClientDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ClientDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_, v) => !!v),
    (0, class_validator_1.IsEmail)({}, { message: 'Укажите корректный email' }),
    __metadata("design:type", String)
], ClientDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_, v) => !!v),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ClientDto.prototype, "birthday", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ClientDto.prototype, "notes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], ClientDto.prototype, "tags", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ClientDto.prototype, "source", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], ClientDto.prototype, "discountPercent", void 0);
class BonusDto {
}
exports.BonusDto = BonusDto;
__decorate([
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], BonusDto.prototype, "delta", void 0);
const SORTS = {
    recent: ['c.lastVisit', 'DESC'],
    spent: ['c.totalSpent', 'DESC'],
    visits: ['c.visits', 'DESC'],
    name: ['c.name', 'ASC'],
    new: ['c.createdAt', 'DESC'],
};
let ClientsController = class ClientsController {
    constructor(clients, appointments, orders, audit) {
        this.clients = clients;
        this.appointments = appointments;
        this.orders = orders;
        this.audit = audit;
    }
    async list(u, q, tag, sort = 'recent', limit = '50', offset = '0') {
        const qb = this.clients.createQueryBuilder('c').where('c.businessId = :bid', { bid: u.bid });
        if (q?.trim()) {
            const term = `%${q.trim().toLowerCase()}%`;
            const digits = q.replace(/\D/g, '');
            qb.andWhere(new typeorm_2.Brackets((w) => {
                w.where('c.search LIKE :term', { term });
                if (digits.length >= 3)
                    w.orWhere('c.phone LIKE :digits', { digits: `%${digits}%` });
            }));
        }
        if (tag)
            qb.andWhere('c.tags LIKE :tag', { tag: `%"${tag}"%` });
        const [col, dir] = SORTS[sort] ?? SORTS.recent;
        qb.orderBy(col, dir, dir === 'DESC' ? 'NULLS LAST' : undefined).addOrderBy('c.id', 'DESC');
        qb.take(Math.min(Number(limit) || 50, 200)).skip(Number(offset) || 0);
        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
    async get(u, id) {
        const client = (0, util_1.orFail)(await this.clients.findOneBy({ id, businessId: u.bid }), 'Клиент не найден');
        const [appointments, orders] = await Promise.all([
            this.appointments.find({
                where: { businessId: u.bid, clientId: id },
                relations: { service: true, staff: true },
                order: { date: 'DESC', start: 'DESC' },
                take: 50,
            }),
            this.orders.find({
                where: { businessId: u.bid, clientId: id },
                relations: { items: true },
                order: { id: 'DESC' },
                take: 50,
            }),
        ]);
        return { client, appointments, orders };
    }
    async create(u, dto) {
        if (!dto.name?.trim())
            throw new common_1.BadRequestException('Укажите имя клиента');
        const phone = (0, util_1.normalizePhone)(dto.phone);
        if (phone) {
            const existing = await this.clients.findOneBy({ businessId: u.bid, phone });
            if (existing)
                throw new common_1.BadRequestException({ message: 'Клиент с этим телефоном уже есть: {name}', params: { name: existing.name } });
        }
        return this.clients.save(this.clients.create({ tags: [], ...dto, phone, businessId: u.bid }));
    }
    async update(u, id, dto) {
        const c = (0, util_1.orFail)(await this.clients.findOneBy({ id, businessId: u.bid }), 'Клиент не найден');
        if (dto.phone !== undefined)
            dto.phone = (0, util_1.normalizePhone)(dto.phone);
        return this.clients.save(Object.assign(c, dto));
    }
    async bonus(u, id, dto) {
        const c = (0, util_1.orFail)(await this.clients.findOneBy({ id, businessId: u.bid }), 'Клиент не найден');
        const before = c.bonusBalance;
        c.bonusBalance = Math.max(0, c.bonusBalance + dto.delta);
        const saved = await this.clients.save(c);
        await this.audit.log(u, 'client.bonus', 'client', c.id, { client: c.name, delta: c.bonusBalance - before, balance: c.bonusBalance });
        return saved;
    }
    async remove(u, id) {
        const c = (0, util_1.orFail)(await this.clients.findOneBy({ id, businessId: u.bid }), 'Клиент не найден');
        await this.clients.delete({ id, businessId: u.bid });
        await this.audit.log(u, 'client.delete', 'client', id, { client: c.name, phone: c.phone, spent: c.totalSpent });
        return { ok: true };
    }
};
exports.ClientsController = ClientsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('q')),
    __param(2, (0, common_1.Query)('tag')),
    __param(3, (0, common_1.Query)('sort')),
    __param(4, (0, common_1.Query)('limit')),
    __param(5, (0, common_1.Query)('offset')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], ClientsController.prototype, "list", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", Promise)
], ClientsController.prototype, "get", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, ClientDto]),
    __metadata("design:returntype", Promise)
], ClientsController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, ClientDto]),
    __metadata("design:returntype", Promise)
], ClientsController.prototype, "update", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Post)(':id/bonus'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, BonusDto]),
    __metadata("design:returntype", Promise)
], ClientsController.prototype, "bonus", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Delete)(':id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", Promise)
], ClientsController.prototype, "remove", null);
exports.ClientsController = ClientsController = __decorate([
    (0, common_1.Controller)('clients'),
    __param(0, (0, typeorm_1.InjectRepository)(entities_1.Client)),
    __param(1, (0, typeorm_1.InjectRepository)(entities_1.Appointment)),
    __param(2, (0, typeorm_1.InjectRepository)(entities_1.Order)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        audit_module_1.AuditService])
], ClientsController);
let ClientsModule = class ClientsModule {
};
exports.ClientsModule = ClientsModule;
exports.ClientsModule = ClientsModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([entities_1.Client, entities_1.Appointment, entities_1.Order])],
        controllers: [ClientsController],
    })
], ClientsModule);
//# sourceMappingURL=clients.module.js.map