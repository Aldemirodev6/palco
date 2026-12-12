import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';

// Carrega o .env da raiz do monorepo (partilhado com o docker-compose).
config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)) });
