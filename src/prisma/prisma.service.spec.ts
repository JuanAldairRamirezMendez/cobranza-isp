import { resolverDatabaseUrl } from './prisma.service.js';

describe('resolverDatabaseUrl', () => {
  it('usa DATABASE_URL directamente cuando está definida', () => {
    const url = resolverDatabaseUrl({
      DATABASE_URL: 'postgresql://u:p@localhost:5432/mi_bd',
      DB_USER: 'otro',
    });

    expect(url).toBe('postgresql://u:p@localhost:5432/mi_bd');
  });

  it('construye la URL desde variables de docker-compose cuando falta DATABASE_URL', () => {
    const url = resolverDatabaseUrl({
      DB_USER: 'app',
      DB_PASSWORD: 'secret',
      DB_HOST_PORT: '5433',
      DB_NAME: 'cobranza',
    });

    expect(url).toBe('postgresql://app:secret@127.0.0.1:5433/cobranza');
  });
});
