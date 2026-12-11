const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const directory = process.argv[2] || __dirname;
const content = fs.readFileSync(path.join(directory, 'content.js'), 'utf8');
const bridge = fs.readFileSync(path.join(directory, 'pageBridge.js'), 'utf8');
function section(source, start, end) {
  const offset = source.indexOf(start), limit = source.indexOf(end, offset);
  assert.ok(offset >= 0 && limit > offset);
  return source.slice(offset, limit);
}
class Element {
  constructor(attrs = {}, children = []) {
    this.attrs = attrs;
    this.children = children;
    this.parentElement = null;
    this.innerHTML = '';
    this.innerText = '';
    this.rect = {width:340, height:450, right:1380, bottom:800};
    children.forEach(child => { child.parentElement = this; });
  }
  getAttribute(key) { return this.attrs[key] || null; }
  cloneNode() {
    const clone = new Element({...this.attrs}, this.children.map(child => child.cloneNode(true)));
    clone.innerHTML = this.innerHTML;
    clone.href = this.href;
    return clone;
  }
  remove() {
    if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(child => child !== this);
  }
  getAttributeNames() { return Object.keys(this.attrs); }
  getBoundingClientRect() { return this.rect; }
  contains(node) { return node === this || this.children.some(child => child.contains(node)); }
  matches(selector) {
    return selector.split(',').some(part => {
      part = part.trim();
      if (part === '*') return true;
      if (part === '[role="article"] [role="article"]') {
        return this.getAttribute('role') === 'article' &&
          !!this.parentElement?.closest('[role="article"]');
      }
      const attr = part.match(/^\[([^\]~*^=]+)([*^]?)="([^"]*)"\]$/);
      if (attr) {
        const value = this.getAttribute(attr[1]) || '';
        return attr[2] === '*' ? value.includes(attr[3]) : attr[2] === '^' ? value.startsWith(attr[3]) : value === attr[3];
      }
      return false;
    });
  }
  closest(selector) {
    for (let node = this; node; node = node.parentElement) if (node.matches(selector)) return node;
    return null;
  }
  querySelectorAll(selector) {
    return this.children.flatMap(child => [child, ...child.querySelectorAll('*')]).filter(child => {
      if (selector.includes('a[href') && child.href) return true;
      return child.matches(selector);
    });
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}
const document = {body:new Element()};
const context = vm.createContext({
  Element, HTMLElement:Element, document, window:{innerWidth:1400,innerHeight:800},
  getComputedStyle:node => ({position:node.fixed ? 'fixed' : 'static'}),
  isMessengerSurface:() => false,
  coldTimestampControl:() => null,
  isProbablyTimestampAnchor:() => false,
});
vm.runInContext(section(content, '  function isNestedSharedContent(', '  function findPermalinkAcrossPostScopes('), context);
vm.runInContext(section(content, '  function isDockedMessengerWindow(', '  function isMessengerSurface(') +
  section(content, '  function findPostRoot(el)', '  function accessibleText('), context);
for (const right of [1380, 1020, 360]) {
  const composer = new Element();
  const controls = Array.from({length:4}, () => new Element({role:'button'}));
  const chat = new Element({role:'dialog', 'aria-label':'บุคคล / Personne / 人'}, controls);
  chat.fixed = true;
  chat.rect.right = right;
  chat.querySelector = selector => selector.includes('contenteditable') ? composer :
    selector.includes('[role="log"]') ? new Element({role:'log'}) : null;
  assert.equal(context.isDockedMessengerWindow(chat), true, 'chat at '+right);
}
const blockedChat = new Element({'data-pagelet':'MWChatTab'});
assert.equal(context.isDockedMessengerWindow(blockedChat), true, 'chat without composer');
const postDialog = new Element({role:'dialog'}, Array.from({length:4}, () => new Element({role:'button'})));
postDialog.querySelector = () => new Element();
assert.equal(context.isDockedMessengerWindow(postDialog), false, 'ordinary nonfixed dialog');
const marker = new Element({'data-ad-rendering-role':'share_button', 'data-fbvr-resolve-key':'clicked'});
const card = new Element({role:'article', 'data-fbvr-resolve-root-key':'clicked'}, [marker]);
const firstCard = new Element({role:'article'}, [new Element({'data-ad-rendering-role':'share_button'})]);
const timeline = new Element({'data-pagelet':'ProfileTimeline'}, [firstCard, card]);
assert.equal(context.findPostRoot(marker), card, 'second card rather than profile timeline');
const duplicateShare = new Element({'data-ad-rendering-role':'share_button'});
card.children.push(duplicateShare); duplicateShare.parentElement = card;
assert.equal(context.findPostRoot(marker), card, 'multiple native markers in one article remain one post');
duplicateShare.remove();
// Diagnostic from the missing English video post: one Share marker, two
// comment articles in the footer, and no article role on the post itself.
const videoMarker = new Element({'data-ad-rendering-role':'share_button'});
const footer = new Element({}, [videoMarker, new Element({role:'article'}), new Element({role:'article'})]);
const videoLink = new Element(); videoLink.href = 'https://www.facebook.com/posts/333333333333333';
const unmarkedPost = new Element({}, [videoLink, footer]);
const neighbor = new Element({}, [new Element({'data-ad-rendering-role':'share_button'})]);
const unmarkedList = new Element({}, [unmarkedPost, neighbor]);
assert.equal(context.findPostRoot(videoMarker), unmarkedPost,
  'comment articles do not stop traversal before the full video card');
assert.notEqual(context.findPostRoot(videoMarker), unmarkedList,
  'multiple native Share markers still stop traversal into neighboring posts');
const commentOnlyMarker = new Element({'data-ad-rendering-role':'share_button'});
const commentTimestamp = new Element();
commentTimestamp.href = 'https://www.facebook.com/name/posts/pfbidOuter?comment_id=123';
const commentOnlyFooter = new Element({}, [commentOnlyMarker, commentTimestamp]);
const enclosingMedia = new Element();
enclosingMedia.href = 'https://www.facebook.com/photo/?fbid=666666666666666';
const commentOnlyCard = new Element({}, [enclosingMedia, commentOnlyFooter]);
assert.equal(context.findPostRoot(commentOnlyMarker), commentOnlyCard,
  'comment-only timestamp links cannot truncate the post before its media');
const outerShare = new Element({'data-ad-rendering-role':'share_button'});
const originalMedia = new Element(); originalMedia.href = 'https://www.facebook.com/photo/?fbid=444444444444444';
const attachedOriginal = new Element({'data-ad-rendering-role':'attached_story'}, [originalMedia]);
const partialSharedCard = new Element({}, [outerShare, attachedOriginal]);
const outerPermalink = new Element(); outerPermalink.href = 'https://www.facebook.com/posts/555555555555555';
const completeSharedCard = new Element({}, [outerPermalink, partialSharedCard]);
assert.equal(context.findPostRoot(outerShare), completeSharedCard,
  'embedded original links cannot define the outer shared-post boundary');
const coldShare = new Element({'data-ad-rendering-role':'share_button'});
const coldPhoto = new Element();
coldPhoto.href = 'https://www.facebook.com/photo/?fbid=444444444444444';
const coldMediaSection = new Element({}, [coldPhoto, coldShare]);
const coldOuterHeader = new Element();
coldOuterHeader.href = 'https://www.facebook.com/person/posts/pfbidColdOuter';
const coldReshareCard = new Element({}, [coldOuterHeader, coldMediaSection]);
const coldNeighbor = new Element({}, [new Element({'data-ad-rendering-role':'share_button'})]);
new Element({}, [coldReshareCard, coldNeighbor]);
assert.equal(context.findPostRoot(coldShare), coldReshareCard,
  'media-only action sections climb to the cold reshare outer header');
assert.equal(context.hasNestedSharedStory(completeSharedCard, outerShare), true,
  'nested shared posts disable media-first resolution');
assert.equal(context.hasNestedSharedStory(unmarkedPost, videoMarker), false,
  'comment articles do not disable the fast media path');
const markerlessReshare = new Element({}, [
  new Element({'data-ad-rendering-role':'profile_name'}),
  new Element({'data-ad-rendering-role':'profile_name'})
]);
assert.equal(context.hasNestedSharedStory(markerlessReshare), true,
  'duplicate story profile sections identify a reshare without attached_story');
const labelContext = vm.createContext({HTMLElement:Element, isExcludedSurface:() => false});
const bareMarker = new Element({'data-ad-rendering-role':'share_button'});
bareMarker.rect = {top:728,bottom:728,width:20,height:0};
const bareFooter = new Element({}, [bareMarker]);
bareFooter.rect = {top:696,bottom:740,width:554,height:44};
const trackingOnly = new Element(); trackingOnly.href = 'https://www.facebook.com/?__cft__[0]=tracking';
const bareCard = new Element({}, [trackingOnly, bareFooter]);
bareCard.rect = {top:-119,bottom:740,width:554,height:859};
// The lightweight fixture matches a[href] separately from post-link selectors.
const bareQuery = bareCard.querySelector.bind(bareCard);
bareCard.querySelector = selector => selector === 'a[href]' ? trackingOnly : bareQuery(selector);
const bareQueryAll = bareCard.querySelectorAll.bind(bareCard);
bareCard.querySelectorAll = selector => bareQueryAll(selector).filter(node =>
  node !== trackingOnly || !selector.includes('a[href*='));
const bareList = new Element({}, [bareCard, new Element({}, [
  new Element({'data-ad-rendering-role':'share_button'})
])]);
assert.equal(context.findPostRoot(bareMarker), bareCard,
  'unmarked tracking-link card resolves below the multi-post ancestor');
bareCard.rect = {top:696,bottom:740,width:554,height:44};
assert.equal(context.findPostRoot(bareMarker), null,
  'a footer with tracking links cannot qualify as the full post');
const coldMarkerOnly = new Element({'data-ad-rendering-role':'share_button'});
const coldFooterOnly = new Element({}, [coldMarkerOnly]);
const trackingTimestamp = new Element();
const trackingCard = new Element({}, [trackingTimestamp, coldFooterOnly]);
new Element({role:'feed'}, [trackingCard]);
context.coldTimestampControl = root => root.contains(trackingTimestamp) ? trackingTimestamp : null;
assert.equal(context.findPostRoot(coldMarkerOnly), trackingCard,
  'tracking-only timestamp supplies a card scope before permalink hydration');
context.coldTimestampControl = () => null;
const placeholderShare = new Element({'data-ad-rendering-role':'share_button'});
const placeholderHeader = new Element({'data-ad-rendering-role':'story_header'});
const placeholderCard = new Element({}, [placeholderHeader, placeholderShare]);
const nativeQuery = placeholderCard.querySelector.bind(placeholderCard);
placeholderCard.querySelector = selector => selector === 'video' ? new Element() : nativeQuery(selector);
new Element({role:'feed'}, [placeholderCard]);
assert.equal(context.findPostRoot(placeholderShare), placeholderCard,
  'cold video with a story header and no hydrated permalink still gets a post root');
// User's compact ad control: icon + empty share marker, then a count wrapper;
// no role=button, post URL, article role, or video is required.
const adShare = new Element({'data-ad-rendering-role':'share_button'});
const adIconWrapper = new Element({}, [new Element(), adShare]);
const adCount = new Element(); adCount.textContent = '30';
const adControl = new Element({}, [adIconWrapper, new Element({}, [adCount])]);
const adHeader = new Element({'data-ad-rendering-role':'story_header'});
const adCard = new Element({}, [adHeader, new Element(), adControl]);
const adjacentAd = new Element({}, [new Element({'data-ad-rendering-role':'share_button'})]);
new Element({role:'feed'}, [adCard, adjacentAd]);
assert.equal(context.findPostRoot(adShare), adCard,
  'image/link ad resolves its full card without video or a post permalink');
const authorLink = new Element(); authorLink.href = 'https://www.facebook.com/makro';
const authorHeading = new Element({role:'heading'}, [authorLink]);
adCard.children[0] = authorHeading; authorHeading.parentElement = adCard;
assert.equal(context.findPostRoot(adShare), adCard,
  'author heading identifies an ad without a story_header marker');
adCard.children.shift(); authorHeading.parentElement = null;
assert.equal(context.findPostRoot(adShare), null,
  'share row alone does not invent a post boundary');
vm.runInContext(section(content, '  function explicitShareControl(', '  function visibleRect('), labelContext);
for (const text of ['Share', 'แชร์', 'Partager', '118 shares', '1.2K shares', 'Shares: 118']) {
  const control = new Element({'aria-label':'Other accessible description', title:text});
  control.textContent = text;
  assert.equal(labelContext.explicitShareControl(control), true, 'independent label: '+text);
}
const unrelated = new Element({'aria-label':'Like'}); unrelated.textContent = 'Like';
assert.equal(labelContext.explicitShareControl(unrelated), false);
for (const label of ['Share', '102 shares']) {
  const compact = new Element({role:'button'});
  compact.textContent = '102';
  compact.querySelectorAll = () => [new Element({'aria-label':label})];
  assert.equal(labelContext.explicitShareControl(compact), true,
    'count-only compact control with icon label: '+label);
}
const countOnly = new Element({role:'button'}); countOnly.textContent = '102';
assert.equal(labelContext.explicitShareControl(countOnly), false,
  'a bare count does not identify a share control');

const firstID = '111111111111111', secondID = '222222222222222';
const records = {
  first: {__typename:'Story', id:'first', actors:[{id:'same-author'}], feedback:{id:btoa('feedback:'+firstID)}},
  second: {__typename:'Story', id:'second', actors:[{id:'same-author'}], feedback:{id:btoa('feedback:'+secondID)}},
};
const author = new Element(); author.href = 'https://www.facebook.com/profile.php?id=same-author';
card.children.push(author); author.parentElement = card;
const doc = {
  body:timeline,
  querySelectorAll:selector => selector === '[data-fbvr-resolve-key]' ? [marker] :
    selector === '[data-fbvr-resolve-root-key]' ? [card] : [firstCard, card],
};
const resolver = vm.createContext({
  Element, HTMLElement:Element, document:doc, atob, btoa, URL, console,
  location:{pathname:'/same-author',search:'',origin:'https://www.facebook.com'},
  window:{require:() => ({getStore:() => ({getSource:() => ({_records:records})})})},
});
vm.runInContext(section(bridge, '  function resolveFeedbackFromPageDOM(', '  function resolveActiveReelFromPageDOM('), resolver);
assert.equal(resolver.resolveFeedbackFromPageDOM('clicked'), null, 'same author alone is not a post match');
assert.equal(resolver.resolveFeedbackFromPageDOM('removed-target'), null, 'missing marker never picks first post');
marker.__reactProps$test = {feedback:{id:btoa('feedback:'+secondID)}};
assert.equal(resolver.resolveFeedbackFromPageDOM('clicked').postID, secondID, 'local React data wins');
delete marker.__reactProps$test;
marker.__reactProps$test = {attachments:[{media:{feedback:{id:btoa('feedback:'+firstID)}}}]};
assert.equal(resolver.resolveFeedbackFromPageDOM('clicked'), null,
  'generic attachment branches cannot make an embedded original the outer target');
delete marker.__reactProps$test;
marker.__reactProps$test = {
  navigation:{url:'https://www.facebook.com/person/posts/pfbidColdOuter'}
};
assert.match(resolver.resolveFeedbackFromPageDOM('clicked').permalinkHint, /pfbidColdOuter/,
  'cold feed cards preserve an outer permalink before feedback hydration');
delete marker.__reactProps$test;
marker.__reactFiber$test = {
  stateNode:marker,
  return:{stateNode:card, return:{memoizedProps:{feedback:{id:btoa('feedback:'+firstID)}}}},
};
assert.equal(resolver.resolveFeedbackFromPageDOM('clicked'), null, 'does not climb past card into shared Fiber');
delete marker.__reactFiber$test;
const permalink = new Element(); permalink.href = 'https://www.facebook.com/posts/'+secondID;
card.children.push(permalink); permalink.parentElement = card;
records.second.id = btoa('S:_same-author_'+secondID);
assert.equal(resolver.resolveFeedbackFromPageDOM('clicked').postID, secondID, 'exact clicked permalink identifies Relay record');
const savedFeedback = records.second.feedback;
delete records.second.feedback;
assert.equal(resolver.resolveFeedbackFromPageDOM('clicked'), null,
  'opaque Story IDs without a real feedback object are not queried as feedback IDs');
records.second.feedback = savedFeedback;
card.children = [marker, author];
records.second.id = 'second';
assert.equal(resolver.resolveFeedbackFromPageDOM('clicked', '999999999999999'), null,
  'unrelated stored stories cannot establish an exact Reel match');
records.second.video_id = '999999999999999';
assert.equal(resolver.resolveFeedbackFromPageDOM('clicked', '999999999999999').postID, secondID,
  'Reel identity correlated with feedback on the same object');
delete records.second.video_id;
const embeddedLink = new Element(); embeddedLink.href = 'https://www.facebook.com/posts/'+firstID;
records.first.id = btoa('S:_same-author_'+firstID);
const embedded = new Element({'data-ad-rendering-role':'attached_story'}, [embeddedLink]);
card.children.push(embedded); embedded.parentElement = card;
assert.equal(resolver.resolveFeedbackFromPageDOM('clicked'), null, 'embedded original is not the outer reshare');
const htmlContext = vm.createContext({atob,btoa,URL,location:{href:'https://www.facebook.com/groups/test'}});
vm.runInContext(section(content, '  function decodeFeedbackCandidate(', '  async function resolveFeedbackFromPageWorld('), htmlContext);
const target = 'https://www.facebook.com/test/posts/pfbidMissing';
assert.equal(htmlContext.extractExactPostIDFromPermalinkHTML(JSON.stringify({post_id:firstID}), target), null,
  'unrelated fetched HTML is not a match');
assert.equal(htmlContext.extractExactPostIDFromPermalinkHTML(JSON.stringify({url:target, post_id:secondID}), target).postID, secondID);
assert.equal(htmlContext.extractExactPostIDFromPermalinkHTML(JSON.stringify([
  {url:target, post_id:firstID}, {url:target, post_id:secondID}
]), target), null, 'ambiguous structured target is rejected');
const narrowDialog = new Element({role:'dialog'}, Array.from({length:4}, () => new Element({role:'button'})));
narrowDialog.fixed = true;
narrowDialog.querySelector = selector => selector.includes('contenteditable') ? new Element() : null;
assert.equal(context.isDockedMessengerWindow(narrowDialog), false, 'fixed post composer alone is not Messenger');
const dialogContext = vm.createContext({HTMLElement:Element,
  location:{pathname:'/groups/test',href:'https://www.facebook.com/groups/test'},
  findPermalink:() => 'https://www.facebook.com/groups/test/posts/'+secondID,
});
vm.runInContext(section(content, '  function findPermalinkAcrossPostScopes(', '  function exactPostFromPermalink('), dialogContext);
assert.equal(dialogContext.findPermalinkAcrossPostScopes(narrowDialog), 'https://www.facebook.com/groups/test/posts/'+secondID,
  'ordinary dialog resolves local permalink instead of background route');
const mediaContext = vm.createContext({atob,btoa,Element,HTMLElement:Element,HTMLAnchorElement:Element});
vm.runInContext(section(content, '  function decodeFeedbackCandidate(', '  async function resolveFeedbackFromPageWorld('), mediaContext);
assert.equal(mediaContext.mediaTargetFromPermalink(
  'https://www.facebook.com/photo/?fbid=122244073064512345').postID,
  '122244073064512345', 'photo feedback target comes from the exact permalink');
assert.equal(mediaContext.mediaTargetFromPermalink(
  'https://www.facebook.com/photo/?fbid=122244073064512345&set=p.1'), null,
  'profile-photo albums are not post media targets');
assert.equal(mediaContext.localMediaTarget(completeSharedCard, originalMedia.href), null,
  'embedded original media cannot become the outer post target');
const mediaURL = 'https://www.facebook.com/photo/?fbid=122244073064512345';
const correlatedHTML = 'unrelated '.repeat(7000) + '"post_id":"999999999999999"' +
  ' '.repeat(8000) + '"fbid":"122244073064512345","top_level_post_id":"333333333333333"';
assert.deepEqual(
  JSON.parse(JSON.stringify(mediaContext.extractCorrelatedFeedbackTargets(correlatedHTML, mediaURL)))
    .map(item => item.postID),
  ['333333333333333'],
  'only IDs near the exact media identity are fallback targets'
);
const exactPostID = '777777777777777';
const compositeFeedback = btoa(`feedback:12345678_${exactPostID}`);
assert.deepEqual(
  JSON.parse(JSON.stringify(mediaContext.extractFeedbackTargetsForPost(
    `{"post_id":"${exactPostID}","feedback_id":"${compositeFeedback}"}`,
    exactPostID
  ))).map(item => item.feedbackID),
  [compositeFeedback],
  'numeric posts retain their exact composite feedback identity as an empty-result fallback'
);
console.log('PASS: docked chats, card boundaries, same-author records, missing targets, local React data and Fiber boundaries:', directory);
