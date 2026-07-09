import { supabase } from '@/lib/supabase';

/** Calls the record_daily_checkin() RPC (see supabase/migrations
 * .../20250101000012_views_and_rpc.sql). Returns points awarded — 5 on a
 * fresh check-in, 0 if the user already checked in today. The RPC (not
 * this function) is what enforces "once per day," via a DB unique
 * constraint, so this is safe to call optimistically from the UI. */
export async function checkInToday(): Promise<number> {
  const { data, error } = await supabase.rpc('record_daily_checkin');
  if (error) throw error;
  return data ?? 0;
}
