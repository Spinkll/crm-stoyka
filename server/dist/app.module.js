"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const typeorm_1 = require("@nestjs/typeorm");
const jwt_1 = require("@nestjs/jwt");
const serve_static_1 = require("@nestjs/serve-static");
const fs_1 = require("fs");
const path_1 = require("path");
const entities_1 = require("./entities");
const auth_1 = require("./common/auth");
const auth_module_1 = require("./auth/auth.module");
const business_module_1 = require("./business/business.module");
const staff_module_1 = require("./staff/staff.module");
const clients_module_1 = require("./clients/clients.module");
const catalog_module_1 = require("./catalog/catalog.module");
const appointments_module_1 = require("./appointments/appointments.module");
const orders_module_1 = require("./orders/orders.module");
const reports_module_1 = require("./reports/reports.module");
const public_module_1 = require("./public/public.module");
const setup_module_1 = require("./setup/setup.module");
const memberships_module_1 = require("./memberships/memberships.module");
const expenses_module_1 = require("./expenses/expenses.module");
const classes_module_1 = require("./classes/classes.module");
const shifts_module_1 = require("./shifts/shifts.module");
const export_module_1 = require("./export/export.module");
const reminders_module_1 = require("./reminders/reminders.module");
const audit_module_1 = require("./audit/audit.module");
function database() {
    const common = { entities: entities_1.ENTITIES, synchronize: process.env.DB_SYNC !== 'false' };
    if (process.env.DATABASE_URL) {
        return { type: 'postgres', url: process.env.DATABASE_URL, ...common };
    }
    return { type: 'better-sqlite3', database: process.env.DB_PATH || (0, path_1.join)(process.cwd(), 'data', 'crm.sqlite'), ...common };
}
const WEB_DIST = (0, path_1.join)(__dirname, '..', '..', 'web', 'dist');
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forRoot(database()),
            jwt_1.JwtModule.register({
                global: true,
                secret: process.env.JWT_SECRET || 'dev-secret-change-me',
                signOptions: { expiresIn: '30d' },
            }),
            ...((0, fs_1.existsSync)(WEB_DIST)
                ? [serve_static_1.ServeStaticModule.forRoot({ rootPath: WEB_DIST, exclude: ['/api/{*path}'] })]
                : []),
            audit_module_1.AuditModule,
            auth_module_1.AuthModule,
            business_module_1.BusinessModule,
            staff_module_1.StaffModule,
            clients_module_1.ClientsModule,
            catalog_module_1.CatalogModule,
            orders_module_1.OrdersModule,
            appointments_module_1.AppointmentsModule,
            reports_module_1.ReportsModule,
            public_module_1.PublicModule,
            setup_module_1.SetupModule,
            memberships_module_1.MembershipsModule,
            expenses_module_1.ExpensesModule,
            classes_module_1.ClassesModule,
            shifts_module_1.ShiftsModule,
            export_module_1.ExportModule,
            reminders_module_1.RemindersModule,
        ],
        providers: [{ provide: core_1.APP_GUARD, useClass: auth_1.AuthGuard }],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map