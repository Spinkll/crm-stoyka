import { Body, Controller, Get, Module, Patch } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Type } from 'class-transformer';
import {
  IsObject,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Business, BusinessType } from '../entities';
import { AuthUser, CurrentUser, Manager } from '../common/auth';
import { orFail } from '../common/util';
import { AuditService } from '../audit/audit.module';

export class DayHoursDto {
  @Matches(/^\d{2}:\d{2}$/) open: string;
  @Matches(/^\d{2}:\d{2}$/) close: string;
  @IsBoolean() off: boolean;
}

export class ModulesDto {
  @IsBoolean() schedule: boolean;
  @IsBoolean() pos: boolean;
  @IsBoolean() kitchen: boolean;
  @IsBoolean() loyalty: boolean;
  @IsBoolean() onlineBooking: boolean;
  @IsOptional() @IsBoolean() memberships?: boolean;
  @IsOptional() @IsBoolean() classes?: boolean;
}

export class UpdateBusinessDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(80) name?: string;
  @IsOptional() @IsIn(['barbershop', 'spa', 'beauty', 'cafe', 'coffee', 'gym', 'other']) type?: BusinessType;
  @IsOptional() @IsString() @MaxLength(3) currency?: string;
  @IsOptional() @IsIn(['ru', 'uk', 'en']) locale?: string;
  @IsOptional() @IsString() timezone?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => DayHoursDto) workHours?: DayHoursDto[];
  @IsOptional() @ValidateNested() @Type(() => ModulesDto) modules?: ModulesDto;
  @IsOptional() @IsInt() @Min(0) @Max(50) bonusPercent?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) bonusMaxPayPercent?: number;
  @IsOptional() @IsIn([5, 10, 15, 20, 30, 60]) slotStep?: number;
  @IsOptional() @IsObject() templates?: Record<string, string>;
}

@Controller('business')
export class BusinessController {
  constructor(
    @InjectRepository(Business) private readonly repo: Repository<Business>,
    private readonly audit: AuditService,
  ) {}

  @Get()
  async get(@CurrentUser() u: AuthUser) {
    return orFail(await this.repo.findOneBy({ id: u.bid }));
  }

  @Manager()
  @Patch()
  async update(@CurrentUser() u: AuthUser, @Body() dto: UpdateBusinessDto) {
    const b = orFail(await this.repo.findOneBy({ id: u.bid }));
    if (dto.workHours && dto.workHours.length !== 7) delete dto.workHours;
    const before = JSON.parse(JSON.stringify(b));
    Object.assign(b, dto);
    const saved = await this.repo.save(b);
    const changed = Object.keys(dto).filter((k) => JSON.stringify(before[k]) !== JSON.stringify((dto as any)[k]));
    if (changed.length) {
      this.audit.forget(u.bid);
      await this.audit.log(u, 'settings.update', 'business', u.bid, { keys: changed });
    }
    return saved;
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Business])],
  controllers: [BusinessController],
})
export class BusinessModule {}
