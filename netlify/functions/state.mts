import type { Config, Context } from '@netlify/functions';
import { getAuthStatus, getConfigRow, jsonNoStore, listShifts } from '../lib/db';

export default async (_req: Request, context: Context) => {
  try {
    const [configRow, shifts] = await Promise.all([getConfigRow(), listShifts()]);
    const auth = getAuthStatus(context, configRow.pinHash);

    return jsonNoStore({
      shifts,
      settings: {
        myName: configRow.myName,
        partnerName: configRow.partnerName,
        mySplitPercent: configRow.mySplitPercent,
        dailyGoal: configRow.dailyGoal,
      },
      auth: {
        isDriver: auth.isDriver,
        pinConfigured: auth.pinConfigured,
        pinManagedByEnv: auth.pinManagedByEnv,
      },
      serverTime: new Date().toISOString(),
    });
  } catch (error) {
    console.error('GET /api/state failed:', error);
    return jsonNoStore({ error: 'Erro ao carregar dados do banco online.' }, 500);
  }
};

export const config: Config = {
  path: '/api/state',
  method: ['GET'],
};
