// Demo mode: the whole game in this browser, no server. Used when config.js has no Supabase keys.
// The answers are in this file, so it's for trying the game out, never for the real launch.
const POOL=[
{q:"What's the average distance from Earth to the Moon?",u:"km",a:384400,src:"NASA Moon fact sheet"},
{q:"What's the land area of Australia?",u:"km²",a:7688287,src:"Geoscience Australia, area of Australia"},
{q:"How high does Uluru rise above the surrounding plain?",u:"metres",a:348,src:"Parks Australia, Uluru-Kata Tjuta National Park"},
{q:"How long is the arch span of the Sydney Harbour Bridge?",u:"metres",a:503,src:"Transport for NSW, Sydney Harbour Bridge facts"},
{q:"How tall is the Burj Khalifa?",u:"metres",a:828,src:"Council on Tall Buildings and Urban Habitat"},
{q:"How tall is the Statue of Liberty, from the ground to the torch?",u:"metres",a:93,src:"US National Park Service (305 ft 1 in)"},
{q:"How far is Earth from the Sun, on average?",u:"km",a:149597871,src:"IAU 2012 definition of the astronomical unit"},
{q:"What's the diameter of the Sun?",u:"km",a:1391400,src:"NASA Sun fact sheet (mean radius 695,700 km)"},
{q:"How many Earth days does Mars take to orbit the Sun?",u:"days",a:687,src:"NASA Mars fact sheet (686.98 days)"},
{q:"How tall is the Eiffel Tower, antennas included?",u:"metres",a:330,src:"Société d'Exploitation de la Tour Eiffel (since 2022)"},
{q:"How much does the Eiffel Tower weigh?",u:"tonnes",a:10100,src:"Société d'Exploitation de la Tour Eiffel"},
{q:"How long is the Great Wall of China, counting every section?",u:"km",a:21196,src:"China State Administration of Cultural Heritage survey, 2012"},
{q:"How tall is Angel Falls in Venezuela, the world's highest waterfall?",u:"metres",a:979,src:"Encyclopaedia Britannica"},
{q:"What's the diameter of the Moon?",u:"km",a:3474,src:"NASA Moon fact sheet"},
{q:"How high do the Golden Gate Bridge's towers rise above the water?",u:"metres",a:227,src:"Golden Gate Bridge Highway and Transportation District (746 ft)"},
{q:"How long is the main span of the Golden Gate Bridge?",u:"metres",a:1280,src:"Golden Gate Bridge Highway and Transportation District (4,200 ft)"},
{q:"How many lakes does Finland have (counting those over 5 ares)?",u:"lakes",a:187888,src:"Finnish Environment Institute"},
{q:"How many rooms are in Buckingham Palace?",u:"rooms",a:775,src:"The Royal Household, royal.uk"},
{q:"How many windows does the Empire State Building have?",u:"windows",a:6514,src:"Empire State Building official facts"},
{q:"How deep is Lake Baikal at its deepest point?",u:"metres",a:1642,src:"Encyclopaedia Britannica"},
{q:"How tall was the Great Pyramid of Giza when it was built?",u:"metres",a:146.6,src:"Encyclopaedia Britannica"},
{q:"How long is the Trans-Siberian Railway, Moscow to Vladivostok?",u:"km",a:9289,src:"Russian Railways"},
{q:"How tall is Mount Kosciuszko, Australia's highest peak?",u:"metres",a:2228,src:"Geoscience Australia"},
{q:"How long is the Murray River?",u:"km",a:2508,src:"Murray–Darling Basin Authority"},
{q:"How fast does Earth travel around the Sun?",u:"km/h",a:107208,src:"NASA Earth fact sheet (29.78 km/s)"}
];
const N=POOL.length;
const rng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const perm=k=>{const r=rng(9973+k*7919),ix=[...Array(N).keys()];for(let i=N-1;i>0;i--){const j=Math.floor(r()*(i+1));[ix[i],ix[j]]=[ix[j],ix[i]]}return ix};
const question=(d,k)=>{const i=5*d+k;return POOL[perm(Math.floor(i/N))[i%N]]};
const zone=(g,a)=>{if(g==null||!(g>0))return 3;const e=Math.abs(Math.log10(g/a));return e<=Math.log10(1.05)?0:e<=Math.log10(1.2)?1:e<=Math.log10(5)?2:3};
const KEY='ne-demo:darts',LIMIT=25000;
const load=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return{}}};
const keep=v=>{try{localStorage.setItem(KEY,JSON.stringify(v))}catch(e){}};
const left=r=>Math.max(0,LIMIT-(Date.now()-r.served));

export function demoApi(){
  return {
    mode:'demo',
    async me(){return {id:'demo',anon:true,demo:true,name:'',code:null}},
    async today(d){
      const all=load(),day=all[d]||{};
      return Object.keys(day).map(Number).sort((a,b)=>a-b).map(k=>{const r=day[k],q=question(d,k),t=r.thrown!=null;
        return {k,q:q.q,u:q.u,thrown:t,guess:t?r.guess:null,a:t?q.a:null,src:t?q.src:null,left_ms:left(r)}});
    },
    async draw(d,k){
      const all=load(),day=all[d]=all[d]||{};
      const done=Object.values(day).filter(r=>r.thrown!=null).length;
      if(k!==done)throw new Error('Throw the darts in order');
      day[k]=day[k]||{served:Date.now(),thrown:null,guess:null};keep(all);
      const q=question(d,k);return {q:q.q,u:q.u,left_ms:left(day[k])};
    },
    async throw(d,k,g){
      const all=load(),r=all[d]?.[k];if(!r)throw new Error('Start that dart first');
      if(r.thrown==null){if(Date.now()-r.served>LIMIT+4000||!(g>0&&g<1e18))g=null;r.thrown=Date.now();r.guess=g;keep(all)}
      const q=question(d,k);return {guess:r.guess,a:q.a,src:q.src};
    },
    async rounds(){
      const all=load(),out={};
      for(const d in all){const ks=Object.keys(all[d]);if(ks.length<5||ks.some(k=>all[d][k].thrown==null))continue;
        const z=[0,1,2,3,4].map(k=>zone(all[d][k].guess,question(+d,k).a));
        const rh=[0,1,2,3,4].filter(k=>{const g=all[d][k].guess;return g!=null&&Math.abs(Math.log10(g/question(+d,k).a))<=Math.log10(1.01)}).length;
        out[d]={s:z.reduce((s,v)=>s+[20,12,5,0][v],0),z,rh}}
      return out;
    },
    async dist(){return {n:0,scores:{}}},
    async board(){return []},
    async setName(){throw new Error('Demo mode has no accounts.')},
    async addFriend(){return {error:'Demo mode has no accounts.'}},
    async removeFriend(){},
    async signIn(){throw new Error('This copy is in demo mode: add your Supabase keys to config.js to turn on Google sign-in.')},
    async signOut(){},
    async deleteMe(){localStorage.removeItem(KEY)},
    // Testing only (the RESET button shows in demo mode).
    resetDay(d){const all=load();delete all[d];keep(all)},
    wipe(){localStorage.removeItem(KEY)}
  };
}