import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

const serverEnvPath = fileURLToPath(new URL('../../.env', import.meta.url));
const result = dotenv.config({ path: serverEnvPath });

if (result.error && result.error.code !== 'ENOENT') throw result.error;

// Preserve host-provided variables while tolerating whitespace in copied keys.
for (const name of ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET']) {
  if (typeof process.env[name] === 'string') process.env[name] = process.env[name].trim();
}
