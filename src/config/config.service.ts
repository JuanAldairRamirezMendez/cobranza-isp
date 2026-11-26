/* Copyright NetAndes Telecom 2026 — Config Service */

import { Injectable } from '@nestjs/common';

@Injectable()
export class ConfigService {
  private readonly config: Record<string, string> = {};

  constructor() {
    this.config['JWT_SECRET'] = process.env.JWT_SECRET || 'default-secret-key-change-in-production';
    this.config['JWT_EXPIRES_IN'] = process.env.JWT_EXPIRES_IN || '1h';
  }

  obtener(key: string): string {
    return this.config[key] || '';
  }
}