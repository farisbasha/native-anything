import { createClient } from '@supabase/supabase-js';
export const supabase = createClient(process.env.SUPABASE_URL as string, 'k');
export const q = () => supabase.from('profiles').select('*').limit(1);
