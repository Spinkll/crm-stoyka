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
var SlotsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppointmentsModule = exports.AppointmentsController = exports.AppointmentsService = exports.SlotsService = exports.CompleteDto = exports.AppointmentDto = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const entities_1 = require("../entities");
const auth_1 = require("../common/auth");
const time_1 = require("../common/time");
const util_1 = require("../common/util");
const orders_module_1 = require("../orders/orders.module");
const audit_module_1 = require("../audit/audit.module");
const ACTIVE = ['pending', 'confirmed', 'completed'];
class AppointmentDto {
}
exports.AppointmentDto = AppointmentDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_, v) => v !== null),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], AppointmentDto.prototype, "clientId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AppointmentDto.prototype, "newClientName", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AppointmentDto.prototype, "newClientPhone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], AppointmentDto.prototype, "staffId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], AppointmentDto.prototype, "serviceId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^\d{4}-\d{2}-\d{2}$/),
    __metadata("design:type", String)
], AppointmentDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(24 * 60),
    __metadata("design:type", Number)
], AppointmentDto.prototype, "start", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(5),
    (0, class_validator_1.Max)(12 * 60),
    __metadata("design:type", Number)
], AppointmentDto.prototype, "duration", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], AppointmentDto.prototype, "price", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['pending', 'confirmed', 'completed', 'cancelled', 'no_show']),
    __metadata("design:type", String)
], AppointmentDto.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AppointmentDto.prototype, "comment", void 0);
class CompleteDto extends orders_module_1.PayDto {
}
exports.CompleteDto = CompleteDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => orders_module_1.LineDto),
    __metadata("design:type", Array)
], CompleteDto.prototype, "extra", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], CompleteDto.prototype, "discountPercent", void 0);
let SlotsService = SlotsService_1 = class SlotsService {
    constructor(ds) {
        this.ds = ds;
    }
    canDo(staff, serviceId) {
        return !staff.serviceIds?.length || staff.serviceIds.includes(serviceId);
    }
    async findConflict(bid, staffId, date, start, duration, excludeId) {
        const list = await this.ds.getRepository(entities_1.Appointment).find({
            where: { businessId: bid, staffId, date, status: (0, typeorm_2.In)(ACTIVE), ...(excludeId ? { id: (0, typeorm_2.Not)(excludeId) } : {}) },
        });
        return list.find((a) => start < a.start + a.duration && a.start < start + duration) ?? null;
    }
    static hoursFor(b, staff, date) {
        if (staff.daysOff?.includes(date))
            return null;
        const day = (staff.schedule?.length === 7 ? staff.schedule : b.workHours)[(0, time_1.weekdayOf)(date)];
        if (!day || day.off)
            return null;
        return { open: (0, time_1.toMinutes)(day.open), close: (0, time_1.toMinutes)(day.close) };
    }
    async slots(b, service, date, staffId) {
        if (!(0, time_1.isValidDate)(date))
            throw new common_1.BadRequestException('Некорректная дата');
        const now = (0, time_1.localNow)(b.timezone);
        if (date < now.date)
            return [];
        const staffRepo = this.ds.getRepository(entities_1.User);
        const staff = (await staffRepo.find({ where: { businessId: b.id, active: true, bookable: true, ...(staffId ? { id: staffId } : {}) } }))
            .filter((s) => this.canDo(s, service.id))
            .map((s) => ({ s, hours: SlotsService_1.hoursFor(b, s, date) }))
            .filter((x) => x.hours);
        if (!staff.length)
            return [];
        const appts = await this.ds.getRepository(entities_1.Appointment).find({
            where: { businessId: b.id, date, status: (0, typeorm_2.In)(ACTIVE), staffId: (0, typeorm_2.In)(staff.map((x) => x.s.id)) },
        });
        const step = b.slotStep || 15;
        const duration = service.duration || step;
        const minStart = date === now.date ? now.minutes + 15 : 0;
        const open = Math.min(...staff.map((x) => x.hours.open));
        const close = Math.max(...staff.map((x) => x.hours.close));
        const result = [];
        for (let t = open; t + duration <= close; t += step) {
            if (t < minStart)
                continue;
            const free = staff
                .filter((x) => t >= x.hours.open && t + duration <= x.hours.close)
                .filter((x) => !appts.some((a) => a.staffId === x.s.id && t < a.start + a.duration && a.start < t + duration))
                .map((x) => x.s.id);
            if (free.length)
                result.push({ start: t, staffIds: free });
        }
        return result;
    }
};
exports.SlotsService = SlotsService;
exports.SlotsService = SlotsService = SlotsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_2.DataSource])
], SlotsService);
let AppointmentsService = class AppointmentsService {
    constructor(repo, ds, slotsSvc, orders, audit) {
        this.repo = repo;
        this.ds = ds;
        this.slotsSvc = slotsSvc;
        this.orders = orders;
        this.audit = audit;
    }
    apptDetails(a) {
        return { client: a.client?.name ?? null, service: a.service?.name ?? null, staff: a.staff?.name ?? null, date: a.date, time: a.start };
    }
    list(bid, from, to, staffId) {
        return this.repo.find({
            where: { businessId: bid, date: (0, typeorm_2.Between)(from, to), ...(staffId ? { staffId } : {}) },
            relations: { client: true, service: true },
            order: { date: 'ASC', start: 'ASC' },
        });
    }
    async get(bid, id) {
        return (0, util_1.orFail)(await this.repo.findOne({ where: { id, businessId: bid }, relations: { client: true, service: true, staff: true } }), 'Запись не найдена');
    }
    async create(auth, dto) {
        if (!dto.staffId || !dto.serviceId || !dto.date || dto.start === undefined) {
            throw new common_1.BadRequestException('Укажите мастера, услугу, дату и время');
        }
        const a = this.repo.create({ businessId: auth.bid, status: 'confirmed', source: 'admin' });
        await this.apply(auth.bid, a, dto);
        return this.get(auth.bid, (await this.repo.save(a)).id);
    }
    async update(auth, id, dto) {
        const a = await this.get(auth.bid, id);
        if (a.status === 'completed' && dto.status && dto.status !== 'completed') {
            throw new common_1.BadRequestException('Запись уже оплачена. Чтобы отменить — сделайте возврат чека.');
        }
        if (dto.status === 'completed' && a.status !== 'completed') {
            throw new common_1.BadRequestException('Чтобы завершить запись, проведите оплату');
        }
        const wasStatus = a.status;
        const details = this.apptDetails(a);
        a.client = undefined;
        a.service = undefined;
        a.staff = undefined;
        await this.apply(auth.bid, a, dto);
        await this.repo.save(a);
        if (dto.status && dto.status !== wasStatus && (dto.status === 'cancelled' || dto.status === 'no_show')) {
            await this.audit.log(auth, dto.status === 'cancelled' ? 'appointment.cancel' : 'appointment.no_show', 'appointment', id, details);
        }
        return this.get(auth.bid, id);
    }
    async remove(auth, id) {
        const a = await this.get(auth.bid, id);
        if (a.orderId)
            throw new common_1.BadRequestException('По записи есть чек — её можно только отменить через возврат');
        await this.repo.delete({ id: a.id });
        await this.audit.log(auth, 'appointment.delete', 'appointment', id, this.apptDetails(a));
        return { ok: true };
    }
    async complete(auth, id, dto) {
        return this.ds.transaction(async (m) => {
            const a = (0, util_1.orFail)(await m.findOne(entities_1.Appointment, { where: { id, businessId: auth.bid } }), 'Запись не найдена');
            if (a.orderId || a.status === 'completed')
                throw new common_1.BadRequestException('Запись уже оплачена');
            if (a.status === 'cancelled')
                throw new common_1.BadRequestException('Запись отменена');
            const items = [];
            if (a.serviceId)
                items.push({ itemId: a.serviceId, qty: 1, staffId: a.staffId, price: a.price });
            items.push(...(dto.extra ?? []));
            if (!items.length)
                throw new common_1.BadRequestException('Нечего оплачивать');
            const order = await this.orders.create(auth, {
                items,
                clientId: a.clientId,
                staffId: a.staffId,
                appointmentId: a.id,
                type: 'sale',
                discountPercent: dto.discountPercent,
                pay: { method: dto.method, bonusUsed: dto.bonusUsed },
            }, m);
            a.status = 'completed';
            a.orderId = order.id;
            await m.save(a);
            return { appointment: a, order: await this.orders.get(auth.bid, order.id, m) };
        });
    }
    async apply(bid, a, dto) {
        const m = this.ds.manager;
        if (dto.newClientName?.trim()) {
            const phone = (0, util_1.normalizePhone)(dto.newClientPhone);
            let client = phone ? await m.findOneBy(entities_1.Client, { businessId: bid, phone }) : null;
            if (!client) {
                client = await m.save(m.create(entities_1.Client, { businessId: bid, name: dto.newClientName.trim(), phone, tags: [], source: 'phone' }));
            }
            a.clientId = client.id;
        }
        else if (dto.clientId !== undefined) {
            if (dto.clientId)
                (0, util_1.orFail)(await m.findOneBy(entities_1.Client, { id: dto.clientId, businessId: bid }), 'Клиент не найден');
            a.clientId = dto.clientId;
        }
        if (dto.serviceId !== undefined && dto.serviceId !== a.serviceId) {
            const svc = (0, util_1.orFail)(await m.findOneBy(entities_1.CatalogItem, { id: dto.serviceId, businessId: bid }), 'Услуга не найдена');
            a.serviceId = svc.id;
            if (dto.duration === undefined)
                a.duration = svc.duration || 30;
            if (dto.price === undefined)
                a.price = svc.price;
        }
        if (dto.staffId !== undefined) {
            (0, util_1.orFail)(await m.findOneBy(entities_1.User, { id: dto.staffId, businessId: bid }), 'Сотрудник не найден');
            a.staffId = dto.staffId;
        }
        for (const k of ['date', 'start', 'duration', 'price', 'status', 'comment']) {
            if (dto[k] !== undefined)
                a[k] = dto[k];
        }
        if (a.status !== 'cancelled' && a.status !== 'no_show') {
            const conflict = await this.slotsSvc.findConflict(bid, a.staffId, a.date, a.start, a.duration, a.id);
            if (conflict) {
                const t = `${String(Math.floor(conflict.start / 60)).padStart(2, '0')}:${String(conflict.start % 60).padStart(2, '0')}`;
                throw new common_1.BadRequestException({ message: 'У мастера уже есть запись на {time} — выберите другое время', params: { time: t } });
            }
        }
    }
};
exports.AppointmentsService = AppointmentsService;
exports.AppointmentsService = AppointmentsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(entities_1.Appointment)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.DataSource,
        SlotsService,
        orders_module_1.OrdersService,
        audit_module_1.AuditService])
], AppointmentsService);
let AppointmentsController = class AppointmentsController {
    constructor(svc, slotsSvc, ds) {
        this.svc = svc;
        this.slotsSvc = slotsSvc;
        this.ds = ds;
    }
    list(u, from, to, staffId) {
        if (!(0, time_1.isValidDate)(from) || !(0, time_1.isValidDate)(to))
            throw new common_1.BadRequestException('Укажите период: from и to в формате YYYY-MM-DD');
        return this.svc.list(u.bid, from, to, staffId ? Number(staffId) : undefined);
    }
    async slots(u, serviceId, date, staffId) {
        const b = (0, util_1.orFail)(await this.ds.getRepository(entities_1.Business).findOneBy({ id: u.bid }));
        const svc = (0, util_1.orFail)(await this.ds.getRepository(entities_1.CatalogItem).findOneBy({ id: Number(serviceId), businessId: u.bid }), 'Услуга не найдена');
        return this.slotsSvc.slots(b, svc, date, staffId ? Number(staffId) : undefined);
    }
    get(u, id) {
        return this.svc.get(u.bid, id);
    }
    create(u, dto) {
        return this.svc.create(u, dto);
    }
    update(u, id, dto) {
        return this.svc.update(u, id, dto);
    }
    complete(u, id, dto) {
        return this.svc.complete(u, id, dto);
    }
    remove(u, id) {
        return this.svc.remove(u, id);
    }
};
exports.AppointmentsController = AppointmentsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('from')),
    __param(2, (0, common_1.Query)('to')),
    __param(3, (0, common_1.Query)('staffId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, String]),
    __metadata("design:returntype", void 0)
], AppointmentsController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('slots'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('serviceId')),
    __param(2, (0, common_1.Query)('date')),
    __param(3, (0, common_1.Query)('staffId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, String]),
    __metadata("design:returntype", Promise)
], AppointmentsController.prototype, "slots", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", void 0)
], AppointmentsController.prototype, "get", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, AppointmentDto]),
    __metadata("design:returntype", void 0)
], AppointmentsController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, AppointmentDto]),
    __metadata("design:returntype", void 0)
], AppointmentsController.prototype, "update", null);
__decorate([
    (0, common_1.Post)(':id/complete'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, CompleteDto]),
    __metadata("design:returntype", void 0)
], AppointmentsController.prototype, "complete", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", void 0)
], AppointmentsController.prototype, "remove", null);
exports.AppointmentsController = AppointmentsController = __decorate([
    (0, common_1.Controller)('appointments'),
    __metadata("design:paramtypes", [AppointmentsService,
        SlotsService,
        typeorm_2.DataSource])
], AppointmentsController);
let AppointmentsModule = class AppointmentsModule {
};
exports.AppointmentsModule = AppointmentsModule;
exports.AppointmentsModule = AppointmentsModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([entities_1.Appointment]), orders_module_1.OrdersModule],
        controllers: [AppointmentsController],
        providers: [AppointmentsService, SlotsService],
        exports: [SlotsService],
    })
], AppointmentsModule);
//# sourceMappingURL=appointments.module.js.map