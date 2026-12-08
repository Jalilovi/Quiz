import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const { VITE_SUPABASE_PUBLISHABLE_KEY: key } = loadEnv(mode, process.cwd(), 'VITE_');
  if (key && !key.startsWith('sb_publishable_')) {
    let legacyRole;
    try {
      legacyRole = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role;
    } catch {
      legacyRole = null;
    }
    if (legacyRole !== 'anon') throw new Error('Use a Supabase publishable key or legacy anon key.');
  }
  return {
    base: './',
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            supabase: ['@supabase/supabase-js'],
            math: ['katex'],
          },
        },
      },
    },
  };
});
