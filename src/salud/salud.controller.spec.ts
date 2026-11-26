import { SaludController } from './salud.controller.js';

describe('SaludController', () => {
  it('responde con estado ok', () => {
    expect(new SaludController().verificar()).toEqual({ status: 'ok' });
  });
});
