// Talks to the server. With Supabase keys in config.js it's the real thing;
// without them it loads demo.js, which plays the same game entirely in this browser.
export async function makeApi(cfg) {
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) {
    const m = await import('./demo.js');
    return m.demoApi(cfg);
  }
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  const sb = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  // Everyone gets a guest account straight away, so their darts are saved on the server
  // and scored there. Signing in with Google later carries the guest's rounds over.
  let { data: { session } } = await sb.auth.getSession();
  if (!session) {
    const { data, error } = await sb.auth.signInAnonymously();
    if (error) throw new Error("Couldn't start a guest session. (If you run this site: turn on anonymous sign-ins in Supabase.) " + error.message);
    session = data.session;
  }

  const call = async (fn, args) => {
    const { data, error } = await sb.rpc(fn, args);
    if (error) throw new Error(error.message);
    return data;
  };

  // Back from Google with a guest's rounds to carry over.
  const claim = localStorage.getItem('ne:claim');
  if (claim && !session.user.is_anonymous) {
    localStorage.removeItem('ne:claim');
    try { await call('ne_redeem', { t: claim }); } catch (e) { /* the account still works without it */ }
  }

  return {
    mode: 'live',
    me: () => call('ne_me'),
    today: d => call('ne_today', { d }),
    draw: (d, k) => call('ne_draw', { d, kk: k }),
    throw: (d, k, g) => call('ne_throw', { d, kk: k, g }),
    rounds: () => call('ne_rounds'),
    dist: d => call('ne_dist', { d }),
    board: d => call('ne_board', { d }),
    setName: n => call('ne_set_name', { n }),
    addFriend: code => call('ne_add_friend', { code }),
    removeFriend: id => call('ne_remove_friend', { other: id }),
    async signIn() {
      const t = await call('ne_claim');
      if (t) localStorage.setItem('ne:claim', t);
      const { error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: location.origin + location.pathname }
      });
      if (error) throw new Error(error.message);
    },
    async signOut() { await sb.auth.signOut(); },
    async deleteMe() { await call('ne_delete_me'); await sb.auth.signOut(); }
  };
}
