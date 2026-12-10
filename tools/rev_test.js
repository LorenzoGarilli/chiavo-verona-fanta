const fs=require('fs');const js=fs.readFileSync('rev.js','utf8');
function run(label,{now,mem={}}){const RealNow=Date.now;if(now)Date.now=()=>now;
 const store={};const el=k=>store[k]||(store[k]={_h:'',set innerHTML(v){this._h=v},get innerHTML(){return this._h},set textContent(v){this._t=v},classList:{add(){},remove(){}},querySelector:()=>({focus(){}}),setAttribute(){},appendChild(){},remove(){}});
 global.localStorage={getItem:k=>mem[k]??null,setItem:(k,v)=>mem[k]=v};global.document={querySelector:el,querySelectorAll:()=>[],getElementById:el,addEventListener(){},body:{appendChild(){}},createElement:()=>el(Math.random()),head:{appendChild(){}}};global.window={addEventListener(){}};global.scrollTo=()=>0;global.navigator={clipboard:{writeText:()=>Promise.resolve()}};
 const errs=[];const chk=(n,s)=>{if(typeof s!='string'){errs.push(n+': not string');return}const m=s.match(/.{40}(undefined|NaN|\[object Object\]|null<).{20}/);if(m)errs.push(n+': '+m[0])};
 try{eval(js+`;recalc();
 chk('oggi',vOggi());chk('merc',vMerc());chk('class',vClass());for(const d of ['p','r','t','l']){det=d;chk('det-'+d,vDet())}
 P.forEach(p=>{openP(p.i);chk('openP '+p.n,store['#sh']._h)});openUpd();chk('upd',store['#sh']._h);editLU('op');chk('editLU',store['#sh']._h);editLU('me');chk('editLUme',store['#sh']._h);
 if(typeof exp=='function')chk('exp',exp());
 globalThis.__r={me:partial(ME.xi,ME.bench),op:partial(OP.xi,OP.bench),sim:sim&&[sim.w,sim.d,sim.l].map(x=>+x.toFixed(3)),opxi:OP.xi.map(p=>p.n),exp:typeof exp=='function'?exp().slice(0,200):''}`)}catch(e){errs.push('THROW '+e.stack.split('\n').slice(0,2).join(' | '))}
 Date.now=RealNow;console.log('==',label,errs.length?errs.slice(0,8):'OK',JSON.stringify(globalThis.__r||{}).slice(0,400))}
const D=s=>new Date(s).getTime();
run('pre-deadline',{now:D('2026-12-04T12:00:00+01:00')});
run('live now',{now:D('2026-12-07T13:00:00+01:00')});
run('after end',{now:D('2026-12-08T10:00:00+01:00')});
run('live + LUX op',{now:D('2026-12-07T13:00:00+01:00'),mem:{lux_g11:JSON.stringify({op:{xi:["Svilar","Wesley","Lucumì","Comuzzo","Kamara H.","Moreira","Pulisic","Jashari","Perrone","Pellegrino M.","Tourè E."],bench:["Bijlow","Bellanova","Spence","Boga"]}})}});
run('pre + custom XI',{now:D('2026-12-04T12:00:00+01:00'),mem:{xi_g11:JSON.stringify(["Falcone","Cambiaso","Gallo","Hermoso","Paz N.","Calò","Koopmeiners","Baldanzi","Varela G.","Adams C.","Malen"])}});
