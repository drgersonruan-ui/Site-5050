import type { Config, Context } from '@netlify/functions';
import { db, getAuthStatus, getConfigRow, jsonNoStore } from '../lib/db';
import { validateSettingsPayload } from '../lib/validation';

export default async (req: Request, context: Context) => {
  try {
    const configRow = await getConfigRow();
    const auth = getAuthStatus(context, configRow.pinHash);

    if (!auth.isDriver) {
      return jsonNoStore(
        { error: 'Modo leitura: desbloqueie com o PIN do motorista para salvar ajustes.' },
        401
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return jsonNoStore({ error: 'JSON inválido.' }, 400);
    }

    const check = validateSettingsPayload(body);
    if (!check.ok) {
      return jsonNoStore({ error: check.error }, 400);
    }

    const s = check.data;
    await db.sql`
      UPDATE app_config
      SET my_name = ${s.myName},
          partner_name = ${s.partnerName},
          my_split_percent = ${s.mySplitPercent},
          daily_goal = ${s.dailyGoal},
          updated_at = NOW()
      WHERE id = 1
    `;

    return jsonNoStore({ settings: s });
  } catch (error) {
    console.error('PUT /api/settings failed:', error);
    return jsonNoStore({ error: 'Erro ao salvar configurações.' }, 500);
  }
};

export const config: Config = {
  path: '/api/settings',
  method: ['PUT'],
};
