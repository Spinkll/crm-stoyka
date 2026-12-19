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
exports.RemindersModule = exports.RemindersController = exports.SentDto = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const class_validator_1 = require("class-validator");
const entities_1 = require("../entities");
const auth_1 = require("../common/auth");
const time_1 = require("../common/time");
const util_1 = require("../common/util");
const memberships_module_1 = require("../memberships/memberships.module");
class SentDto {
}
exports.SentDto = SentDto;
__decorate([
    (0, class_validator_1.IsIn)(['appointment', 'class', 'membership', 'birthday', 'lapsed']),
    __metadata("design:type", String)
], SentDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], SentDto.prototype, "refKey", void 0);
__decorate([
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], SentDto.prototype, "clientId", void 0);
__decorate([
    (0, class_validator_1.IsIn)(['viber', 'telegram', 'whatsapp', 'sms', 'copy']),
    __metadata("design:type", String)
], SentDto.prototype, "channel", void 0);
const pickClient = (c) => ({ id: c.id, name: c.name, phone: c.phone });
let RemindersController = class RemindersController {
    constructor(ds, logs) {
        this.ds = ds;
        this.logs = logs;
    }
    async list(u) {
        const b = (0, util_1.orFail)(await this.ds.getRepository(entities_1.Business).findOneBy({ id: u.bid }));
        const today = (0, time_1.localNow)(b.timezone).date;
        const tomorrow = (0, time_1.addDays)(today, 1);
        const appointments = b.modules.schedule
            ? await this.ds.getRepository(entities_1.Appointment).find({
                where: { businessId: u.bid, date: tomorrow, status: (0, typeorm_2.In)(['pending', 'confirmed']), clientId: (0, typeorm_2.Not)((0, typeorm_2.IsNull)()) },
                relations: { client: true, service: true, staff: true },
                order: { start: 'ASC' },
            })
            : [];
        const classBookings = b.modules.classes
            ? await this.ds.getRepository(entities_1.ClassBooking).find({
                where: { businessId: u.bid, status: 'booked', session: { date: tomorrow, cancelled: false } },
                relations: { client: true, session: { trainer: true } },
            })
            : [];
        const memberships = b.modules.memberships
            ? (await this.ds.getRepository(entities_1.ClientMembership).find({
                where: { businessId: u.bid, cancelled: false, endDate: (0, typeorm_2.Between)(today, (0, time_1.addDays)(today, 5)) },
                relations: { client: true },
            }))
                .map((m) => (0, memberships_module_1.describe)(m, today))
                .filter((m) => m.state === 'active' || m.state === 'frozen')
            : [];
        const renewed = new Set((await this.ds.getRepository(entities_1.ClientMembership).find({
            where: { businessId: u.bid, cancelled: false, clientId: (0, typeorm_2.In)(memberships.map((m) => m.clientId).concat(-1)) },
        }))
            .filter((m) => m.startDate > today)
            .map((m) => m.clientId));
        const clients = await this.ds.getRepository(entities_1.Client).find({ where: { businessId: u.bid } });
        const md = new Set((0, time_1.dateRange)(today, (0, time_1.addDays)(today, 3)).map((d) => d.slice(5)));
        const birthdays = clients.filter((c) => c.birthday && md.has(c.birthday.slice(5)) && c.phone);
        const lapsed = clients
            .filter((c) => c.phone && c.lastVisit && c.lastVisit <= (0, time_1.addDays)(today, -30) && c.lastVisit >= (0, time_1.addDays)(today, -90))
            .sort((a, z) => (a.lastVisit < z.lastVisit ? 1 : -1))
            .slice(0, 30);
        const items = [
            ...appointments.map((a) => ({
                type: 'appointment',
                refKey: String(a.id),
                client: pickClient(a.client),
                data: { date: a.date, time: a.start, service: a.service?.name ?? '', staff: a.staff?.name ?? '' },
            })),
            ...classBookings.map((x) => ({
                type: 'class',
                refKey: String(x.id),
                client: pickClient(x.client),
                data: { date: x.session.date, time: x.session.start, service: x.session.name, staff: x.session.trainer?.name ?? '' },
            })),
            ...memberships
                .filter((m) => !renewed.has(m.clientId))
                .map((m) => ({
                type: 'membership',
                refKey: `${m.id}`,
                client: pickClient(m.client),
                data: { date: m.endDate, membership: m.name, visitsLeft: m.visitsLeft },
            })),
            ...birthdays.map((c) => ({
                type: 'birthday',
                refKey: `${c.id}:${today.slice(0, 4)}`,
                client: pickClient(c),
                data: { date: c.birthday },
            })),
            ...lapsed.map((c) => ({
                type: 'lapsed',
                refKey: `${c.id}:${c.lastVisit}`,
                client: pickClient(c),
                data: { date: c.lastVisit },
            })),
        ].filter((i) => i.client.phone);
        const sent = await this.logs.find({ where: { businessId: u.bid, refKey: (0, typeorm_2.In)(items.map((i) => i.refKey).concat('-')) } });
        return {
            today,
            tomorrow,
            business: { name: b.name, phone: b.phone, address: b.address, templates: b.templates ?? {} },
            items: items.map((i) => {
                const log = sent.find((s) => s.type === i.type && s.refKey === i.refKey);
                return { ...i, sentAt: log ? log.createdAt : null, sentVia: log?.channel ?? null };
            }),
        };
    }
    async sent(u, dto) {
        const existing = await this.logs.findOneBy({ businessId: u.bid, type: dto.type, refKey: dto.refKey });
        if (existing)
            return existing;
        return this.logs.save(this.logs.create({ ...dto, businessId: u.bid, staffId: u.sub }));
    }
};
exports.RemindersController = RemindersController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, auth_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], RemindersController.prototype, "list", null);
__decorate([
    (0, common_1.Post)('sent'),
    __param(0, (0, auth_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, SentDto]),
    __metadata("design:returntype", Promise)
], RemindersController.prototype, "sent", null);
exports.RemindersController = RemindersController = __decorate([
    (0, common_1.Controller)('reminders'),
    __param(1, (0, typeorm_1.InjectRepository)(entities_1.ReminderLog)),
    __metadata("design:paramtypes", [typeorm_2.DataSource,
        typeorm_2.Repository])
], RemindersController);
let RemindersModule = class RemindersModule {
};
exports.RemindersModule = RemindersModule;
exports.RemindersModule = RemindersModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([entities_1.ReminderLog])],
        controllers: [RemindersController],
    })
], RemindersModule);
//# sourceMappingURL=reminders.module.js.map