/**
 * PM2 configuration for the storefront on the production server.
 *
 * The deploy (.github/workflows/deploy.yml) ships Next's standalone build to
 * $APP_DIR/.next/standalone and starts it with:
 *
 *   pm2 delete storefront; pm2 start ecosystem.config.js
 *
 * Start it the same way by hand. Don't use `npm start` (`next start`): it does
 * not run a standalone build.
 */

const fs = require('fs');
const path = require('path');

const appDir = path.join(__dirname, '.next', 'standalone');
const server = path.join(appDir, 'server.js');
const logDir = path.join(__dirname, 'logs');

if (!fs.existsSync(server)) {
  throw new Error(`No standalone build at ${server}. Deploy one, or run "npm run build" first.`);
}
fs.mkdirSync(logDir, { recursive: true });

module.exports = {
  apps: [
    {
      name: 'storefront',
      script: server,
      cwd: appDir,
      // The node this file is loaded with (the deploy selects Node 20 with nvm), not
      // whichever node the PM2 daemon happened to start under. Next 16 needs >= 20.9.
      interpreter: process.execPath,
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        HOSTNAME: '0.0.0.0',
      },
      error_file: path.join(logDir, 'pm2-error.log'),
      out_file: path.join(logDir, 'pm2-out.log'),
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      autorestart: true,
      max_restarts: 10,
      min_uptime: '10s',
      restart_delay: 2000,
      max_memory_restart: '1G',
      watch: false,
    },
  ],
};
