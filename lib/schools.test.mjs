import assert from 'node:assert/strict';
import { genesisBase, accountSeed } from './schools.js';
import { SB_BASE } from './genesis.js';
assert.equal(genesisBase(), SB_BASE); assert.equal(genesisBase('sb'), SB_BASE);
assert.equal(genesisBase('https://parents.c2.genesisedu.net/mcmsnj/sis/view?gohome=true'), 'https://parents.c2.genesisedu.net/mcmsnj');
assert.equal(genesisBase('https://parents.pthsd.k12.nj.us/genesis/parents'), 'https://parents.pthsd.k12.nj.us/genesis');
assert.equal(genesisBase('https://parents.livingston.org/livingston/sis/view?gohome=true'), 'https://parents.livingston.org/livingston');
for (const bad of ['http://parents.c2.genesisedu.net/x', 'https://evil.com/steal', 'https://127.0.0.1/genesis', 'https://localhost/genesis', 'https://a.genesisedu.net/', 'https://u:p@x.genesisedu.net/a', 'https://x.genesisedu.net:8443/a', 'javascript:alert(1)'])
  assert.throws(() => genesisBase(bad), /not a Genesis link/, bad);
assert.equal(accountSeed(SB_BASE, ' Bob '), 'bob');
assert.equal(accountSeed('https://x.genesisedu.net/a', 'Bob'), 'https://x.genesisedu.net/a|bob');
console.log('schools ok');
