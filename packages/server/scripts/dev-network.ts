// A private atproto network on this machine, for development and tests only:
// an identity directory (PLC) and one personal data server (PDS) with two
// accounts. Nothing here talks to the real network. Usage: pnpm dev:network
import './polyfill-disposable';
import { TestNetworkNoAppView } from '@atproto/dev-env';

const PDS_PORT = Number(process.env.DEV_PDS_PORT ?? 2583);
const PLC_PORT = Number(process.env.DEV_PLC_PORT ?? 2582);

const network = await TestNetworkNoAppView.create({ pds: { port: PDS_PORT, hostname: 'localhost' }, plc: { port: PLC_PORT } });
const accounts = [
  { handle: 'alice.test', email: 'alice@example.test', password: 'alice-pass' },
  { handle: 'bob.test', email: 'bob@example.test', password: 'bob-pass' },
];
for (const account of accounts) {
  const res = await fetch(`${network.pds.url}/xrpc/com.atproto.server.createAccount`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(account),
  });
  const body = (await res.json()) as { did?: string; message?: string };
  console.log(res.ok ? `account ${account.handle} ${body.did} password ${account.password}` : `account ${account.handle} failed: ${body.message}`);
}
console.log(`PDS ${network.pds.url}`);
console.log(`PLC ${network.plc.url}`);
console.log('ready');
process.on('SIGINT', () => void network.close().then(() => process.exit(0)));
process.on('SIGTERM', () => void network.close().then(() => process.exit(0)));
