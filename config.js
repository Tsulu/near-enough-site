// Settings for your copy of Near Enuff. These values are public by design (they ship to every browser).
// Leave the Supabase ones empty to run in demo mode: the game works, but only in this browser, with no sign-in.
window.NE_CONFIG = {
  supabaseUrl: 'https://gvpommwkeokevvrodpjx.supabase.co',      // e.g. 'https://abcdefghijkl.supabase.co'  (Supabase > Project Settings > API)
  supabaseAnonKey: 'sb_publishable_doFb0tfs4v-9BMPjUcUo_A_4Iy3nKTK',// the "anon" / "publishable" key from the same page. Never the service_role key.
  siteUrl: 'https://nearenuff.com/',          // e.g. 'https://nearenough.example/'  Used in shared results and invite links.
  epoch: '2026-12-30'     // launch day = board No.1. Keep the same as ne_epoch() in supabase/schema.sql.
};
