import { badRequest, conflict } from '../../shared/errors.js';

const RESOURCES = {
  sandbox: '2aed7612-de64-46b5-9e59-1f48f8902d14',
  production: 'bee57785-7a19-4f1c-9c8d-aa03f2f0e333',
};

export function createAppyPayClient(env) {
  const isTest = env.APPYPAY_ENV === 'sandbox';
  const baseUrl = (env.APPYPAY_BASE_URL || (isTest ? 'https://gwy-api-tst.appypay.co.ao' : 'https://gwy-api.appypay.co.ao')).replace(/\/$/, '');
  const authUrl = env.APPYPAY_AUTH_URL || (isTest
    ? 'https://login.microsoftonline.com/appypaydev.onmicrosoft.com/oauth2/token'
    : 'https://login.microsoftonline.com/appypay.co.ao/oauth2/token');
  let tokenCache = null;

  async function token() {
    if (tokenCache && tokenCache.expiresAt > Date.now() + 60_000) return tokenCache.value;
    if (!env.APPYPAY_CLIENT_ID || !env.APPYPAY_CLIENT_SECRET) throw conflict('Configure as credenciais AppyPay antes de aceitar pagamentos.');
    const form = new URLSearchParams({
      grant_type: 'client_credentials', client_id: env.APPYPAY_CLIENT_ID,
      client_secret: env.APPYPAY_CLIENT_SECRET,
      resource: env.APPYPAY_RESOURCE_ID || RESOURCES[env.APPYPAY_ENV],
    });
    const response = await fetch(authUrl, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form, signal: AbortSignal.timeout(15_000) });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.access_token) throw conflict('Não foi possível autenticar no gateway AppyPay.');
    tokenCache = { value: payload.access_token, expiresAt: Date.now() + Number(payload.expires_in ?? 3600) * 1000 };
    return tokenCache.value;
  }

  async function request(path, { method = 'GET', body } = {}) {
    const response = await fetch(`${baseUrl}/v2.0${path}`, {
      method,
      headers: { accept: 'application/json', authorization: `Bearer ${await token()}`, 'content-type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(15_000),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw conflict('O gateway AppyPay não aceitou o pedido de pagamento.');
    return payload;
  }

  return {
    async createCharge({ payment, order, method, phoneNumber }) {
      if (method === 'BANK_TRANSFER') throw badRequest('O fornecedor não suporta transferência bancária neste checkout.');
      const gpo = method === 'MULTICAIXA_EXPRESS';
      const key = gpo ? env.APPYPAY_GPO_KEY : env.APPYPAY_REF_KEY;
      if (!key) throw conflict(`Configure a API Key ${gpo ? 'GPO' : 'REF'} da AppyPay.`);
      if (gpo && !phoneNumber) throw badRequest('O número de telefone é obrigatório para o Multicaixa Express.');
      const paymentInfo = gpo
        ? { phoneNumber }
        : { referenceNumber: String(Math.floor(100_000_000 + Math.random() * 900_000_000)), dueDate: order.expiresAt.toISOString() };
      const payload = await request('/charges', {
        method: 'POST',
        body: {
          amount: payment.amountKz,
          currency: 'AOA',
          description: `PALCO ${order.code}`,
          merchantTransactionId: payment.idempotencyKey,
          paymentMethod: `${gpo ? 'GPO' : 'REF'}_${key}`,
          paymentInfo,
        },
      });
      if (!payload.responseStatus?.successful || !payload.id) throw conflict('O gateway AppyPay não conseguiu iniciar o pagamento.');
      return {
        providerRef: payload.id,
        reference: payload.responseStatus?.reference?.referenceNumber ?? paymentInfo.referenceNumber ?? null,
        entity: payload.responseStatus?.reference?.entity ?? null,
        dueDate: payload.responseStatus?.reference?.dueDate ?? paymentInfo.dueDate ?? null,
      };
    },
    getCharge(id) { return request(`/charges/${encodeURIComponent(id)}`); },
  };
}
