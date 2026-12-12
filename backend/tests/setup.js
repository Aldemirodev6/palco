// Variáveis mínimas para os testes (nunca usar segredos reais aqui).
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://palco_test:palco_test@localhost:5433/palco_test';
process.env.JWT_ACCESS_SECRET ??= 'test-access-secret-test-access-secret-0000';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-test-refresh-secret-000';
process.env.QR_HMAC_SECRET ??= 'test-qr-secret-test-qr-secret-test-qr-0000';
process.env.PAYMENT_WEBHOOK_SECRET ??= 'test-webhook-secret-test-webhook-secret-00';
process.env.LOGIN_MAX_ATTEMPTS ??= '3';
process.env.AUTH_RATE_LIMIT_MAX ??= '10000';
process.env.BCRYPT_ROUNDS ??= '10';
