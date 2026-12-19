import { INestApplication, ValidationPipe } from '@nestjs/common';
import { I18nExceptionFilter, validationExceptionFactory } from './common/i18n';

/** Общая настройка приложения — используется в main.ts и в тестах */
export function configureApp(app: INestApplication) {
  app.setGlobalPrefix('api');
  app.enableCors({ origin: process.env.CORS_ORIGIN?.split(',') ?? true });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      exceptionFactory: validationExceptionFactory,
    }),
  );
  app.useGlobalFilters(new I18nExceptionFilter());
  return app;
}
