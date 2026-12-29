// Settings for your copy of Near Enough. These values are public by design (they ship to every browser).
// Leave the Supabase ones empty to run in demo mode: the game works, but only in this browser, with no sign-in.
window.NE_CONFIG = {
  supabaseUrl: '',        // e.g. 'https://abcdefghijkl.supabase.co'  (Supabase > Project Settings > API)
  supabaseAnonKey: '',    // the "anon" / "publishable" key from the same page. Never the service_role key.
  siteUrl: 'https://tsulu.github.io/near-enough-site/',       // e.g. 'https://nearenough.example/'  Used in shared results and invite links.
  epoch: '2026-12-30'     // launch day = board No.1. Keep the same as ne_epoch() in supabase/schema.sql.
};
