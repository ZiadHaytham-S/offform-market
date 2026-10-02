import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('identifies the API and its documentation', () => {
      expect(appController.getInfo()).toEqual({
        service: 'OFFFORM API',
        version: '1.0',
        documentation: '/api/docs',
      });
    });
  });
});
