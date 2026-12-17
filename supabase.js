import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://fkyuiwdeuowskxmlqgvj.supabase.co";
const SUPABASE_KEY = "sb_publishable_udnLf4qxoBe9ai4ez6Pe-g_pgp2TAQi";

export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);