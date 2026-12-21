import { AppController } from './app.controller.js';

describe('AppController', () => {
  it('reports that the backend is ready', () => {
    expect(new AppController().getHealth()).toEqual({ status: 'ok' });
  });
});
