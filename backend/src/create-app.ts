import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { configureApp } from './configure-app.js';
import { AppModule, ObserveInstrument } from './app.module.js';

export async function createApp() {
  const app = await NestFactory.create(AppModule, {
    rawBody: true,
    instrument: ObserveInstrument,
  });
  const config = app.get(ConfigService);
  configureApp(app);
  app.enableCors({
    origin: config.get<string>('FRONTEND_URL', 'http://localhost:3000'),
    credentials: true,
  });
  const swaggerConfig = new DocumentBuilder()
    .setTitle('OFFFORM API')
    .setDescription('Storefront, account, order, and demo checkout endpoints')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig));
  return app;
}
