import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://dcvsfudknwlfqqtmfbav.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRjdnNmdWRrbndsZnFxdG1mYmF2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1MDMyMTEsImV4cCI6MjExMjA3OTIxMX0.nAz8K6ps0u2GMgKS-VXLL4aHrP0c9ZJRYJjjbOhDkDo';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
