// Painwaves choir engine (Creative board 10; as board 3, with the voice size following the note sung).
// One sung voice per slot. Each voice is a band-limited sawtooth (the vocal folds) with vibrato and drift,
// shaped by vowel resonances plus a "singer's formant" near 2.9 kHz. The vowel slides from a closed hum (0)
// through "uh" (1) and "oh" (2) to "ah" (3); "ringing" voices (type 1) use a brighter i/e set instead;
// treble, unchanged voices (type 2) have almost no singer's formant and a little more breath.
// Voices are computed at half the output rate (sung sound has little above 8 kHz) and interpolated, which halves the work.
class Choir extends AudioWorkletProcessor{
  constructor(){super();this.N=0;this.S=null;this.t=0;this.blk=0;this.sd=246813579;this.pp=[0,0];this.pl=[0,0];this.ped=0;this.pv=[0,0];
    this.port.onmessage=e=>{const d=e.data;
      if(d.cast){const n=d.cast.sc.length;this.N=n;this.sc=d.cast.sc;this.pan=d.cast.pan;this.vt=d.cast.vt||new Array(n).fill(0);this.nf=d.cast.nf||new Array(n).fill(4);
        this.ph=new Float32Array(n);this.f=new Float32Array(n);this.a=new Float32Array(n);this.v=new Float32Array(n);this.br=new Float32Array(n);
        this.vp=new Float32Array(n);this.dr=new Float32Array(n);this.lp=new Float32Array(n);this.z=new Float32Array(n*16);this.co=new Float32Array(n*12);this.g=new Float32Array(n*4);
        for(let i=0;i<n;i++){this.ph[i]=this.rnd();this.vp[i]=this.rnd()*6.283}}
      if(d.st)this.S=d.st}}
  rnd(){let s=this.sd;s^=s<<13;s^=s>>>17;s^=s<<5;this.sd=s;return(s>>>0)/4294967296}
  process(_,out){const L=out[0][0],R=out[0][1]||L,B=L.length,S=this.S,n=this.N;if(!S||!n)return true;
    const dtb=B/sampleRate,sr=sampleRate/2,H=B>>1;this.t+=dtb;this.blk++;
    if(!this.hl||this.hl.length!==H){this.hl=new Float32Array(H);this.hr=new Float32Array(H)}const HL=this.hl,HR=this.hr;HL.fill(0);HR.fill(0);
    // vowel tables: F1 F2 F3 (Hz, adult male) and gains. Row 0 is the hum.
    const VA=[[250,1100,2300,1,.05,.02],[600,1150,2400,1,.4,.12],[470,850,2550,1,.45,.1],[760,1180,2700,1,.65,.25]],
          VB=[[250,1100,2300,1,.05,.02],[400,1700,2500,1,.4,.15],[330,2050,2800,1,.5,.25],[300,2250,2950,1,.6,.35]],QF=[6,10,13,9];
    const kA=Math.min(1,dtb/.045),kF=Math.min(1,dtb/.07),kV=Math.min(1,dtb/.12),norm=(S.master==null?1:S.master)*1.9;
    for(let i=0;i<n;i++){const ta=S.a[i]||0;this.a[i]+=(ta-this.a[i])*(ta>this.a[i]?Math.min(1,dtb/.03):kA);const a=this.a[i];
      const tf=S.f[i]||110;if(!this.f[i])this.f[i]=tf;this.f[i]+=(tf-this.f[i])*kF;this.v[i]+=((S.v[i]||0)-this.v[i])*kV;this.br[i]+=((S.br[i]||0)-this.br[i])*kV;
      if(a<2e-4&&ta<2e-4)continue;
      const VT=this.vt[i]===1?VB:VA,v=Math.max(0,Math.min(2.999,this.v[i])),vi=Math.floor(v),vf=v-vi,A=VT[vi],Bv=VT[vi+1],sc=S.sc?S.sc[i]:this.sc[i],br=this.br[i],o=i*12,zo=i*16,go=i*4,nf=v<.25?2:this.nf[i];
      this.vp[i]+=6.283*(S.vr[i]||5.5)*dtb;if(this.vp[i]>6.283)this.vp[i]-=6.283;this.dr[i]+=((this.rnd()-.5)-this.dr[i])*Math.min(1,dtb/.6);
      const cents=(S.vd[i]||0)*Math.sin(this.vp[i])+14*this.dr[i],f=this.f[i]*Math.pow(2,cents/1200),dt=f/sr;
      if((i+this.blk)%4===0||!this.g[go]){ // refresh the resonances every fourth block, staggered
        for(let k=0;k<4;k++){let fc=k<3?(A[k]+(Bv[k]-A[k])*vf)*sc:2900*(.92+.08*sc);if(k===0&&fc<f*1.03)fc=f*1.03;fc=Math.min(fc,sr*.45);
          const w=6.283185*fc/sr,al=Math.sin(w)/(2*QF[k]),a0=1+al;this.co[o+k*3]=al/a0;this.co[o+k*3+1]=-2*Math.cos(w)/a0;this.co[o+k*3+2]=(1-al)/a0;
          this.g[go+k]=k<3?A[3+k]+(Bv[3+k]-A[3+k])*vf:(.03+.3*br)*(this.vt[i]===1?1.8:this.vt[i]===2?.35:1)}}
      const cl=1-Math.exp(-6.283*(450+5200*br)/sr),asp=(.02+.05*br)*(this.vt[i]===2?1.6:1),pn=this.pan[i],gl=Math.cos((pn*.5+.5)*1.5708)*a*norm,gr=Math.sin((pn*.5+.5)*1.5708)*a*norm,co=this.co,z=this.z,g=this.g;
      // which resonances this voice runs: all four, or (cheaper) first, second and the singer's formant, or just two while humming
      const k0=0,k1=1,k2=nf===4?2:nf===3?3:-1,k3=nf===4?3:-1;
      let ph=this.ph[i],lp=this.lp[i],sd=this.sd;
      for(let s=0;s<H;s++){ph+=dt;if(ph>=1)ph-=1;let x=2*ph-1;if(ph<dt){const q=ph/dt;x-=q+q-q*q-1}else if(ph>1-dt){const q=(ph-1)/dt;x-=q*q+q+q+1}
        sd^=sd<<13;sd^=sd>>>17;sd^=sd<<5;x+=(((sd>>>0)/2147483648)-1)*asp;lp+=(x-lp)*cl;let y=0;
        {const c=o,q=zo,b0=co[c],yy=b0*lp-b0*z[q+1]-co[c+1]*z[q+2]-co[c+2]*z[q+3];z[q+1]=z[q];z[q]=lp;z[q+3]=z[q+2];z[q+2]=yy;y+=yy*g[go]}
        {const c=o+3,q=zo+4,b0=co[c],yy=b0*lp-b0*z[q+1]-co[c+1]*z[q+2]-co[c+2]*z[q+3];z[q+1]=z[q];z[q]=lp;z[q+3]=z[q+2];z[q+2]=yy;y+=yy*g[go+1]}
        if(k2>=0){const c=o+k2*3,q=zo+k2*4,b0=co[c],yy=b0*lp-b0*z[q+1]-co[c+1]*z[q+2]-co[c+2]*z[q+3];z[q+1]=z[q];z[q]=lp;z[q+3]=z[q+2];z[q+2]=yy;y+=yy*g[go+k2]}
        if(k3>=0){const c=o+9,q=zo+12,b0=co[c],yy=b0*lp-b0*z[q+1]-co[c+1]*z[q+2]-co[c+2]*z[q+3];z[q+1]=z[q];z[q]=lp;z[q+3]=z[q+2];z[q+2]=yy;y+=yy*g[go+3]}
        HL[s]+=y*gl;HR[s]+=y*gr}
      this.ph[i]=ph;this.lp[i]=lp;this.sd=sd}
    // low pedal under the choir (two octaves of the root), rounded off by a low-pass
    this.ped+=((S.ped||0)-this.ped)*Math.min(1,dtb/.4);
    if(this.ped>1e-4){const f1=(S.root||38.89)/sr,c=1-Math.exp(-6.283*170/sr),gp=this.ped*.22;let[p1,p2]=this.pp,[l1,l2]=this.pl;
      for(let s=0;s<H;s++){p1+=f1;if(p1>=1)p1-=1;p2+=f1*2.003;if(p2>=1)p2-=1;l1+=((2*p1-1)-l1)*c;l2+=(l1-l2)*c;const y=(l2+.5*Math.sin(6.283*p2))*gp;HL[s]+=y;HR[s]+=y}
      this.pp=[p1,p2];this.pl=[l1,l2]}
    // back to the full rate by linear interpolation, then a soft limiter
    let pl=this.pv[0],pr=this.pv[1];for(let s=0;s<H;s++){const a=HL[s],b=HR[s];L[2*s]=Math.tanh((pl+a)*.5);L[2*s+1]=Math.tanh(a);if(R!==L){R[2*s]=Math.tanh((pr+b)*.5);R[2*s+1]=Math.tanh(b)}pl=a;pr=b}
    this.pv=[pl,pr];return true}}
registerProcessor('pain-choir10',Choir);
