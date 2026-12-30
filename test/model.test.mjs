import test from 'node:test'; import assert from 'node:assert/strict';
import {advance,timeTo,judge,countered,STOP,DEADZONE} from '../app/model.js';
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<=e,`${a} vs ${b}`);
for(const [n,d] of [['counter',-1],['release',0]]) test(`${n}: matches all three published times`,()=>{
  STOP[n].forEach((t,i)=>{const s=advance({x:0,v:5.4},d,t,5.4);near(s.v,[.61,.25,0][i]*5.4,1e-9);near(timeTo(5.4,[.61,.25,0][i]*5.4,d),t)})});
test('mirror: left and right identical',()=>{const a=advance({x:0,v:5.4},-1,300,5.4),b=advance({x:0,v:-5.4},1,300,5.4);near(a.v,-b.v);near(a.x,-b.x)});
test('frame rate does not change the result',()=>{const run=st=>{const s={x:0,v:0};for(const[d,T]of[[1,400],[-1,75],[0,200],[-1,330]]){let l=T;while(l>1e-9){const h=Math.min(st,l);advance(s,d,h,5.4);l-=h}}return s};
  const a=run(1000/60),b=run(1000/360),c=run(1e4);near(a.x,c.x,1e-7);near(b.x,c.x,1e-7);near(a.v,c.v,1e-7)});
test('build-up reaches run speed and holds',()=>{const s=advance({x:0,v:0},1,263,5.4);assert.ok(s.v<5.4);advance(s,1,2,5.4);near(s.v,5.4)});
test('holding the opposite key runs you the other way',()=>{const s=advance({x:0,v:5.4},-1,160+264,5.4);near(s.v,-5.4,.01)});
test('faster gun takes longer to stop',()=>assert.ok(timeTo(5.73,0,-1)>160));
test('judge',()=>{const b={max:5.4,strafe:1,relAt:0,oppAt:5,at:120,accurateAt:100,held:0};
  assert.equal(judge({...b,v:1.4}).kind,'clean');assert.equal(judge({...b,v:1.6}).kind,'early');assert.equal(judge({...b,v:-2}).kind,'overheld');
  assert.equal(judge({...b,v:5.4,held:1,relAt:null}).kind,'running');assert.equal(judge({...b,v:0,at:400}).kind,'slow');
  console.log('accurate after counter',timeTo(5.4,DEADZONE*5.4,-1),'release',timeTo(5.4,DEADZONE*5.4,0))});
test('stopping without a counter strafe fails only when it is required',()=>{const b={v:0,max:5.4,strafe:1,relAt:0,oppAt:null,at:200,accurateAt:107,held:0};
  assert.equal(judge(b).kind,'clean');const r=judge({...b,must:true});assert.equal(r.kind,'nocounter');assert.equal(r.ok,false);
  assert.equal(judge({...b,must:true,oppAt:5}).ok,true);assert.equal(judge({...b,must:true,oppAt:-20}).ok,true);assert.equal(judge({...b,must:true,oppAt:150}).kind,'nocounter');
  assert.equal(judge({...b,must:true,v:4}).kind,'early');assert.equal(countered({oppAt:3,relAt:null}),true)});
