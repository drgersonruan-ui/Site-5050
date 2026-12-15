import type { Config, Context } from '@netlify/functions';
import {
  createSessionToken,
  deriveSigningSecret,
  hashPin,
  isValidPinFormat,
  verifyPin,
  verifyPlaintextPin,
} from '../lib/auth';
import {
  clearDriverCookie,
  db,
  getAuthStatus,
  getConfigRow,
  jsonNoStore,
  setDriverCookie,
} from '../lib/db';

export default async (req: Request, context: Context) => {
  const isHttps = req.url.startsWith('https://');

  if (req.method === 'DELETE') {
    clearDriverCookie(context);
    return jsonNoStore({ ok: true, isDriver: false });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonNoStore({ error: 'Corpo JSON inválido.' }, 400);
  }

  const action = body.action;

  try {
    const configRow = await getConfigRow();
    const auth = getAuthStatus(context, configRow.pinHash);

    if (action === 'setup') {
      if (auth.pinConfigured) {
        return jsonNoStore({ error: 'O PIN do motorista já foi configurado.' }, 409);
      }
      if (!isValidPinFormat(body.pin)) {
        return jsonNoStore({ error: 'O PIN deve ter entre 4 e 20 caracteres.' }, 400);
      }

      const newHash = hashPin(body.pin);
      await db.sql`
        UPDATE app_config
        SET pin_hash = ${newHash}, updated_at = NOW()
        WHERE id = 1
      `;

      const signingSecret = deriveSigningSecret(
        Netlify.env.get('SESSION_SECRET'),
        Netlify.env.get('DRIVER_PIN'),
        newHash
      );
      if (signingSecret) {
        setDriverCookie(context, createSessionToken(signingSecret), isHttps);
      }

      return jsonNoStore({
        ok: true,
        isDriver: true,
        pinConfigured: true,
        pinManagedByEnv: false,
      });
    }

    if (action === 'login') {
      if (!auth.pinConfigured || !auth.signingSecret) {
        return jsonNoStore({ error: 'PIN ainda não configurado.' }, 400);
      }
      if (typeof body.pin !== 'string' || !body.pin.trim()) {
        return jsonNoStore({ error: 'Informe o PIN do motorista.' }, 400);
      }

      const matchesEnv = auth.envPin ? verifyPlaintextPin(body.pin, auth.envPin) : false;
      const matchesDb = !auth.pinManagedByEnv && configRow.pinHash
        ? verifyPin(body.pin, configRow.pinHash)
        : false;

      if (!matchesEnv && !matchesDb) {
        return jsonNoStore({ error: 'PIN incorreto.' }, 401);
      }

      setDriverCookie(context, createSessionToken(auth.signingSecret), isHttps);
      return jsonNoStore({
        ok: true,
        isDriver: true,
        pinConfigured: true,
        pinManagedByEnv: auth.pinManagedByEnv,
      });
    }

    if (action === 'change_pin') {
      if (!auth.isDriver) {
        return jsonNoStore({ error: 'Entre com o PIN atual antes de alterar.' }, 401);
      }
      if (auth.pinManagedByEnv) {
        return jsonNoStore(
          { error: 'O PIN está travado pela variável DRIVER_PIN na Netlify.' },
          403
        );
      }
      if (!isValidPinFormat(body.newPin)) {
        return jsonNoStore({ error: 'O novo PIN deve ter entre 4 e 20 caracteres.' }, 400);
      }

      const newHash = hashPin(body.newPin);
      await db.sql`
        UPDATE app_config
        SET pin_hash = ${newHash}, updated_at = NOW()
        WHERE id = 1
      `;

      const nextSecret = deriveSigningSecret(
        Netlify.env.get('SESSION_SECRET'),
        Netlify.env.get('DRIVER_PIN'),
        newHash
      );
      if (nextSecret) {
        setDriverCookie(context, createSessionToken(nextSecret), isHttps);
      }

      return jsonNoStore({ ok: true });
    }

    return jsonNoStore({ error: 'Ação inválida.' }, 400);
  } catch (error) {
    console.error('POST /api/auth failed:', error);
    return jsonNoStore({ error: 'Erro interno na autenticação.' }, 500);
  }
};

export const config: Config = {
  path: '/api/auth',
  method: ['POST', 'DELETE'],
};
