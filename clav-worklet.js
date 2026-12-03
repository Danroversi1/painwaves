// Painwaves clavichord (Creative board 6). A struck-string model, not a recording:
// each note is a pair of strings (delay lines a few cents apart) set ringing by a short burst, losing a little brightness on every pass.
// While a key is held the string rings; on release the cloth damps it within a tenth of a second.
// "Bebung", the clavichord's own vibrato, is done as on the instrument: extra key pressure pulls the pitch slightly sharp, several times a second.
class Clav extends AudioWorkletProcessor{
  constructor(){super();this.V=[];this.Q=[];this.sd=1234567;this.port.onmessage=e=>{const d=e.data;if(d.on)this.Q.push(d.on);if(d.allOff){this.Q=[];for(const v of this.V)v.off=0}}}
  rnd(){let s=this.sd;s^=s<<13;s^=s>>>17;s^=s<<5;this.sd=s;return(s>>>0)/2147483648-1}
  start(n){const sr=sampleRate,v={f:n.f,vel:n.vel,off:n.at+n.dur,beb:n.beb||0,bph:0,t0:n.at,g:Math.pow(10,-3/(n.f*Math.max(.9,Math.min(4.2,3.6*Math.pow(110/n.f,.45))))),s:[],dead:false,e:1};
    for(const det of[-1.6,1.7]){const f=n.f*Math.pow(2,det/1200),N=Math.ceil(sr/f)+4,b=new Float32Array(N);let lp=0;const c=.25+.7*n.vel,L=sr/f,pk=Math.max(2,Math.round(L*.13));
      for(let i=0;i<N;i++){lp+=(this.rnd()-lp)*c;b[i]=lp}for(let i=N-1;i>=pk;i--)b[i]-=.6*b[i-pk];let m=0;for(let i=0;i<N;i++)m=Math.max(m,Math.abs(b[i]));for(let i=0;i<N;i++)b[i]*=(.35+.65*n.vel)/m;
      v.s.push({b,N,w:0,L,p:0,det})}
    if(this.V.length>=14)this.V.shift();this.V.push(v)}
  process(_,out){const O=out[0],L=O[0],R=O[1]||L,B=L.length,t=currentTime,sr=sampleRate;L.fill(0);if(R!==L)R.fill(0);
    for(let i=this.Q.length-1;i>=0;i--)if(this.Q[i].at<=t+B/sr){this.start(this.Q[i]);this.Q.splice(i,1)}
    for(const v of this.V){const held=t<v.off,g=held?v.g:.90+.05*Math.min(1,110/v.f),age=t-v.t0;v.bph+=6.283*5.6*B/sr;const bend=v.beb&&held&&age>.25?Math.pow(2,v.beb*(.5-.5*Math.cos(v.bph))*Math.min(1,(age-.25)/.4)/1200):1;let en=0;
      for(const s of v.s){const d=s.L/bend-.38,b=s.b,N=s.N;let w=s.w,p=s.p;const pan=s.det<0?.42:.58;
        for(let i=0;i<B;i++){let r=w-d;while(r<0)r+=N;const i0=Math.floor(r),fr=r-i0,y=b[i0%N]*(1-fr)+b[(i0+1)%N]*fr,o=g*(.62*y+.38*p);p=y;b[w]=o;w++;if(w>=N)w=0;L[i]+=y*(1-pan);if(R!==L)R[i]+=y*pan;en+=y*y}
        s.w=w;s.p=p}
      if(en/B<1e-9&&age>.05)v.dead=true}
    this.V=this.V.filter(v=>!v.dead);
    for(let i=0;i<B;i++){L[i]=Math.tanh(L[i]*.9);if(R!==L)R[i]=Math.tanh(R[i]*.9)}
    return true}}
registerProcessor('pain-clav',Clav);
