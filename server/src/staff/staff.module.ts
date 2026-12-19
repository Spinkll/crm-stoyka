import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Module,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { Type } from 'class-transformer';
import { DayHoursDto } from '../business/business.module';
import {
  ValidateNested,
  ValidateIf,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Role, User } from '../entities';
import { AuthUser, CurrentUser, Manager } from '../common/auth';
import { orFail } from '../common/util';
import { AuditService } from '../audit/audit.module';

export class StaffDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(80) name?: string;
  @IsOptional() @IsString() position?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @Matches(/^#[0-9a-fA-F]{6}$/) color?: string;
  @IsOptional() @IsInt() @Min(0) @Max(100) commissionPercent?: number;
  @IsOptional() @IsBoolean() bookable?: boolean;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsArray() @IsInt({ each: true }) serviceIds?: number[];
  /** Личный график (7 дней) или null — как у заведения */
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsArray() @ValidateNested({ each: true }) @Type(() => DayHoursDto) schedule?: DayHoursDto[] | null;
  @IsOptional() @IsArray() @Matches(/^\d{4}-\d{2}-\d{2}$/, { each: true }) daysOff?: string[];
  @IsOptional() @IsIn(['admin', 'staff']) role?: Role;
  /** Доступ в систему: email + пароль. Пустой email — без доступа. */
  @IsOptional() @IsEmail({}, { message: 'Укажите корректный email' }) email?: string;
  @IsOptional() @IsString() @MinLength(6, { message: 'Пароль — минимум 6 символов' }) password?: string;
}

@Controller('staff')
export class StaffController {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly audit: AuditService,
  ) {}

  @Get()
  list(@CurrentUser() u: AuthUser) {
    return this.users.find({ where: { businessId: u.bid }, order: { active: 'DESC', id: 'ASC' } });
  }

  @Manager()
  @Post()
  async create(@CurrentUser() u: AuthUser, @Body() dto: StaffDto) {
    if (!dto.name) throw new BadRequestException('Укажите имя сотрудника');
    const user = this.users.create({ businessId: u.bid, serviceIds: [], role: 'staff' });
    await this.apply(u, user, dto);
    const saved = await this.users.save(user);
    await this.audit.log(u, 'staff.create', 'user', saved.id, { name: saved.name, role: saved.role });
    return this.strip(saved);
  }

  @Manager()
  @Patch(':id')
  async update(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: StaffDto) {
    const user = orFail(await this.users.findOneBy({ id, businessId: u.bid }), 'Сотрудник не найден');
    if (user.role === 'owner' && u.role !== 'owner') throw new ForbiddenException('Владельца может изменить только он сам');
    if (user.role === 'owner') delete dto.role;
    if (user.id === u.sub) delete dto.active;
    const wasRole = user.role;
    const wasActive = user.active;
    await this.apply(u, user, dto);
    const saved = await this.users.save(user);
    if (user.role !== wasRole) await this.audit.log(u, 'staff.role', 'user', id, { name: user.name, old: wasRole, new: user.role });
    if (dto.password) await this.audit.log(u, 'staff.password', 'user', id, { name: user.name });
    if (wasActive && dto.active === false) await this.audit.log(u, 'staff.deactivate', 'user', id, { name: user.name });
    if (!wasActive && dto.active === true) await this.audit.log(u, 'staff.activate', 'user', id, { name: user.name });
    return this.strip(saved);
  }

  /** Сотрудник не удаляется физически (у него есть история записей и продаж) — он деактивируется */
  @Manager()
  @Delete(':id')
  async remove(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    const user = orFail(await this.users.findOneBy({ id, businessId: u.bid }), 'Сотрудник не найден');
    if (user.role === 'owner' || user.id === u.sub) throw new ForbiddenException('Нельзя отключить этого пользователя');
    user.active = false;
    user.bookable = false;
    await this.users.save(user);
    await this.audit.log(u, 'staff.deactivate', 'user', id, { name: user.name });
    return { ok: true };
  }

  private async apply(u: AuthUser, user: User, dto: StaffDto) {
    if (dto.schedule && dto.schedule.length !== 7) delete dto.schedule;
    const { password, email, role, ...rest } = dto;
    Object.assign(user, rest);
    if (role) {
      if (role === 'admin' && u.role !== 'owner') throw new ForbiddenException('Назначать администраторов может только владелец');
      user.role = role;
    }
    if (email !== undefined) {
      const normalized = email ? email.trim().toLowerCase() : null;
      if (normalized && (await this.users.exists({ where: { email: normalized, id: user.id ? Not(user.id) : undefined } }))) {
        throw new ConflictException('Этот email уже используется');
      }
      user.email = normalized;
    }
    if (password) user.passwordHash = await bcrypt.hash(password, 10);
  }

  private strip(user: User) {
    delete user.passwordHash;
    return user;
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  controllers: [StaffController],
})
export class StaffModule {}
