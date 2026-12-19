import { Body, Controller, ForbiddenException, Get, Injectable, Module, Post, UnauthorizedException, ConflictException } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { DayHoursDto, ModulesDto } from '../business/business.module';
import { Business, BusinessType, User } from '../entities';
import { AuthUser, CurrentUser, Public } from '../common/auth';
import { SetupService } from '../presets/setup.service';
import { orFail } from '../common/util';
import { AuditService } from '../audit/audit.module';

/** Режим сервиса: любое заведение может зарегистрироваться само */
export const signupAllowed = () => process.env.ALLOW_SIGNUP === 'true';

const TYPES: BusinessType[] = ['barbershop', 'spa', 'beauty', 'cafe', 'coffee', 'gym', 'other'];

export class RegisterDto {
  @IsString() @MinLength(2, { message: 'Название заведения — минимум 2 символа' }) @MaxLength(80) businessName: string;
  @IsIn(TYPES, { message: 'Выберите тип заведения' }) type: BusinessType;
  @IsString() @MinLength(2, { message: 'Укажите ваше имя' }) @MaxLength(80) ownerName: string;
  @IsEmail({}, { message: 'Укажите корректный email' }) email: string;
  @IsString() @MinLength(6, { message: 'Пароль — минимум 6 символов' }) password: string;
  @IsOptional() @IsBoolean() demo?: boolean;
  @IsOptional() @IsString() timezone?: string;
  @IsOptional() @IsString() currency?: string;
  @IsOptional() @IsIn(['ru', 'uk', 'en']) locale?: 'ru' | 'uk' | 'en';
  @IsOptional() @ValidateNested() @Type(() => ModulesDto) modules?: ModulesDto;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => DayHoursDto) workHours?: DayHoursDto[];
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @IsOptional() @IsString() @MaxLength(200) address?: string;
}

export class LoginDto {
  @IsEmail({}, { message: 'Укажите корректный email' }) email: string;
  @IsString({ message: 'Введите пароль' }) password: string;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Business) private readonly businesses: Repository<Business>,
    private readonly jwt: JwtService,
    private readonly setup: SetupService,
    private readonly audit: AuditService,
  ) {}

  async register(dto: RegisterDto) {
    // После первой настройки регистрация новых заведений закрыта, если не включён режим сервиса (ALLOW_SIGNUP=true)
    if (!signupAllowed() && (await this.businesses.count()) > 0) {
      throw new ForbiddenException('Регистрация новых заведений закрыта');
    }
    const email = dto.email.trim().toLowerCase();
    if (await this.users.exists({ where: { email } })) {
      throw new ConflictException('Пользователь с таким email уже зарегистрирован');
    }
    const { owner } = await this.setup.createBusiness({ ...dto, email });
    return this.session(owner);
  }

  async login(dto: LoginDto) {
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.email = :email', { email: dto.email.trim().toLowerCase() })
      .getOne();
    if (!user || !user.passwordHash || !user.active || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      // неудачная попытка входа в существующий аккаунт — тоже видна владельцу
      if (user) await this.audit.log({ sub: user.id, bid: user.businessId }, 'auth.failed', 'user', user.id, { name: user.name, inactive: !user.active });
      throw new UnauthorizedException('Неверный email или пароль');
    }
    await this.audit.log({ sub: user.id, bid: user.businessId }, 'auth.login', 'user', user.id, { name: user.name });
    return this.session(user);
  }

  async me(auth: AuthUser) {
    const user = orFail(await this.users.findOne({ where: { id: auth.sub, businessId: auth.bid } }));
    const business = orFail(await this.businesses.findOneBy({ id: auth.bid }));
    return { user, business };
  }

  private async session(user: User) {
    const payload: AuthUser = { sub: user.id, bid: user.businessId, role: user.role };
    const token = await this.jwt.signAsync(payload);
    delete user.passwordHash;
    const business = await this.businesses.findOneBy({ id: user.businessId });
    return { token, user, business };
  }
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([User, Business])],
  controllers: [AuthController],
  providers: [AuthService, SetupService],
})
export class AuthModule {}
