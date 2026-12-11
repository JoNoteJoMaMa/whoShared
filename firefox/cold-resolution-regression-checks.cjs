const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const path = require('node:path');
const directory = process.argv[2] || __dirname;
const source = fs.readFileSync(path.join(directory, 'content.js'), 'utf8');
const start = source.indexOf('    let pageWorldResolved =');
const end = source.indexOf('    // 1. Exact top-level header permalink.', start);
assert(start >= 0 && end > start);
const block = source.slice(start, end);
(async () => {
  for (const immediate of [true, false]) {
    const root = {}, marker = {}, target = {feedbackID:'feedback', postID:'123456789'};
    let attempts = 0, warmed = 0;
    const context = vm.createContext({root, shareMarker:marker, localPermalink:'',
      resolveFeedbackFromPageWorld: async (r,m) => {
        assert.equal(r,root); assert.equal(m,marker);
        attempts++; return immediate || warmed ? target : null;
      },
      warmColdPostIdentity:async r => { assert.equal(r,root); warmed++; }
    });
    const result = await vm.runInContext('(async()=>{'+block+'})()',context);
    assert.equal(result,target);
    assert.equal(attempts,immediate ? 1 : 2);
    assert.equal(warmed,immediate ? 0 : 1);
  }
  console.log('PASS: cold non-media resolution retries the clicked card; ready cards skip warming');
})().catch(error => {console.error(error);process.exitCode=1;});
