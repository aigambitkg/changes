/* Ersatz für mqtt.min.js im Browser-Test: verbindet Tabs derselben Herkunft über BroadcastChannel */
(function(){
  const match=(s,t)=>{const a=s.split('/'),b=t.split('/');if(a.length!==b.length)return false;return a.every((x,i)=>x==='+'||x===b[i]);};
  const msg=p=>({toString(){return p;}});
  window.mqtt={connect(url,opts){
    const bc=new BroadcastChannel('mockmqtt'),h={},subs=[];
    const c={connected:false,options:opts||{},on(ev,f){h[ev]=f;},
      subscribe(t){(Array.isArray(t)?t:[t]).forEach(x=>{subs.push(x);const ret=JSON.parse(localStorage.getItem('mock_ret')||'{}');Object.keys(ret).forEach(k=>{if(match(x,k))setTimeout(()=>h.message&&h.message(k,msg(ret[k])),5);});});},
      publish(t,p,o){if(o&&o.retain){const ret=JSON.parse(localStorage.getItem('mock_ret')||'{}');ret[t]=p;localStorage.setItem('mock_ret',JSON.stringify(ret));}bc.postMessage({t,p});},
      end(){bc.close();}};
    bc.onmessage=e=>{if(subs.some(s=>match(s,e.data.t))&&h.message)h.message(e.data.t,msg(e.data.p));};
    setTimeout(()=>{c.connected=true;h.connect&&h.connect();},30);
    return c;}};
})();
