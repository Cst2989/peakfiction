import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { NextConfig } from 'next';

// Local development reads the one .env at the repository root. Hosted
// environments set the variables themselves, and then there is no file.
const rootEnv = join(process.cwd(), '..', '..', '.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const config: NextConfig = {
  // These packages ship TypeScript source.
  transpilePackages: ['@peakfiction/ui', '@peakfiction/tokens', '@peakfiction/catalog', '@peakfiction/server'],
  serverExternalPackages: ['postgres', '@atproto/oauth-client-node', '@atproto/api', '@atproto/lexicon'],
  // Sign-in on a developer machine must use 127.0.0.1 (atproto rule), so the dev server has to accept it.
  allowedDevOrigins: ['127.0.0.1'],
  // The dev badge covers the first tab of the bottom bar.
  devIndicators: false,
};
export default config;
