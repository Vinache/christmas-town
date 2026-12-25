import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config();

export const SERVER_CONFIG = {
  port: Number(process.env.PORT || 3001),
  townName: (process.env.TOWN_NAME || '我们的圣诞小镇').trim(),
  dataDir: path.resolve(process.cwd(), process.env.DATA_DIR || './data'),
  supabaseUrl: (process.env.SUPABASE_URL || '').trim(),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
  supabaseBucket: (process.env.SUPABASE_BUCKET || 'town-media').trim(),
  adminPassword: (process.env.ADMIN_PASSWORD || process.env.MAYOR_PASSWORD || 'xmas2026').trim(),
  maxResidents: 20,
  targetResidents: 20,
  maxUploadBytes: 3 * 1024 * 1024, // 3MB
};

export function isSupabaseConfigured(): boolean {
  return Boolean(SERVER_CONFIG.supabaseUrl && SERVER_CONFIG.supabaseServiceRoleKey);
}
