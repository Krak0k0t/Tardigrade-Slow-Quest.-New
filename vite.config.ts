import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

function scanPublicMusicDir(): string[] {
  const audioDir = path.resolve(__dirname, 'public/audio');
  if (!fs.existsSync(audioDir)) {
    return [];
  }
  return fs
    .readdirSync(audioDir)
    .filter((file) => /\.(ogg|mp3|m4a|wav)$/i.test(file))
    .sort();
}

export default defineConfig(() => {
  return {
    base: './',
    define: {
      __AVAILABLE_MUSIC_FILES__: JSON.stringify(scanPublicMusicDir()),
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'serve-itch-release-zip-in-dev',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use('/tardigrade_slow_quest_itch.zip', (_req, res, next) => {
            const zipFile = path.resolve(__dirname, 'release/tardigrade_slow_quest_itch.zip');
            if (!fs.existsSync(zipFile)) {
              next();
              return;
            }
            const stat = fs.statSync(zipFile);
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/zip');
            res.setHeader('Content-Length', String(stat.size));
            res.setHeader(
              'Content-Disposition',
              'attachment; filename="tardigrade_slow_quest_itch.zip"'
            );
            fs.createReadStream(zipFile).pipe(res);
          });
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
