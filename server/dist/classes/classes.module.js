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
exports.ClassesModule = exports.ClassesController = exports.ClassesService = exports.BookingStatusDto = exports.BookDto = exports.ClassDto = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const class_validator_1 = require("class-validator");
const crypto_1 = require("crypto");
const entities_1 = require("../entities");
const auth_1 = require("../common/auth");
const time_1 = require("../common/time");
const util_1 = require("../common/util");
const audit_module_1 = require("../audit/audit.module");
const memberships_module_1 = require("../memberships/memberships.module");
class ClassDto {
}
exports.ClassDto = ClassDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], ClassDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_, v) => v !== null),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], ClassDto.prototype, "trainerId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^\d{4}-\d{2}-\d{2}$/),
    __metadata("design:type", String)
], ClassDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(24 * 60),
    __metadata("design:type", Number)
], ClassDto.prototype, "start", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(10),
    (0, class_validator_1.Max)(300),
    __metadata("design:type", Number)
], ClassDto.prototype, "duration", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(200),
    __metadata("design:type", Number)
], ClassDto.prototype, "capacity", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ClassDto.prototype, "note", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(26),
    __metadata("design:type", Number)
], ClassDto.prototype, "repeatWeeks", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", Boolean)
], ClassDto.prototype, "applyToSeries", void 0);
class BookDto {
}
exports.BookDto = BookDto;
__decorate([
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], BookDto.prototype, "clientId", void 0);
class BookingStatusDto {
}
exports.BookingStatusDto = BookingStatusDto;
__decorate([
    (0, class_validator_1.IsIn)(['booked', 'attended', 'no_show']),
    __metadata("design:type", String)
], BookingStatusDto.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", Boolean)
], BookingStatusDto.prototype, "force", void 0);
let ClassesService = class ClassesService {
    constructor(ds, memberships, sessions, bookings, audit) {
        this.ds = ds;
        this.memberships = memberships;
        this.sessions = sessions;
        this.bookings = bookings;
        this.audit = audit;
    }
    list(bid, from, to) {
        if (!(0, time_1.isValidDate)(from) || !(0, time_1.isValidDate)(to))
            throw new common_1.BadRequestException('Некорректный период');
        return this.sessions.find({
            where: { businessId: bid, date: (0, typeorm_2.Between)(from, to) },
            relations: { trainer: true, bookings: { client: true } },
            order: { date: 'ASC', start: 'ASC' },
        });
    }
    async get(bid, id) {
        return (0, util_1.orFail)(await this.sessions.findOne({ where: { id, businessId: bid }, relations: { trainer: true, bookings: { client: true } } }), 'Занятие не найдено');
    }
    async create(bid, dto) {
        if (!dto.name?.trim() || !dto.date || dto.start === undefined)
            throw new common_1.BadRequestException('Укажите название, дату и время');
        if (dto.trainerId)
            (0, util_1.orFail)(await this.ds.getRepository(entities_1.User).findOneBy({ id: dto.trainerId, businessId: bid }), 'Сотрудник не найден');
        const weeks = dto.repeatWeeks ?? 1;
        const seriesId = weeks > 1 ? (0, crypto_1.randomUUID)() : null;
        const created = [];
        for (let w = 0; w < weeks; w++) {
            created.push(await this.sessions.save(this.sessions.create({
                businessId: bid,
                name: dto.name.trim(),
                trainerId: dto.trainerId ?? null,
                date: (0, time_1.addDays)(dto.date, w * 7),
                start: dto.start,
                duration: dto.duration ?? 60,
                capacity: dto.capacity ?? 12,
                note: dto.note || null,
                seriesId,
            })));
        }
        return created;
    }
    async update(bid, id, dto) {
        const s = await this.get(bid, id);
        const { applyToSeries, repeatWeeks, date, ...rest } = dto;
        const targets = applyToSeries && s.seriesId
            ? (await this.sessions.find({ where: { businessId: bid, seriesId: s.seriesId } })).filter((x) => x.date >= s.date)
            : [s];
        for (const x of targets) {
            Object.assign(x, rest);
            if (x.id === s.id && date)
                x.date = date;
            x.bookings = undefined;
            x.trainer = undefined;
            await this.sessions.save(x);
        }
        return this.get(bid, id);
    }
    async cancel(auth, id, cancelled) {
        const bid = auth.bid;
        const s = await this.get(bid, id);
        await this.sessions.update({ id, businessId: bid }, { cancelled });
        if (s.cancelled !== cancelled) {
            await this.audit.log(auth, cancelled ? 'class.cancel' : 'class.restore', 'class', id, {
                name: s.name,
                date: s.date,
                time: s.start,
                booked: s.bookings.length,
            });
        }
        return this.get(bid, id);
    }
    async remove(auth, id) {
        const bid = auth.bid;
        const s = await this.get(bid, id);
        if (s.bookings.some((b) => b.status === 'attended'))
            throw new common_1.BadRequestException('На занятии уже отмечены посетители — его можно только отменить');
        await this.sessions.delete({ id, businessId: bid });
        await this.audit.log(auth, 'class.delete', 'class', id, {
            name: s.name,
            date: s.date,
            time: s.start,
            booked: s.bookings.length,
        });
        return { ok: true };
    }
    async book(bid, id, clientId) {
        const s = await this.get(bid, id);
        if (s.cancelled)
            throw new common_1.BadRequestException('Занятие отменено');
        (0, util_1.orFail)(await this.ds.getRepository(entities_1.Client).findOneBy({ id: clientId, businessId: bid }), 'Клиент не найден');
        if (s.bookings.some((b) => b.clientId === clientId))
            throw new common_1.BadRequestException('Клиент уже записан на это занятие');
        if (s.bookings.length >= s.capacity)
            throw new common_1.BadRequestException({ message: 'Мест нет: все {n} заняты', params: { n: s.capacity } });
        await this.bookings.save(this.bookings.create({ businessId: bid, sessionId: s.id, clientId }));
        return this.get(bid, id);
    }
    async setStatus(auth, bookingId, dto) {
        const b = (0, util_1.orFail)(await this.bookings.findOne({ where: { id: bookingId, businessId: auth.bid }, relations: { session: true } }), 'Не найдено');
        if (dto.status === 'attended' && b.status !== 'attended') {
            const visitedToday = await this.ds.getRepository(entities_1.Visit).findOneBy({ businessId: auth.bid, clientId: b.clientId, date: b.session.date });
            if (!visitedToday) {
                try {
                    await this.memberships.checkIn(auth, { clientId: b.clientId, force: !!dto.force });
                }
                catch (e) {
                    if (e?.response?.code !== 'already')
                        throw e;
                }
            }
        }
        b.status = dto.status;
        b.session = undefined;
        await this.bookings.save(b);
        return this.get(auth.bid, b.sessionId);
    }
    async unbook(bid, bookingId) {
        const b = (0, util_1.orFail)(await this.bookings.findOneBy({ id: bookingId, businessId: bid }), 'Не найдено');
        await this.bookings.delete({ id: b.id });
        return this.get(bid, b.sessionId);
    }
};
exports.ClassesService = ClassesService;
exports.ClassesService = ClassesService = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, typeorm_1.InjectRepository)(entities_1.ClassSession)),
    __param(3, (0, typeorm_1.InjectRepository)(entities_1.ClassBooking)),
    __metadata("design:paramtypes", [typeorm_2.DataSource,
        memberships_module_1.MembershipsService,
        typeorm_2.Repository,
        typeorm_2.Repository,
        audit_module_1.AuditService])
], ClassesService);
let ClassesController = class ClassesController {
    constructor(svc) {
        this.svc = svc;
    }
    list(u, from, to) {
        return this.svc.list(u.bid, from, to);
    }
    get(u, id) {
        return this.svc.get(u.bid, id);
    }
    create(u, dto) {
        return this.svc.create(u.bid, dto);
    }
    update(u, id, dto) {
        return this.svc.update(u.bid, id, dto);
    }
    cancel(u, id) {
        return this.svc.cancel(u, id, true);
    }
    restore(u, id) {
        return this.svc.cancel(u, id, false);
    }
    remove(u, id) {
        return this.svc.remove(u, id);
    }
    book(u, id, dto) {
        return this.svc.book(u.bid, id, dto.clientId);
    }
    status(u, bid, dto) {
        return this.svc.setStatus(u, bid, dto);
    }
    unbook(u, bid) {
        return this.svc.unbook(u.bid, bid);
    }
};
exports.ClassesController = ClassesController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('from')),
    __param(2, (0, common_1.Query)('to')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], ClassesController.prototype, "list", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", void 0)
], ClassesController.prototype, "get", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Post)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, ClassDto]),
    __metadata("design:returntype", void 0)
], ClassesController.prototype, "create", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Patch)(':id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, ClassDto]),
    __metadata("design:returntype", void 0)
], ClassesController.prototype, "update", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Post)(':id/cancel'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", void 0)
], ClassesController.prototype, "cancel", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Post)(':id/restore'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", void 0)
], ClassesController.prototype, "restore", null);
__decorate([
    (0, auth_1.Manager)(),
    (0, common_1.Delete)(':id'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", void 0)
], ClassesController.prototype, "remove", null);
__decorate([
    (0, common_1.Post)(':id/bookings'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, BookDto]),
    __metadata("design:returntype", void 0)
], ClassesController.prototype, "book", null);
__decorate([
    (0, common_1.Patch)('bookings/:bid'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('bid', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number, BookingStatusDto]),
    __metadata("design:returntype", void 0)
], ClassesController.prototype, "status", null);
__decorate([
    (0, common_1.Delete)('bookings/:bid'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('bid', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", void 0)
], ClassesController.prototype, "unbook", null);
exports.ClassesController = ClassesController = __decorate([
    (0, common_1.Controller)('classes'),
    __metadata("design:paramtypes", [ClassesService])
], ClassesController);
let ClassesModule = class ClassesModule {
};
exports.ClassesModule = ClassesModule;
exports.ClassesModule = ClassesModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([entities_1.ClassSession, entities_1.ClassBooking]), memberships_module_1.MembershipsModule],
        controllers: [ClassesController],
        providers: [ClassesService],
    })
], ClassesModule);
//# sourceMappingURL=classes.module.js.map