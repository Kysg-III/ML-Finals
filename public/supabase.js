import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// KYSG / DeskVision has its OWN Supabase project (separate from mlvercelwebsite).
// Project ref: fkyuiwdeuowskxmlqgvj
// Keep this file and ../supabase.js on the same project.
const SUPABASE_URL = "https://fkyuiwdeuowskxmlqgvj.supabase.co";
const SUPABASE_KEY = "sb_publishable_udnLf4qxoBe9ai4ez6Pe-g_pgp2TAQi";

export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);
