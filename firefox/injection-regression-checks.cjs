const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const path = require('node:path');
const directory = process.argv[2] || __dirname;
const source = fs.readFileSync(path.join(directory, 'content.js'), 'utf8');
function section(start,end) { const a=source.indexOf(start), b=source.indexOf(end,a); assert.ok(a>=0 && b>a); return source.slice(a,b); }
class Element {
  constructor(parent=null) { this.parentElement=parent; this.children=[]; parent?.children.push(this); this.dataset={}; this.style={}; this.classes=[]; this.classList={add:name=>this.classes.push(name)}; }
  get isConnected() { return !!(this.parentElement?.isConnected || this.root); }
  contains(node) { return node===this || this.children.some(child=>child.contains(node)); }
  all() { return this.children.flatMap(child=>[child,...child.all()]); }
  querySelectorAll(selector) { return this.all().filter(node=>selector.includes('share_button') ? node.marker : node.classes.some(name=>selector.includes('.'+name))); }
  querySelector(selector) { const nodes=selector.startsWith(':scope >')?this.children:this.all(); return nodes.find(node=>node.classes.some(name=>selector.includes('.'+name))) || null; }
  closest() { return null; }
  insertAdjacentElement(position,node) { const siblings=this.parentElement.children; node.parentElement=this.parentElement; siblings.splice(siblings.indexOf(this)+1,0,node); }
  remove() { if(this.parentElement) this.parentElement.children=this.parentElement.children.filter(node=>node!==this); this.parentElement=null; }
  getBoundingClientRect() { return {width:24,height:24}; }
}
const documentRoot=new Element(); documentRoot.root=true;
const cards=[], markers=[];
for(let i=0;i<2;i++) {
  const card=new Element(documentRoot); card.card=true; cards.push(card);
  const row=new Element(card), outer=new Element(row), inner=new Element(outer), marker=new Element(inner);
  marker.marker=true; markers.push(marker);
}
function cardFor(node) { for(let n=node.parentElement;n;n=n.parentElement) if(n.card)return n; return null; }
const context=vm.createContext({HTMLElement:Element,
  getComputedStyle:node=>({display:node.display || 'flex',flexDirection:node.direction || 'row'}),
  isReelRoute:()=>false,isMessengerSurface:()=>false,findPostRoot:cardFor,
  isExcludedSurface:()=>false,
  makeInlineButton:()=>{const button=new Element();button.classes=['fbvr-inline-button'];return button;},
  getClickableCandidates:()=>markers,explicitShareControl:()=>true,
});
vm.runInContext(section('  const injectedShareActions =','  function isFacebookVideoPostSurface(')+
  section('  function injectExactFacebookShareButtons(', '  function clearInjectionStateForSpaNavigation('),context);
for(let i=0;i<100;i++) context.injectExactFacebookShareButtons(documentRoot);
for(const card of cards) assert.equal(card.querySelectorAll('.fbvr-inline-button').length,1,'100 scans leave one button');
const first=cards[0].querySelector('.fbvr-inline-button'); first.remove();
context.injectExactFacebookShareButtons(documentRoot);
assert.equal(cards[0].querySelectorAll('.fbvr-inline-button').length,1,'removed button is restored');
cards[1].querySelector('.fbvr-inline-button').remove();
context.injectForPost(documentRoot);
assert.equal(cards[1].querySelectorAll('.fbvr-inline-button').length,1,'first post button does not suppress second post');
const duplicate=new Element(cards[0]); duplicate.classes=['fbvr-inline-button'];
context.existingPostAction(cards[0]);
assert.equal(cards[0].querySelectorAll('.fbvr-inline-button').length,1,'existing duplicates are repaired');
console.log('PASS: repeated insertion, replacement, independent posts and duplicate repair:',directory);
cards[1].querySelector('.fbvr-inline-button').remove();
const documentScope = {querySelectorAll: selector => documentRoot.querySelectorAll(selector)};
context.injectForPost(documentScope);
assert.equal(cards[1].querySelectorAll('.fbvr-inline-button').length,1,
  'document fallback reaches cards without semantic post containers');
const unknownCard = new Element(documentRoot);
const unknownRow = new Element(unknownCard), unknownOuter = new Element(unknownRow);
const unknownInner = new Element(unknownOuter), unknownMarker = new Element(unknownInner);
unknownMarker.marker = true;
for (let i=0;i<100;i++) context.injectExactFacebookShareButtons(documentRoot);
assert.equal(unknownRow.querySelectorAll('.fbvr-inline-button').length,1,
  'countless native marker gets one button even when card resolution returns null');
assert.equal(unknownRow.children[1].classes.includes('fbvr-inline-button'),true,
  'fallback is beside the full native share wrapper');
unknownRow.children[1].remove();
context.injectExactFacebookShareButtons(documentRoot);
assert.equal(unknownRow.querySelectorAll('.fbvr-inline-button').length,1,
  'unresolved-card button is repaired after removal');
const countWrapper = new Element(unknownOuter);
const countLabel = new Element(countWrapper); countLabel.textContent = '1';
unknownRow.children[1].remove();
for (let i=0;i<100;i++) context.injectExactFacebookShareButtons(documentRoot);
assert.equal(unknownRow.querySelectorAll('.fbvr-inline-button').length,1,
  'native share with count 1 gets one button without card metadata');
assert.equal(unknownOuter.children[1], countWrapper,
  'share count stays inside the native control');
assert.equal(unknownRow.children[1].classes.includes('fbvr-inline-button'),true,
  'button stays after the complete icon-and-count control');
unknownCard.card = true;
markers.push(unknownMarker);
context.injectExactFacebookShareButtons(documentRoot);
context.injectForPost(documentRoot);
assert.equal(unknownCard.querySelectorAll('.fbvr-inline-button').length,1,
  'later card hydration does not duplicate the fallback');
console.log('PASS: missing card metadata, countless share controls, repair and later hydration');
const previousButton = unknownRow.querySelector('.fbvr-inline-button');
const replacementRow = new Element(unknownCard);
unknownRow.children = unknownRow.children.filter(child => child !== unknownOuter);
replacementRow.children.push(unknownOuter); unknownOuter.parentElement = replacementRow;
countLabel.textContent = '37';
context.injectExactFacebookShareButtons(documentRoot);
assert.equal(previousButton.isConnected, false,
  'connected button left in a recycled row is discarded');
assert.equal(replacementRow.querySelectorAll('.fbvr-inline-button').length,1,
  'moved share marker gets a button in the current feed row without opening the post');
const hiddenButton = replacementRow.querySelector('.fbvr-inline-button');
hiddenButton.getBoundingClientRect = () => ({width:0,height:0});
context.injectExactFacebookShareButtons(documentRoot);
assert.equal(hiddenButton.isConnected, false,
  'zero-sized tracked button is repaired while the native control is visible');
assert.equal(replacementRow.querySelectorAll('.fbvr-inline-button').length,1);
console.log('PASS: recycled feed rows and invisible tracked buttons');
const horizontal = new Element();
const vertical = new Element(horizontal); vertical.direction = 'column';
const nativeShare = new Element(vertical);
const slot = context.inlineShareSlot(nativeShare);
assert.equal(slot.row, horizontal, 'placement escapes the vertical Share wrapper');
assert.equal(slot.actionItem, vertical, 'insert after the whole Share column');
console.log('PASS: horizontal placement around vertical Share wrappers');
