import { describe, it, expect } from '@jest/globals';
import { parseConfig } from '../../src/core/config';

describe('Config validation', () => {
  const baseEnv = {
    DATABASE_URL: 'mysql://root:pass@localhost:3306/merlin',
    JWT_SECRET: 'test-secret-12345',
    NODE_ENV: 'test',
  };

  it('loads defaults when optional env vars are missing', () => {
    const cfg = parseConfig(baseEnv);
    expect(cfg.PORT).toBe(4000);
    expect(cfg.APP_URL).toBe('http://localhost:5173');
    expect(cfg.NODE_ENV).toBe('test');
    expect(cfg.RATE_LIMIT_ENABLED).toBe(true);
    expect(cfg.EMAIL_DRY_RUN).toBe(true);
    expect(cfg.REMINDER_SCHEDULER_ENABLED).toBe(true);
  });

  it('parses corsOrigins as array', () => {
    const cfg = parseConfig({
      ...baseEnv,
      CORS_ORIGINS: 'http://localhost:5173, https://app.example.com',
    });
    expect(cfg.CORS_ORIGINS.split(',').map((o) => o.trim())).toEqual(['http://localhost:5173', 'https://app.example.com']);
  });

  it('throws when DATABASE_URL is missing', () => {
    const { DATABASE_URL, ...rest } = baseEnv;
    expect(() => parseConfig(rest)).toThrow();
    try {
      parseConfig(rest);
    } catch (err: any) {
      expect(err.issues[0].path).toContain('DATABASE_URL');
    }
  });

  it('throws when JWT_SECRET is missing', () => {
    const { JWT_SECRET, ...rest } = baseEnv;
    expect(() => parseConfig(rest)).toThrow();
    try {
      parseConfig(rest);
    } catch (err: any) {
      expect(err.issues[0].path).toContain('JWT_SECRET');
    }
  });

  it('reads redis config from env', () => {
    const cfg = parseConfig({
      ...baseEnv,
      REDIS_HOST: 'redis.internal',
      REDIS_PORT: '6380',
      REDIS_PASSWORD: 'secret',
    });
    expect(cfg.REDIS_HOST).toBe('redis.internal');
    expect(cfg.REDIS_PORT).toBe(6380);
    expect(cfg.REDIS_PASSWORD).toBe('secret');
  });
});
