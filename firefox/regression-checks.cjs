// Run: node regression-checks.cjs [extension-directory]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const directory = process.argv[2] || __dirname;
const content = fs.readFileSync(path.join(directory, 'content.js'), 'utf8');
const bridge = fs.readFileSync(path.join(directory, 'pageBridge.js'), 'utf8');
function section(source, start, end) {
  const offset = source.indexOf(start);
  assert.ok(offset >= 0, start);
  const limit = source.indexOf(end, offset);
  assert.ok(limit > offset, end);
  return source.slice(offset, limit);
}
async function main() {
  new vm.Script(content);
  new vm.Script(bridge);
  const sandbox = vm.createContext({
    atob, btoa, URLSearchParams, window: {}, providers: {},
    INITIAL_DOC_ID: 'initial', PAGINATION_DOC_ID: 'next',
    normalizeEdge: value => value,
    require: () => ({ token: 'test', USER_ID: 'test' }),
    fetch: async () => ({ ok: true, text: async () => sandbox.response }),
  });
  vm.runInContext(section(bridge, '  function parseChunks(', '  function normalizeActor(') +
    section(bridge, '  function ensureFeedbackID(', '  function resolveFeedbackFromPageDOM('), sandbox);
  for (const response of ['', '<html>login</html>', '{"data":{}}\ninvalid',
    '{"errors":[{"message":"failed"}]}', '{"error":1357001}', 'null', '[]']) {
    sandbox.response = response;
    await assert.rejects(sandbox.loadInitial('123456789012345'));
  }
  sandbox.response = '{"data":{"feedback":null}}';
  await assert.rejects(sandbox.loadInitial('123456789012345'));
  sandbox.response = JSON.stringify({data: {feedback: {reshares: {
    edges: [], page_info: {has_next_page: false}
  }}}});
  assert.equal((await sandbox.loadInitial('123456789012345')).rows.length, 0);
  sandbox.response = 'for (;;);' + sandbox.response;
  assert.equal((await sandbox.loadInitial('123456789012345')).rows.length, 0);
  sandbox.response = JSON.stringify({data: {node: {reshares: {
    edges: [{id: 'share'}], page_info: {has_next_page: true, end_cursor: 'next'}
  }}}});
  assert.equal((await sandbox.loadNext('123456789012345', 'first')).cursor, 'next');
  sandbox.response = JSON.stringify({data: {node: {reshares: {
    edges: [], page_info: {has_next_page: true}
  }}}});
  await assert.rejects(sandbox.loadNext('123456789012345', 'first'));

  const paging = section(content, '    async function loadMore()', '    body.addEventListener("scroll"');
  let calls = 0;
  let response;
  let fail = true;
  const rows = [];
  const pagingContext = vm.createContext({
    bridgeRequest: async () => { calls++; if (fail) throw Error('offline'); return response; },
    appendRows: incoming => rows.push(...incoming),
    updateBottomLoader() {}, isNearBottom: () => false,
  });
  vm.runInContext(`let closed = false, refreshInProgress = false, loadingMore = false;
    let paginationError = null, hasNextPage = true, cursor = 'first', dataGeneration = 1;
    const detected = {feedbackID: 'selected'};
    ${paging}
    function state() { return {cursor, hasNextPage, paginationError, loadingMore}; }
    function retry() { paginationError = null; return loadMore(); }
  `, pagingContext);
  await pagingContext.loadMore();
  assert.equal(pagingContext.state().cursor, 'first');
  assert.equal(pagingContext.state().hasNextPage, true);
  assert.ok(pagingContext.state().paginationError);
  await pagingContext.loadMore();
  assert.equal(calls, 1, 'scroll does not repeatedly retry failures');
  fail = false;
  response = {cursor: 'first', hasNextPage: true, rows: []};
  await pagingContext.retry();
  assert.ok(pagingContext.state().paginationError, 'stalled cursor is an error');
  response = {cursor: 'second', hasNextPage: false, rows: [{post_id:'share'}]};
  await pagingContext.retry();
  assert.equal(pagingContext.state().cursor, 'second');
  assert.equal(pagingContext.state().paginationError, null);
  assert.equal(rows.length, 1);
  assert.equal(pagingContext.state().loadingMore, false);

  const initial = section(content, '    async function loadInitialData(', '    refreshData =');
  let initialCalls = 0;
  const initialContext = vm.createContext({
    bridgeRequest: async (type, data) => {
      initialCalls++; assert.equal(type, 'LOAD_INITIAL'); assert.equal(data.feedbackID, 'selected');
      return {rows: [], cursor: null, hasNextPage: false};
    }, appendRows() {}, updateBottomLoader() {}, escapeUI: x => x, t: x => x,
  });
  vm.runInContext(`let dataGeneration = 0, paginationError = null, closed = false;
    let cursor, hasNextPage, refreshInProgress = false;
    const detected = {feedbackID:'selected', permalink:'https://www.facebook.com/posts/12345678',
      fallbackFeedbackIDs:['unrelated']};
    const known = new Set(), list = {}, bottomLoader = {style:{}}, refreshBtn = null;
    ${initial}`, initialContext);
  await initialContext.loadInitialData();
  assert.equal(initialCalls, 1, 'empty results never switch targets');

  let targetCalls = [];
  const fallbackContext = vm.createContext({
    bridgeRequest: async (type, data) => {
      targetCalls.push(data.feedbackID);
      if (data.feedbackID === 'media') return {rows:[], cursor:null, hasNextPage:false};
      if (data.feedbackID === 'wrapper') throw Error('wrong wrapper');
      return {rows:[{post_id:'visible'}], cursor:null, hasNextPage:false};
    }, appendRows: incoming => fallbackContext.rows.push(...incoming),
    updateBottomLoader() {}, escapeUI:x=>x, t:x=>x,
  });
  fallbackContext.rows = [];
  vm.runInContext(`let dataGeneration=0,paginationError=null,closed=false,cursor,hasNextPage,
    refreshInProgress=false; const detected={feedbackID:'media',postID:'media',source:'media',
    fallbackTargets:[{feedbackID:'wrapper',postID:'wrapper'},{feedbackID:'exact',postID:'exact'}]};
    const known=new Set(), list={}, bottomLoader={style:{}}, refreshBtn=null;
    function appendRows(items){ for(const item of items){ known.add(item.post_id); rows.push(item); } }
    ${initial}`, fallbackContext);
  await fallbackContext.loadInitialData();
  assert.deepEqual(targetCalls, ['media','wrapper','exact']);
  assert.equal(fallbackContext.rows.length, 1, 'same-post target chain finds visible rows');

  const fastContext = vm.createContext({
    bridgeRequest: async () => ({rows:[{post_id:'fast'}],cursor:null,hasNextPage:false}),
    updateBottomLoader(){}, escapeUI:x=>x, t:x=>x,
  });
  vm.runInContext(`let dataGeneration=0,paginationError=null,closed=false,cursor,hasNextPage,
    refreshInProgress=false; const detected={feedbackID:'primary',postID:'primary',
    fallbackTargetsPromise:new Promise(() => {})}; const known=new Set(), rows=[];
    const list={}, bottomLoader={style:{}}, refreshBtn=null;
    function appendRows(items){ for(const item of items){ known.add(item.post_id); rows.push(item); } }
    ${initial}`, fastContext);
  await Promise.race([
    fastContext.loadInitialData(),
    new Promise((_, reject) => setTimeout(() => reject(Error('primary waited for fallback discovery')), 100))
  ]);

  const recoveryContext = vm.createContext({
    setTimeout,
    resolveFeedbackFromPageWorld: async () => null,
    fetch: async () => ({ok:true, text:async () => '<html>post</html>'}),
    extractExactPostIDFromPermalinkHTML: () => ({
      feedbackID:'exact-feedback', postID:'exact-post'
    }),
    extractFeedbackTargetsForPost: () => []
  });
  vm.runInContext(section(content,
    '  function targetWithFallbackDiscovery(',
    '  async function resolveActiveReelFromPageWorld('
  ), recoveryContext);
  const recoverable = recoveryContext.targetWithFallbackDiscovery(
    {feedbackID:'relay-feedback', postID:'relay-post'},
    {}, {}, 'https://www.facebook.com/example/posts/pfbidExample'
  );
  const recoveredTargets = await recoverable.fallbackTargetsLoader();
  assert.equal(recoveredTargets[0].feedbackID, 'exact-feedback',
    'failed Relay targets recover the exact feedback ID from fresh permalink HTML');

  const htmlResolverContext = vm.createContext({
    atob, btoa, URL, URLSearchParams,
    location:{href:'https://www.facebook.com/'},
  });
  vm.runInContext(
    section(content, '  function decodeFeedbackCandidate(', '  function isProbablyTimestampAnchor(') +
    section(content, '  function exactPostFromPermalink(', '  function extractCorrelatedFeedbackTargets('),
    htmlResolverContext
  );
  const outerPermalink = 'https://www.facebook.com/person/posts/pfbidOuter';
  const coldFeedHTML = `<script>${JSON.stringify({
    feedback:{id:btoa('feedback:222222222222')},
    wrapper:{permalink_url:outerPermalink},
    attached_story:{
      feedback:{id:btoa('feedback:999999999999')},
      permalink_url:'https://www.facebook.com/original/posts/pfbidOriginal'
    }
  })}</script>`;
  const coldFeedTarget = htmlResolverContext.extractExactPostIDFromPermalinkHTML(
    coldFeedHTML, outerPermalink
  );
  assert.equal(coldFeedTarget.postID, '222222222222',
    'cold feed HTML correlates an outer permalink with feedback on its ancestor');

  class Anchor {
    constructor(text, href = '/posts/123456789') { this.innerText=text; this.href=href; }
    getAttribute() { return ''; }
    querySelector() { return null; }
    closest() { return null; }
  }
  const timestamp = vm.createContext({HTMLAnchorElement: Anchor, URL,
    location:{href:'https://www.facebook.com/example'}});
  vm.runInContext(section(content, '  function isProbablyTimestampAnchor(', '  function findPermalink('), timestamp);
  assert.equal(timestamp.isProbablyTimestampAnchor(new Anchor('View post')), false);
  assert.equal(timestamp.isProbablyTimestampAnchor(new Anchor('2 hours')), true);
  assert.equal(timestamp.isProbablyTimestampAnchor(new Anchor('٢ ساعات')), true);
  assert.equal(timestamp.isProbablyTimestampAnchor(new Anchor('2 hours', '/posts/123?comment_id=4')), false);
  assert.equal(timestamp.isProbablyTimestampAnchor(new Anchor('#123')), false);
  assert.equal(timestamp.canonicalPostPermalink(
    'https://www.facebook.com/name/posts/pfbidABC?comment_id=123&reply_comment_id=456&__tn__=R-R'
  ), 'https://www.facebook.com/name/posts/pfbidABC', 'comment timestamp resolves to its outer post permalink');
  const translations = JSON.parse(content.match(/const UI_TRANSLATIONS = (.*);/)[1]);
  assert.equal(translations.en.retry, 'Retry');
  assert.equal(translations.th.retry, 'ลองอีกครั้ง');
  console.log('PASS: syntax, query errors, empty results, pagination recovery, target preservation, timestamps and translations:', directory);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
