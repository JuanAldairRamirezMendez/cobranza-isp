import { describe, expect, it } from 'vitest';
import { calcularTotp, generarOtpAuthUrl, generarSecretoBase32, verificarTotp } from './totp.util.js';

describe('TOTP MFA util', () => {
  it('genera secreto Base32 y URI otpauth válidos', () => {
    const secreto = generarSecretoBase32();
    expect(secreto).toMatch(/^[A-Z2-7]+$/);
    expect(secreto.length).toBeGreaterThanOrEqual(16);
    const uri = generarOtpAuthUrl(secreto, 'admin@netandes.pe');
    expect(uri).toContain('otpauth://totp/');
    expect(uri).toContain(`secret=${secreto}`);
  });

  it('verifica códigos TOTP vigentes y rechaza códigos inválidos', () => {
    const secreto = generarSecretoBase32();
    const ahoraMs = 1_796_935_000_000;
    const paso = Math.floor(ahoraMs / 1000 / 30);
    const codigo = calcularTotp(secreto, paso);

    expect(codigo).toMatch(/^\d{6}$/);
    expect(verificarTotp(secreto, codigo, 1, ahoraMs)).toBe(true);
    expect(verificarTotp(secreto, '000000', 0, ahoraMs)).toBe(codigo === '000000');
    expect(verificarTotp(secreto, 'abc', 1, ahoraMs)).toBe(false);
  });
});
