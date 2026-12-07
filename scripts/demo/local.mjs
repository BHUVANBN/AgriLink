// Machine-local settings kept out of git (scripts/demo/local.json):
//   { "password": "<demo account password>", "blur": ["<text to blur in recordings>", ...] }
import fs from 'fs';
const file = new URL('./local.json', import.meta.url);
const local = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
export const PASSWORD = process.env.DEMO_PASSWORD || local.password;
export const BLUR = local.blur ?? [];
if (!PASSWORD) throw new Error('Set the demo password in scripts/demo/local.json or DEMO_PASSWORD');
