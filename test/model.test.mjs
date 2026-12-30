import test from 'node:test'; import assert from 'node:assert/strict';
import {advance,timeTo,judge,countered,move,WALK,STOP,DEADZONE} from '../app/model.js';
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

const at=()=>({x:0,z:0,vx:0,vz:0}),sp=s=>Math.hypot(s.vx,s.vz);
test('floor plan: a straight strafe is identical to the exact model, in any direction',()=>{for(const a of [0,.4,2.2]){const u={x:Math.cos(a),z:-Math.sin(a)},o={x:-u.x,z:-u.z},s=at(),q={x:0,v:0};move(s,u,400,5.4);advance(q,1,400,5.4);move(s,o,104,5.4);advance(q,-1,104,5.4);near(sp(s),Math.abs(q.v),1e-6);near(Math.hypot(s.x,s.z),q.x,1e-6);near(sp(s),.25*5.4,1e-6)}});
test('floor plan: diagonals are not faster, and swapping one key keeps the other direction going',()=>{const r=Math.SQRT1_2,s=at();move(s,{x:r,z:-r},500,5.4);near(sp(s),5.4,1e-6);move(s,{x:0,z:-1},300,5.4);near(s.vx,0,1e-6);near(s.vz,-5.4,1e-6)});
test('floor plan: turning costs little speed and never adds any',()=>{const s=at();move(s,{x:1,z:0},400,5.4);for(let i=1;i<=40;i++){move(s,{x:Math.cos(i*.01),z:Math.sin(i*.01)},5,5.4);assert.ok(sp(s)<=5.4+1e-9&&sp(s)>4.6,`${sp(s)}`)}});
test('floor plan: frame rate does not change a turn by a noticeable amount',()=>{const run=h=>{const s=at();for(const[u,T]of[[{x:1,z:0},400],[{x:.6,z:-.8},120],[{x:-1,z:0},90],[null,300]]){let l=T;while(l>1e-9){const d=Math.min(h,l);move(s,u,d,5.4);l-=d}}return s},a=run(1000/60),b=run(1000/240);near(a.x,b.x,.004);near(a.z,b.z,.004)});
test('walking slows you to 61%, and is still too fast to shoot',()=>{const s=at();move(s,{x:1,z:0},400,5.4);move(s,{x:1,z:0},200,5.4*WALK);near(sp(s),5.4*WALK,1e-6);assert.ok(WALK>DEADZONE)});
