// Keeps an account out, or lets it back in.
//   pnpm block did:plc:… "why"      removes what it put here and refuses it from now on
//   pnpm block name.example "why"   the same, by handle
//   pnpm block --undo did:plc:…     lets it back in (what was removed comes back when it signs in)
import { connect } from '@peakfiction/catalog';
import { findPerson } from '../src/entries';
import { blockAccount, unblockAccount } from '../src/moderation';

const args = process.argv.slice(2);
const undo = args[0] === '--undo';
const [who, reason] = undo ? args.slice(1) : args;
if (!who) {
  console.error('Say who: pnpm block <did or handle> ["reason"]');
  process.exit(1);
}
const { db, close } = connect();
const did = who.startsWith('did:') ? who : (await findPerson(db, who))?.did;
if (!did) {
  console.error(`Nobody here by the name ${who}. Use their account id (did:…) instead.`);
  await close();
  process.exit(1);
}
if (undo) await unblockAccount(db, did);
else await blockAccount(db, did, reason ?? null);
console.log(`${undo ? 'Let back in' : 'Blocked and removed'}: ${did}`);
await close();
