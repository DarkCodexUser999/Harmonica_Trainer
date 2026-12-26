// Puts the finished app in release/Harmonica Trainer, ready to copy to a drive.
// Replaces only the app itself. Recordings, songs, progress and a trained model already in that folder are kept.
import fs from 'node:fs';
const out = 'release/Harmonica Trainer', web = `${out}/app/web`;
fs.mkdirSync(web, { recursive: true });
for (const f of fs.readdirSync(web)) if (f !== 'model.json') fs.rmSync(`${web}/${f}`, { recursive: true });
fs.cpSync('dist', web, { recursive: true });
fs.copyFileSync('helper/helper.mjs', `${out}/app/helper.mjs`);
fs.copyFileSync('helper/Start Harmonica.command', `${out}/Start Harmonica.command`);
