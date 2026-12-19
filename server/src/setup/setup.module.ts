import { Controller, Get, Module, Query } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Business, BusinessType } from '../entities';
import { Public } from '../common/auth';
import { Locale, pick, PRESETS } from '../presets/presets';
import { signupAllowed } from '../auth/auth.module';

/** Первичная настройка системы: открыт ли мастер и что включает каждый тип заведения */
@Public()
@Controller('setup')
export class SetupController {
  constructor(@InjectRepository(Business) private readonly businesses: Repository<Business>) {}

  @Get('status')
  async status() {
    const count = await this.businesses.count();
    return { needsSetup: count === 0, allowSignup: count === 0 || signupAllowed() };
  }

  /** Пресеты для предпросмотра в мастере: модули, часы и стартовый каталог на нужном языке */
  @Get('presets')
  presets(@Query('locale') q?: string) {
    const locale: Locale = q === 'uk' || q === 'en' ? q : 'ru';
    return (Object.keys(PRESETS) as BusinessType[]).map((type) => {
      const p = PRESETS[type];
      return {
        type,
        modules: p.modules,
        hours: p.hours,
        staffPosition: pick(p.staffPosition, locale),
        categories: p.categories.map((c) => ({
          name: pick(c.name, locale),
          kind: c.kind,
          count: c.items.length,
          sample: c.items.slice(0, 3).map((i) => pick(i.name, locale)),
        })),
      };
    });
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Business])],
  controllers: [SetupController],
})
export class SetupModule {}
