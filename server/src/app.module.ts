import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ServeStaticModule } from '@nestjs/serve-static';
import { existsSync } from 'fs';
import { join } from 'path';
import { ENTITIES } from './entities';
import { AuthGuard } from './common/auth';
import { AuthModule } from './auth/auth.module';
import { BusinessModule } from './business/business.module';
import { StaffModule } from './staff/staff.module';
import { ClientsModule } from './clients/clients.module';
import { CatalogModule } from './catalog/catalog.module';
import { AppointmentsModule } from './appointments/appointments.module';
import { OrdersModule } from './orders/orders.module';
import { ReportsModule } from './reports/reports.module';
import { PublicModule } from './public/public.module';
import { SetupModule } from './setup/setup.module';
import { MembershipsModule } from './memberships/memberships.module';
import { ExpensesModule } from './expenses/expenses.module';
import { ClassesModule } from './classes/classes.module';
import { ShiftsModule } from './shifts/shifts.module';
import { ExportModule } from './export/export.module';
import { RemindersModule } from './reminders/reminders.module';
import { AuditModule } from './audit/audit.module';

/**
 * База данных:
 *  - по умолчанию SQLite-файл (DB_PATH, по умолчанию ./data/crm.sqlite) — ничего не нужно настраивать;
 *  - для продакшена задайте DATABASE_URL=postgres://user:pass@host:5432/crm (нужен пакет `pg`).
 */
function database(): TypeOrmModuleOptions {
  const common = { entities: ENTITIES, synchronize: process.env.DB_SYNC !== 'false' };
  if (process.env.DATABASE_URL) {
    return { type: 'postgres', url: process.env.DATABASE_URL, ...common };
  }
  return { type: 'better-sqlite3', database: process.env.DB_PATH || join(process.cwd(), 'data', 'crm.sqlite'), ...common };
}

const WEB_DIST = join(__dirname, '..', '..', 'web', 'dist');

@Module({
  imports: [
    TypeOrmModule.forRoot(database()),
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET || 'dev-secret-change-me',
      signOptions: { expiresIn: '30d' },
    }),
    ...(existsSync(WEB_DIST)
      ? [ServeStaticModule.forRoot({ rootPath: WEB_DIST, exclude: ['/api/{*path}'] })]
      : []),
    AuditModule,
    AuthModule,
    BusinessModule,
    StaffModule,
    ClientsModule,
    CatalogModule,
    OrdersModule,
    AppointmentsModule,
    ReportsModule,
    PublicModule,
    SetupModule,
    MembershipsModule,
    ExpensesModule,
    ClassesModule,
    ShiftsModule,
    ExportModule,
    RemindersModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
