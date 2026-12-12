import nodemailer from 'nodemailer';

/**
 * Sem SMTP configurado, regista apenas o assunto (e o corpo fora de produção, útil em
 * desenvolvimento para copiar links). Com SMTP, envia por nodemailer.
 */
export function createMailer({ env, logger }) {
  if (!env.SMTP_HOST) {
    return {
      async sendMail({ to, subject, text }) {
        logger.info({ to, subject }, 'Email não enviado: SMTP não configurado');
        if (env.NODE_ENV !== 'production') logger.debug(text);
      },
    };
  }
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  return {
    async sendMail({ to, subject, text }) {
      await transport.sendMail({ from: env.MAIL_FROM, to, subject, text });
    },
  };
}
