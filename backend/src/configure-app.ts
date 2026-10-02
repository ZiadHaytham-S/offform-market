import { INestApplication, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { DatabaseErrorsFilter } from './common/database-errors.filter.js';
export function configureApp(app: INestApplication) {
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new DatabaseErrorsFilter());
}
