// Creates .env from .env.example with random secrets. Never overwrites an existing file.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

if (existsSync('.env')) {
  console.log('.env already exists, leaving it untouched.');
} else {
  const secret = () => randomBytes(32).toString('hex');
  const content = readFileSync('.env.example', 'utf8')
    .replace('POSTGRES_PASSWORD=change-me', `POSTGRES_PASSWORD=${secret()}`)
    .replace('SECRET_KEY=change-me', `SECRET_KEY=${secret()}`);
  writeFileSync('.env', content);
  console.log('Created .env');
}
