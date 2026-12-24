// Puts the finished app in release/Harmonica Trainer, ready to copy to a drive.
import fs from 'node:fs';
const out = 'release/Harmonica Trainer';
fs.rmSync('release', { recursive: true, force: true });
fs.mkdirSync(`${out}/app`, { recursive: true });
fs.cpSync('dist', `${out}/app/web`, { recursive: true });
fs.copyFileSync('helper/helper.mjs', `${out}/app/helper.mjs`);
fs.copyFileSync('helper/Start Harmonica.command', `${out}/Start Harmonica.command`);
