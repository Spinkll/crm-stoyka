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
exports.PublicModule = exports.PublicController = exports.BookDto = exports.ClassBookDto = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const class_validator_1 = require("class-validator");
const entities_1 = require("../entities");
const auth_1 = require("../common/auth");
const util_1 = require("../common/util");
const time_1 = require("../common/time");
const typeorm_3 = require("typeorm");
const appointments_module_1 = require("../appointments/appointments.module");
class ClassBookDto {
}
exports.ClassBookDto = ClassBookDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: 'Укажите имя' }),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], ClassBookDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(7, { message: 'Укажите телефон' }),
    __metadata("design:type", String)
], ClassBookDto.prototype, "phone", void 0);
class BookDto {
}
exports.BookDto = BookDto;
__decorate([
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], BookDto.prototype, "serviceId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], BookDto.prototype, "staffId", void 0);
__decorate([
    (0, class_validator_1.Matches)(/^\d{4}-\d{2}-\d{2}$/),
    __metadata("design:type", String)
], BookDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], BookDto.prototype, "start", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: 'Укажите имя' }),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], BookDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(7, { message: 'Укажите телефон' }),
    __metadata("design:type", String)
], BookDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], BookDto.prototype, "comment", void 0);
let PublicController = class PublicController {
    constructor(businesses, items, users, clients, appointments, sessions, bookings, slotsSvc) {
        this.businesses = businesses;
        this.items = items;
        this.users = users;
        this.clients = clients;
        this.appointments = appointments;
        this.sessions = sessions;
        this.bookings = bookings;
        this.slotsSvc = slotsSvc;
    }
    async business(slug) {
        const b = await this.businesses.findOneBy({ slug });
        if (!b || !b.modules.onlineBooking || !(b.modules.schedule || b.modules.classes)) {
            throw new common_1.NotFoundException('Онлайн-запись для этого заведения не найдена');
        }
        return b;
    }
    async info(slug) {
        const b = await this.business(slug);
        const [services, staff] = await Promise.all([
            this.items.find({ where: { businessId: b.id, kind: 'service', active: true }, order: { sort: 'ASC', id: 'ASC' } }),
            this.users.find({ where: { businessId: b.id, bookable: true, active: true }, order: { id: 'ASC' } }),
        ]);
        return {
            business: {
                name: b.name,
                type: b.type,
                address: b.address,
                phone: b.phone,
                currency: b.currency,
                timezone: b.timezone,
                workHours: b.workHours,
                hasServices: !!b.modules.schedule,
                hasClasses: !!b.modules.classes,
            },
            services: services.map(({ id, name, description, price, duration, categoryId }) => ({
                id, name, description, price, duration, categoryId,
            })),
            staff: staff.map(({ id, name, position, color, serviceIds }) => ({ id, name, position, color, serviceIds })),
        };
    }
    async classes(slug) {
        const b = await this.business(slug);
        if (!b.modules.classes)
            return [];
        const now = (0, time_1.localNow)(b.timezone);
        const list = await this.sessions.find({
            where: { businessId: b.id, cancelled: false, date: (0, typeorm_3.Between)(now.date, (0, time_1.addDays)(now.date, 13)) },
            relations: { trainer: true, bookings: true },
            order: { date: 'ASC', start: 'ASC' },
        });
        return list
            .filter((s) => s.date > now.date || s.start > now.minutes)
            .map((s) => ({
            id: s.id,
            name: s.name,
            date: s.date,
            start: s.start,
            duration: s.duration,
            trainer: s.trainer?.name ?? null,
            free: Math.max(0, s.capacity - s.bookings.length),
            capacity: s.capacity,
        }));
    }
    async bookClass(slug, id, dto) {
        const b = await this.business(slug);
        const s = await this.sessions.findOne({ where: { id: Number(id), businessId: b.id, cancelled: false }, relations: { bookings: true } });
        if (!s)
            throw new common_1.NotFoundException('Занятие не найдено');
        const now = (0, time_1.localNow)(b.timezone);
        if (s.date < now.date || (s.date === now.date && s.start <= now.minutes))
            throw new common_1.BadRequestException('Занятие уже началось');
        const phone = (0, util_1.normalizePhone)(dto.phone);
        let client = await this.clients.findOneBy({ businessId: b.id, phone });
        if (!client) {
            client = await this.clients.save(this.clients.create({ businessId: b.id, name: dto.name.trim(), phone, tags: [], source: 'online' }));
        }
        if (s.bookings.some((x) => x.clientId === client.id))
            throw new common_1.BadRequestException('Вы уже записаны на это занятие');
        if (s.bookings.length >= s.capacity)
            throw new common_1.BadRequestException('Свободных мест не осталось');
        await this.bookings.save(this.bookings.create({ businessId: b.id, sessionId: s.id, clientId: client.id }));
        return { id: s.id, name: s.name, date: s.date, start: s.start };
    }
    async slots(slug, serviceId, date, staffId) {
        const b = await this.business(slug);
        const svc = await this.items.findOneBy({ id: Number(serviceId), businessId: b.id, kind: 'service', active: true });
        if (!svc)
            throw new common_1.NotFoundException('Услуга не найдена');
        const slots = await this.slotsSvc.slots(b, svc, date, staffId ? Number(staffId) : undefined);
        return slots.map((s) => s.start);
    }
    async book(slug, dto) {
        const b = await this.business(slug);
        const svc = await this.items.findOneBy({ id: dto.serviceId, businessId: b.id, kind: 'service', active: true });
        if (!svc)
            throw new common_1.NotFoundException('Услуга не найдена');
        const free = await this.slotsSvc.slots(b, svc, dto.date, dto.staffId);
        const slot = free.find((s) => s.start === dto.start);
        if (!slot)
            throw new common_1.BadRequestException('Это время уже занято — выберите другое');
        const staffId = dto.staffId ?? slot.staffIds[0];
        const phone = (0, util_1.normalizePhone)(dto.phone);
        let client = await this.clients.findOneBy({ businessId: b.id, phone });
        if (!client) {
            client = await this.clients.save(this.clients.create({ businessId: b.id, name: dto.name.trim(), phone, tags: [], source: 'online' }));
        }
        const appt = await this.appointments.save(this.appointments.create({
            businessId: b.id,
            clientId: client.id,
            staffId,
            serviceId: svc.id,
            date: dto.date,
            start: dto.start,
            duration: svc.duration || b.slotStep,
            price: svc.price,
            status: 'pending',
            source: 'online',
            comment: dto.comment || null,
        }));
        const staff = await this.users.findOneBy({ id: staffId });
        return { id: appt.id, date: appt.date, start: appt.start, service: svc.name, staff: staff?.name };
    }
};
exports.PublicController = PublicController;
__decorate([
    (0, common_1.Get)(':slug'),
    __param(0, (0, common_1.Param)('slug')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PublicController.prototype, "info", null);
__decorate([
    (0, common_1.Get)(':slug/classes'),
    __param(0, (0, common_1.Param)('slug')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PublicController.prototype, "classes", null);
__decorate([
    (0, common_1.Post)(':slug/classes/:id/book'),
    __param(0, (0, common_1.Param)('slug')),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, ClassBookDto]),
    __metadata("design:returntype", Promise)
], PublicController.prototype, "bookClass", null);
__decorate([
    (0, common_1.Get)(':slug/slots'),
    __param(0, (0, common_1.Param)('slug')),
    __param(1, (0, common_1.Query)('serviceId')),
    __param(2, (0, common_1.Query)('date')),
    __param(3, (0, common_1.Query)('staffId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String]),
    __metadata("design:returntype", Promise)
], PublicController.prototype, "slots", null);
__decorate([
    (0, common_1.Post)(':slug/book'),
    __param(0, (0, common_1.Param)('slug')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, BookDto]),
    __metadata("design:returntype", Promise)
], PublicController.prototype, "book", null);
exports.PublicController = PublicController = __decorate([
    (0, auth_1.Public)(),
    (0, common_1.Controller)('public'),
    __param(0, (0, typeorm_1.InjectRepository)(entities_1.Business)),
    __param(1, (0, typeorm_1.InjectRepository)(entities_1.CatalogItem)),
    __param(2, (0, typeorm_1.InjectRepository)(entities_1.User)),
    __param(3, (0, typeorm_1.InjectRepository)(entities_1.Client)),
    __param(4, (0, typeorm_1.InjectRepository)(entities_1.Appointment)),
    __param(5, (0, typeorm_1.InjectRepository)(entities_1.ClassSession)),
    __param(6, (0, typeorm_1.InjectRepository)(entities_1.ClassBooking)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        appointments_module_1.SlotsService])
], PublicController);
let PublicModule = class PublicModule {
};
exports.PublicModule = PublicModule;
exports.PublicModule = PublicModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([entities_1.Business, entities_1.CatalogItem, entities_1.User, entities_1.Client, entities_1.Appointment, entities_1.ClassSession, entities_1.ClassBooking]), appointments_module_1.AppointmentsModule],
        controllers: [PublicController],
    })
], PublicModule);
//# sourceMappingURL=public.module.js.map