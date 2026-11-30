'use strict';
const fs = require('fs');
const path = require('path');
function loadEnvFile() {
  const root = path.resolve(__dirname, '..');
  // `.env.local` wins over `.env`; already-set process/Vercel variables win over both.
  for (const fileName of ['.env.local', '.env']) {
    const file = path.join(root, fileName);
    if (!fs.existsSync(file)) continue;
    for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const index = line.indexOf('=');
      if (index < 1) continue;
      const key = line.slice(0, index).trim();
      let value = line.slice(index + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      if (!(key in process.env)) process.env[key] = value;
    }
  }
}
module.exports = { loadEnvFile };
