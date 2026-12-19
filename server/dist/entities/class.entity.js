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
exports.ClassBooking = exports.ClassSession = void 0;
const typeorm_1 = require("typeorm");
const client_entity_1 = require("./client.entity");
const user_entity_1 = require("./user.entity");
let ClassSession = class ClassSession {
};
exports.ClassSession = ClassSession;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)(),
    __metadata("design:type", Number)
], ClassSession.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", Number)
], ClassSession.prototype, "businessId", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", String)
], ClassSession.prototype, "name", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'integer', nullable: true }),
    __metadata("design:type", Number)
], ClassSession.prototype, "trainerId", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => user_entity_1.User, { nullable: true, onDelete: 'SET NULL' }),
    (0, typeorm_1.JoinColumn)({ name: 'trainerId' }),
    __metadata("design:type", user_entity_1.User)
], ClassSession.prototype, "trainer", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", String)
], ClassSession.prototype, "date", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'integer' }),
    __metadata("design:type", Number)
], ClassSession.prototype, "start", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'integer', default: 60 }),
    __metadata("design:type", Number)
], ClassSession.prototype, "duration", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'integer', default: 12 }),
    __metadata("design:type", Number)
], ClassSession.prototype, "capacity", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', nullable: true }),
    __metadata("design:type", String)
], ClassSession.prototype, "note", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', nullable: true }),
    __metadata("design:type", String)
], ClassSession.prototype, "seriesId", void 0);
__decorate([
    (0, typeorm_1.Column)({ default: false }),
    __metadata("design:type", Boolean)
], ClassSession.prototype, "cancelled", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => ClassBooking, (b) => b.session),
    __metadata("design:type", Array)
], ClassSession.prototype, "bookings", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], ClassSession.prototype, "createdAt", void 0);
exports.ClassSession = ClassSession = __decorate([
    (0, typeorm_1.Entity)('class_sessions'),
    (0, typeorm_1.Index)(['businessId', 'date'])
], ClassSession);
let ClassBooking = class ClassBooking {
};
exports.ClassBooking = ClassBooking;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)(),
    __metadata("design:type", Number)
], ClassBooking.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", Number)
], ClassBooking.prototype, "businessId", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", Number)
], ClassBooking.prototype, "sessionId", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => ClassSession, (s) => s.bookings, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'sessionId' }),
    __metadata("design:type", ClassSession)
], ClassBooking.prototype, "session", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", Number)
], ClassBooking.prototype, "clientId", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => client_entity_1.Client, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'clientId' }),
    __metadata("design:type", client_entity_1.Client)
], ClassBooking.prototype, "client", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', default: 'booked' }),
    __metadata("design:type", String)
], ClassBooking.prototype, "status", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], ClassBooking.prototype, "createdAt", void 0);
exports.ClassBooking = ClassBooking = __decorate([
    (0, typeorm_1.Entity)('class_bookings'),
    (0, typeorm_1.Index)(['sessionId', 'clientId'], { unique: true })
], ClassBooking);
//# sourceMappingURL=class.entity.js.map