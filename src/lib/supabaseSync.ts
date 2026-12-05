import { Database } from '../types';
import { fetchDatabaseFromSupabase, saveDatabaseToSupabase } from './supabaseService';

export async function fetchStateFromSupabase(): Promise<Database | null> {
  return await fetchDatabaseFromSupabase();
}

export async function saveStateToSupabase(db: Database): Promise<void> {
  await saveDatabaseToSupabase(db);
}
