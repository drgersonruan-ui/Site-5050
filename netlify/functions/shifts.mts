import { randomUUID } from 'node:crypto';
import type { Config, Context } from '@netlify/functions';
import {
  db,
  getAuthStatus,
  getConfigRow,
  jsonNoStore,
  listShifts,
  mapShiftRow,
} from '../lib/db';
import { validateShiftPayload, type ValidShiftPayload } from '../lib/validation';

export default async (req: Request, context: Context) => {
  try {
    const configRow = await getConfigRow();
    const auth = getAuthStatus(context, configRow.pinHash);

    if (!auth.isDriver) {
      return jsonNoStore(
        { error: 'Modo leitura: desbloqueie com o PIN do motorista para alterar dados.' },
        401
      );
    }

    const url = new URL(req.url);
    const paramId = context.params.id;

    if (req.method === 'POST') {
      let body: Record<string, unknown>;
      try {
        body = (await req.json()) as Record<string, unknown>;
      } catch {
        return jsonNoStore({ error: 'JSON inválido.' }, 400);
      }

      // Batch replace (for JSON backup restore or loading demo data)
      if (body.replaceAll === true && Array.isArray(body.shifts)) {
        const validatedList: ValidShiftPayload[] = [];
        for (const item of body.shifts) {
          const check = validateShiftPayload(item);
          if (!check.ok) {
            return jsonNoStore({ error: check.error }, 400);
          }
          validatedList.push(check.data);
        }

        const client = await db.pool.connect();
        try {
          await client.query('BEGIN');
          await client.query('DELETE FROM shifts');
          for (const s of validatedList) {
            const id = s.id || randomUUID();
            const createdAt = s.createdAt || new Date().toISOString();
            await client.query(
              `INSERT INTO shifts (id, date, start_time, end_time, revenue, km, notes, created_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
              [id, s.date, s.startTime, s.endTime, s.revenue, s.km, s.notes, createdAt]
            );
          }
          await client.query('COMMIT');
        } catch (txError) {
          await client.query('ROLLBACK');
          throw txError;
        } finally {
          client.release();
        }

        const shifts = await listShifts();
        return jsonNoStore({ shifts });
      }

      // Single shift insert
      const check = validateShiftPayload(body);
      if (!check.ok) {
        return jsonNoStore({ error: check.error }, 400);
      }

      const s = check.data;
      const id = s.id || randomUUID();
      const createdAt = s.createdAt || new Date().toISOString();

      const inserted = await db.sql<{
        id: string;
        date: string;
        start_time: string;
        end_time: string;
        revenue: number;
        km: number;
        notes: string | null;
        created_at: string | Date;
      }>`
        INSERT INTO shifts (id, date, start_time, end_time, revenue, km, notes, created_at)
        VALUES (${id}, ${s.date}, ${s.startTime}, ${s.endTime}, ${s.revenue}, ${s.km}, ${s.notes}, ${createdAt})
        RETURNING id, date, start_time, end_time, revenue, km, notes, created_at
      `;

      return jsonNoStore({ shift: mapShiftRow(inserted[0]) }, 201);
    }

    if (req.method === 'PUT') {
      if (!paramId) {
        return jsonNoStore({ error: 'ID do turno não informado.' }, 400);
      }
      let body: unknown;
      try {
        body = await req.json();
      } catch {
        return jsonNoStore({ error: 'JSON inválido.' }, 400);
      }

      const check = validateShiftPayload(body);
      if (!check.ok) {
        return jsonNoStore({ error: check.error }, 400);
      }
      const s = check.data;

      const updated = await db.sql<{
        id: string;
        date: string;
        start_time: string;
        end_time: string;
        revenue: number;
        km: number;
        notes: string | null;
        created_at: string | Date;
      }>`
        UPDATE shifts
        SET date = ${s.date},
            start_time = ${s.startTime},
            end_time = ${s.endTime},
            revenue = ${s.revenue},
            km = ${s.km},
            notes = ${s.notes}
        WHERE id = ${paramId}
        RETURNING id, date, start_time, end_time, revenue, km, notes, created_at
      `;

      if (updated.length === 0) {
        return jsonNoStore({ error: 'Turno não encontrado.' }, 404);
      }

      return jsonNoStore({ shift: mapShiftRow(updated[0]) });
    }

    if (req.method === 'DELETE') {
      if (url.searchParams.get('all') === 'true' && !paramId) {
        await db.sql`DELETE FROM shifts`;
        return jsonNoStore({ ok: true });
      }
      if (!paramId) {
        return jsonNoStore({ error: 'ID do turno não informado.' }, 400);
      }

      await db.sql`DELETE FROM shifts WHERE id = ${paramId}`;
      return jsonNoStore({ ok: true });
    }

    return jsonNoStore({ error: 'Método não permitido.' }, 405);
  } catch (error) {
    console.error('shifts API error:', error);
    return jsonNoStore({ error: 'Erro ao salvar turnos no banco online.' }, 500);
  }
};

export const config: Config = {
  path: ['/api/shifts', '/api/shifts/:id'],
  method: ['POST', 'PUT', 'DELETE'],
};
