import { resolverDatabaseUrl } from './prisma.service.js';

describe('resolverDatabaseUrl', () => {
  it('usa DATABASE_URL directamente cuando está definida o genera la URL de conexión', () => {
    const url = resolverDatabaseUrl();
    expect(url).toContain('postgresql://');
  });
});
