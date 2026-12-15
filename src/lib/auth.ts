import { betterAuth } from 'better-auth';
import { twoFactor } from 'better-auth/plugins';
import { nextCookies } from 'better-auth/next-js';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 10000,
  max: 5,
});

const adminEmails = (process.env.ADMIN_EMAILS || '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

const hasGoogleOAuth =
  Boolean((process.env.GOOGLE_CLIENT_ID || '').trim()) &&
  Boolean((process.env.GOOGLE_CLIENT_SECRET || '').trim());

async function sendKumaTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
  devLabel: string;
  url: string;
}) {
  if (process.env.NODE_ENV !== 'production') {
    console.log(`\n[${params.devLabel}] ${params.to} -> ${params.url}\n`);
  }

  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'kuma. <onboarding@resend.dev>',
        to: params.to,
        subject: params.subject,
        html: params.html,
      }),
    });

    if (!res.ok && process.env.NODE_ENV !== 'production') {
      console.error('[RESEND_ERROR]', await res.text());
    }
  }
}

export const auth = betterAuth({
  appName: 'kuma.',
  baseURL: process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_APP_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: pool,

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: true,
    autoSignIn: false,
    async sendResetPassword({ user, url }) {
      await sendKumaTransactionalEmail({
        to: user.email,
        subject: 'Atur ulang kata sandi akun kuma. kamu',
        devLabel: 'RESET_PASSWORD_LINK',
        url,
        html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px;background:#FAF7F2;border:1px solid #E5DEC9;border-radius:16px;color:#24231e">
          <h2 style="margin-top:0">Atur Ulang Kata Sandi</h2>
          <p>Halo ${user.name || ''}, kami menerima permintaan untuk mengatur ulang kata sandi akun <strong>kuma.</strong> kamu.</p>
          <p><a href="${url}" style="display:inline-block;padding:12px 24px;background:#A03E2D;color:#FAF7F2;border-radius:999px;text-decoration:none;font-weight:600">Buat Kata Sandi Baru →</a></p>
          <p style="font-size:12px;color:#6B665E;margin-top:20px">Tautan ini hanya berlaku selama 1 jam. Jika kamu tidak meminta perubahan ini, abaikan saja email ini.</p>
        </div>`,
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    async sendVerificationEmail({ user, url }) {
      await sendKumaTransactionalEmail({
        to: user.email,
        subject: 'Verifikasi email akun kuma. kamu',
        devLabel: 'VERIFIKASI_EMAIL',
        url,
        html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px;background:#FAF7F2;border:1px solid #E5DEC9;border-radius:16px;color:#24231e">
          <h2 style="margin-top:0">Halo ${user.name || ''},</h2>
          <p>Satu langkah lagi sebelum membuat ruang kamera acaramu di <strong>kuma.</strong></p>
          <p><a href="${url}" style="display:inline-block;padding:12px 24px;background:#A03E2D;color:#FAF7F2;border-radius:999px;text-decoration:none;font-weight:600">Verifikasi Email &amp; Buat Event →</a></p>
          <p style="font-size:12px;color:#6B665E;margin-top:20px">Jika tombol tidak berfungsi, salin tautan ini:<br/>${url}</p>
        </div>`,
      });
    },
  },

  ...(hasGoogleOAuth
    ? {
        socialProviders: {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID as string,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
            prompt: 'select_account',
          },
        },
      }
    : {}),

  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,
    },
  },

  rateLimit: {
    enabled: true,
    window: 60,
    max: 10,
  },

  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        defaultValue: 'host',
        input: false,
      },
    },
  },

  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const isOwner = adminEmails.includes(user.email.toLowerCase());
          return {
            data: {
              ...user,
              role: isOwner ? 'admin' : 'host',
            },
          };
        },
      },
    },
  },

  plugins: [
    twoFactor({
      issuer: 'kuma. Studio',
    }),
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;