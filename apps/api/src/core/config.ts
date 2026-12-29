import { z } from 'zod';

const configSchema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().default(4000),
  APP_URL: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(1, 'JWT_SECRET is required'),
  JWT_EXPIRES_IN: z.string().default('1h'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().default(6379),
  REDIS_PASSWORD: z.string().optional(),
  RATE_LIMIT_ENABLED: z.coerce.boolean().default(true),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(900000),
  RATE_LIMIT_MAX: z.coerce.number().default(100),
  AUTH_DISABLED: z.coerce.boolean().default(false),
  ML_SERVICE_URL: z.string().optional(),
  ML_SERVICE_TIMEOUT_MS: z.coerce.number().default(5000),
  ML_SERVICE_API_KEY: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_AUTH_REDIRECT_URI: z.string().url().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().default('noreply@merlin.local'),
  EMAIL_DRY_RUN: z.coerce.boolean().default(true),
  REMINDER_SCHEDULER_ENABLED: z.coerce.boolean().default(true),
  REMINDER_CRON: z.string().default('0 8 * * *'),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
});

type RawConfig = Partial<{
  [K in keyof z.infer<typeof configSchema>]: string | undefined;
}>;

export function parseConfig(raw: RawConfig) {
  return configSchema.parse(raw);
}

let _cached: ReturnType<typeof parseConfig> | null = null;

export function getConfig(): ReturnType<typeof parseConfig> {
  if (!_cached) {
    _cached = parseConfig(process.env as unknown as RawConfig);
  }
  return _cached;
}

export function resetConfig(): void {
  _cached = null;
}

export const config = new Proxy({} as ReturnType<typeof parseConfig>, {
  get(_target, prop) {
    return getConfig()[prop as keyof ReturnType<typeof parseConfig>];
  },
});

export type Config = ReturnType<typeof parseConfig>;
