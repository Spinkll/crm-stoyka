import './env';
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { mkdirSync } from 'fs';
import { join } from 'path';
import { AppModule } from './app.module';
import { configureApp } from './setup-app';

async function bootstrap() {
  if (!process.env.DATABASE_URL && !process.env.DB_PATH) mkdirSync(join(process.cwd(), 'data'), { recursive: true });
  if (!process.env.JWT_SECRET) Logger.warn('JWT_SECRET не задан — используется тестовый ключ. Задайте его в продакшене.', 'Bootstrap');

  const app = await NestFactory.create(AppModule);
  configureApp(app);

  const port = Number(process.env.PORT) || 3000;
  await app.listen(port);
  Logger.log(`CRM запущена: http://localhost:${port}`, 'Bootstrap');
}
bootstrap();
