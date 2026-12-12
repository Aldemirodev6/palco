import pino from 'pino';

export function createLogger({ nodeEnv = 'development' } = {}) {
  return pino({
    level: nodeEnv === 'test' ? 'silent' : nodeEnv === 'production' ? 'info' : 'debug',
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
        '*.password',
        '*.passwordHash',
        '*.token',
      ],
      censor: '[REDACTED]',
    },
    ...(nodeEnv === 'development' && {
      transport: { target: 'pino-pretty', options: { colorize: true } },
    }),
  });
}
