import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('reports the service as healthy', () => {
    expect(new HealthController().getHealth()).toEqual({ status: 'ok' });
  });
});
