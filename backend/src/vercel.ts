import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from './create-app.js';

let appPromise: ReturnType<typeof createApp> | undefined;

export default async function handler(request: IncomingMessage, response: ServerResponse) {
  if (!appPromise) {
    appPromise = createApp().then(async app => {
      await app.init();
      return app;
    }).catch(error => {
      appPromise = undefined;
      throw error;
    });
  }
  const app = await appPromise;
  app.getHttpAdapter().getInstance()(request, response);
}
