import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getInfo() {
    return {
      service: 'OFFFORM API',
      version: '1.0',
      documentation: '/api/docs',
    };
  }
}
