import bot from "../src/bot.js"; import assert from "node:assert";
const kp=await crypto.subtle.generateKey({name:"Ed25519"},true,["sign","verify"]);
const pub=Buffer.from(await crypto.subtle.exportKey("raw",kp.publicKey)).toString("hex");
let id=100, ch=[{id:"1",name:"reglas",type:0},{id:"2",name:"Mafia",type:4},{id:"3",name:"general",type:0,parent_id:"2"}], rs=[{id:"G",name:"@everyone"}], msgs={}, dado=[], guild={}, orig, n=0,maxn=0;
globalThis.fetch=async(u,o)=>{n++;maxn=Math.max(n,maxn);const p=u.replace("https://discord.com/api/v10",""),b=o.body&&JSON.parse(o.body),k=o.method+" "+p;let r=null;
 if(k=="GET /applications/@me")r={id:"APP",verify_key:pub};else if(k=="GET /users/@me")r={id:"APP"};
 else if(k=="PATCH /applications/@me")r={};else if(/commands$/.test(p))r=[];
 else if(k=="GET /guilds/G/channels")r=ch;else if(k=="GET /guilds/G/roles")r=rs;
 else if(k=="POST /guilds/G/roles"){r={id:""+id++,...b};rs.push(r)}
 else if(k=="POST /guilds/G/channels"){r={id:""+id++,...b};ch.push(r)}
 else if(k=="PATCH /guilds/G"){guild=b;r={}}
 else if(/DELETE \/channels/.test(k)){ch=ch.filter(c=>c.id!=p.split("/")[2])}
 else if(/messages\?/.test(p))r=msgs[p.split("/")[2]]||[];
 else if(/^POST \/channels/.test(k)){val(b);(msgs[p.split("/")[2]]??=[]).push({author:{id:"APP"},...b});r={}}
 else if(/roles\/\d+$/.test(p))dado.push(p.split("/").pop());
 else if(/webhooks/.test(p)){val(b);orig=b;r={}}else throw Error("ruta "+k);
 return new Response(r==null?null:JSON.stringify(r),{status:r==null?204:200})};
function val(m){for(const e of m.embeds||[])assert((e.title||"").length<=256&&(e.description||"").length<=4096);assert((m.components||[]).length<=5);const ids=[];for(const f of m.components||[]){assert(f.components.length<=5);for(const c of f.components){assert(c.label.length<=80&&c.custom_id.length<=100);ids.push(c.custom_id)}}assert(new Set(ids).size==ids.length)}
const env={DISCORD_TOKEN:"x"};
async function env1(i,mal){n=0;const c=JSON.stringify({application_id:"APP",token:"t",guild_id:"G",...i}),t="1";let s=Buffer.from(await crypto.subtle.sign("Ed25519",kp.privateKey,Buffer.from(t+c))).toString("hex");if(mal)s="00"+s.slice(2);
 const w=[];const r=await bot.fetch(new Request("https://b.dev/",{method:"POST",body:c,headers:{"x-signature-ed25519":s,"x-signature-timestamp":t}}),env,{waitUntil:p=>w.push(p)});if(r.status!=200)return r.status;const j=await r.json();await Promise.all(w);if(j.data?.components)val(j.data);return w.length?orig:j}
const adm={permissions:"32",roles:[],user:{id:"U"}},usr={permissions:"0",roles:[],user:{id:"U2"}};
const pulsa=(m,x)=>env1({type:3,member:m,data:{custom_id:x}}),cmd=(m,x)=>env1({type:2,member:m,data:{name:x}});
const ins=await bot.fetch(new Request("https://b.dev/instalar"),env,{});assert.equal(ins.status,200);
assert.equal(await env1({type:1},true),401);assert.equal((await env1({type:1})).type,1);
assert.match((await cmd(usr,"montar")).data.content,/Solo/);assert.match((await pulsa(usr,"borrar:3")).data.content,/Solo/);
for(let v=0;v<2;v++){for(let p=0;p<4;p++){const r=await pulsa(adm,"montar:"+p);assert(!/fallado/.test(r.content),r.content);console.log("paso",p+1,"llamadas",n)}console.log("canales",ch.length,"roles",rs.length)}
assert.equal(ch.length,3+2+42);assert.equal(guild.name,"Seventh Gate");
for(const c of ch.filter(c=>c.parent_id>99)){const o=c.permission_overwrites.find(x=>x.id=="G");assert(BigInt(o.deny)&1024n)}
const r=await pulsa(usr,"empezar");assert(r.embeds[0].title);
const gana={};for(let k=0;k<4*6**5;k++){let a=""+k%4,x=k/4|0;for(let j=0;j<5;j++){a+=x%6;x=x/6|0}if(k%7==0){const z=await pulsa(usr,"q:"+a);const e=z.data.components[0].components[0].custom_id;gana[e]=(gana[e]||0)+1}else if(k<50)for(let l=1;l<6;l++)await pulsa(usr,"q:"+a.slice(0,l))}
console.log(gana);
for(const e of["hielo","viento","rayo","tierra","fuego","agua"])await pulsa(usr,`ver:agua:${e}`);
const un=await pulsa(usr,"unir:fuego");assert.match(un.embeds[0].title,/Brasvar/);assert.equal(rs.find(x=>x.id==dado[0]).name,"Brasvar");
assert.match((await pulsa({...usr,roles:[dado[0]]},"unir:agua")).content,/Ya perteneces/);
const l=await cmd(adm,"borrar-antiguo");console.log(l.content);assert.match(l.content,/3 canales/);
assert.match((await pulsa(adm,"borrar:9")).content,/3 canales/);assert.equal(ch.length,47);
await pulsa(adm,"borrar:3");assert.equal(ch.length,44);console.log("TODO BIEN, max llamadas",maxn);
