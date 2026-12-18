import fs from 'node:fs';
import assert from 'node:assert/strict';

// The inherited test snapshots scroll directly after HTMLElement.focus().
// Firefox may still be settling that initial scroll. Stabilize before the
// first keystroke; all original focus, DOM identity, exact scroll, quantity,
// save, keyboard navigation and reload assertions still run unchanged.
const file='.integrated/prep/tests/browser.spec.mjs';
const src=fs.readFileSync(file,'utf8');
const title="test('Rapid typing saves without replacing focused input or changing selection target'";
const start=src.indexOf(title);
const end=src.indexOf('\n',start);
assert.ok(start>=0&&end>start);
const line=src.slice(start,end);
const baseline='await loc.focus();await loc.evaluate(el=>{window.originalCarry=el;window.originalScroll=scrollY});';
assert.equal(line.split(baseline).length,2);
assert.ok(line.includes('scrollY===window.originalScroll'));
const stable=`await loc.focus();await loc.evaluate(async el=>{
 const began=performance.now();let stableSince=began,lastY=scrollY;
 while(true){
  await new Promise(resolve=>requestAnimationFrame(resolve));
  const now=performance.now(),next=scrollY;
  if(next!==lastY){stableSince=now;lastY=next;}
  if(now-stableSince>=200)break;
  if(now-began>3000)throw Error('Initial focus scrolling did not settle before typing');
 }
 if(document.activeElement!==el)throw Error('Initial focus was lost before typing');
 window.originalCarry=el;window.originalScroll=scrollY;
});`;
fs.writeFileSync(file,src.slice(0,start)+line.replace(baseline,stable)+src.slice(end));
