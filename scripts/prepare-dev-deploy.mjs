import { appendFileSync } from 'node:fs';

import { prepareDevDeploy } from './lib/dev-deploy.mjs';

const result = await prepareDevDeploy({
  dist: 'dist',
  site: 'https://auxiliar-jogos-dev.yuiti-onoue.workers.dev',
  workerName: 'auxiliar-jogos-dev',
  accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
  apiToken: process.env.CLOUDFLARE_API_TOKEN,
});
appendFileSync(process.env.GITHUB_OUTPUT, `publish=${result.publish}\nbuild=${result.build}\n`);
