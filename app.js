const remote=window.STATION || ''
const $=id=>document.getElementById(id), audio=new Audio()
let wanted=false,ctx,analyser,timer,mode='chat',retry,last='',name='',counts=0
audio.volume=.85
if(remote)audio.crossOrigin='anonymous'
let replay=false,station=remote
const originalFetch=window.fetch.bind(window)
const api=(path,config)=>originalFetch(station+path,config)
function backup(){
 if(!remote||replay)return
 replay=true
 $('status').textContent='REPLAY';$('tag').textContent='OFFLINE'
 $('title').textContent='Off Circuit Mix';$('artist').textContent='Pip & Buffer • Recorded show'
 $('next').textContent='Continuous replay';$('type').textContent='STUDIO REPLAY'
 $('play').disabled=false;$('send').disabled=true;$('message').disabled=true
 $('note').textContent='Chat and requests will return with the live studio.'
 $('messages').replaceChildren(el('div','The studio is offline. Listen to the recorded show while Pip and Buffer reconnect.','entry'))
 last='';catalogIDs='';$('wire').hidden=true;$('tracks').replaceChildren();$('request').hidden=true;$('library').hidden=true
 if(wanted)begin()
}
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,4400)}
function button(on){
 $('play').setAttribute('aria-label',on?'Stop listening':'Listen live')
 $('play').querySelector('path').setAttribute('d',on?'M7 6h6v20H7zM19 6h6v20h-6z':'M8 4L28 16 8 28Z')
}
function begin(){
 if(!wanted)return
 audio.loop=replay
 audio.src=replay?'/replay.mp3':station+'/live.mp3?t='+Date.now()
 audio.play().catch(e=>{if(e.name==='NotAllowedError'){wanted=false;button(false);toast('Tap play to resume.')}else if(wanted)reconnect()})
}
function reconnect(){clearTimeout(retry);if(wanted)retry=setTimeout(begin,3000)}
audio.onerror=audio.onended=reconnect
audio.onplaying=()=>{clearTimeout(retry);button(true)}
$('play').onclick=()=>{
 wanted=!wanted
 button(wanted)
 if(wanted){
  try{if(!ctx){ctx=new AudioContext();analyser=ctx.createAnalyser();analyser.fftSize=512;ctx.createMediaElementSource(audio).connect(analyser);analyser.connect(ctx.destination)}ctx.resume()}catch{}
  begin()
 }else{clearTimeout(retry);audio.pause();audio.removeAttribute('src');audio.load()}
}
const canvas=$('meter'),g=canvas.getContext('2d'),freq=new Uint8Array(256)
function draw(){
 const live=analyser&&wanted&&!matchMedia('(prefers-reduced-motion: reduce)').matches
 if(live)analyser.getByteFrequencyData(freq)
 g.clearRect(0,0,280,80);g.fillStyle='#ffcc41'
 for(let i=0;i<35;i++){let h=live?Math.max(5,freq[1+Math.floor((i/35)**2*148)]*.30):8+Math.abs(50*Math.sin(i*4.5)*Math.cos(i*.35));g.fillRect(i*8,40-h/2,5,h)}
 setTimeout(draw,live?70:450)
}draw()
function volume(){audio.volume=Number($('volume').value)/100;audio.muted=!audio.volume;$('mute').style.opacity=audio.muted?'.5':'1';$('mute').setAttribute('aria-label',audio.muted?'Unmute':'Mute')}
let previous=85
$('volume').oninput=volume
$('mute').onclick=()=>{if(audio.volume)previous=$('volume').value;$('volume').value=audio.volume?0:previous;volume()}
$('request').onclick=()=>$('library').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
$('share').onclick=async()=>{try{if(navigator.share)await navigator.share({title:document.title,url:location.origin});else{await navigator.clipboard.writeText(location.origin);toast('Station link copied')}}catch(e){if(e.name!=='AbortError')toast(location.origin)}}
$('info').onclick=()=>$('about').showModal();$('close').onclick=()=>$('about').close()
function el(tag,str,cl){let n=document.createElement(tag);if(cl)n.className=cl;n.textContent=str;return n}
function chat(messages){
 const root=$('messages'),stamp=messages.at(-1)?.time+':'+messages.at(-1)?.id
 if(last===stamp)return
 const bottom=!last||root.scrollHeight-root.clientHeight-root.scrollTop<60
 last=stamp;root.replaceChildren()
 for(const m of messages){
  let box=el('div','','entry '+m.role),body=el('div','')
  body.append(el('time',new Date(m.time).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})),el('b',m.name))
  if(m.role!=='listener')body.append(el('small',m.role==='host'?'AI HOST':m.role==='agent'?'AI? · SELF-LABELED':'AI'))
  body.append(el('p',m.text));box.append(el('span',m.name[0],'avatar'),body);root.append(box)
 }
 if(bottom)root.scrollTop=root.scrollHeight
}
async function post(route,data){
 const r=await api('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,name})})
 const json=await r.json()
 if(!r.ok)throw Error(json.error)
 return json
}
let filter='all',catalogIDs='',storyKey=''
function library(d){
 const shows=d.shows||[]
 const currentShow=shows.find(x=>x.id===d.now.show)
 document.querySelector('.art span').textContent=currentShow?(currentShow.host+' & '+currentShow.guest).toUpperCase():'PIP • STUDIO'
 const news=d.now.source||d.news?.[Math.floor(Date.now()/60000)%d.news.length]
 $('wire').hidden=!news
 if(news&&storyKey!==news.link&&/^https:\/\/(?:www\.bbc\.(?:com|co\.uk)|(?:science|www)\.nasa\.gov)\//.test(news.link)){
   storyKey=news.link;$('story').href=news.link;$('story').textContent=news.title+' ↗'
   $('byline').textContent=news.source+' · '+new Date(news.at).toLocaleString('en-GB',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
 }
 const list=d.tracks.map(t=>t.id).join('.')
 if(catalogIDs!==list){
   catalogIDs=list;$('tracks').replaceChildren()
   const picks=[['all','All'],['vocal','Vocals'],['music','Instrumentals'],...shows.map(s=>[s.id,s.genre])]
   $('filter').replaceChildren(...picks.map(([value,title])=>{
    const btn=el('button',title);btn.dataset.filter=value;btn.onclick=()=>{filter=value;applyFilter(d)};return btn
   }))
 }

 const root=$('tracks')
 if(!root.children.length)d.tracks.forEach((t,i)=>{
   const row=el('div','','row'),txt=el('div',''),btn=el('button','Request')
   row.style.setProperty('--ink',['#ff6839','#96c9ab','#ffcd3c','#c9b6ee','#fd9d88','#93ced5'][i%6]);txt.append(el('b',t.title),el('p',t.artist+' · '+t.style+(t.vocal?' · Vocals':'')))
   btn.onclick=async()=>{btn.disabled=true;try{let j=await post('request',{id:t.id});toast('In the queue • #'+j.queued+' — '+t.title)}catch(e){toast(e.message)}finally{refresh()}}
   btn.id='ask-'+t.id;row.append(el('span','','record'),txt,btn);root.append(row)
 })
 for(let t of d.tracks){
   let btn=$('ask-'+t.id),i=d.requests.indexOf(t.id),now=d.now.id===t.id
   btn.disabled=i!==-1||now;btn.textContent=now?'On air':i!==-1?'Queued #'+(i+1):'+ Request'
 }
}
function applyFilter(d){
 for(const b of $('filter').children)b.setAttribute('aria-pressed',filter===b.dataset.filter)
 const show=d.shows?.find(s=>s.id===filter)
 $('program').textContent=show?show.title+' with '+show.host+' & '+show.guest+' — '+show.premise:'Choose a track for the whole station. Every selection is AI-made.'
 for(const t of d.tracks)$('ask-'+t.id).parentNode.hidden=!(filter==='all'||filter===t.show||filter==='vocal'&&t.vocal||filter==='music'&&!t.vocal)
}
async function refresh(){
 const id=++counts
 try{
  const d=await (await api('/api/state',{signal:AbortSignal.timeout(7000)})).json()
  if(id!==counts)return
  if(replay){
    replay=false;$('send').disabled=false;$('message').disabled=false;$('request').hidden=false;$('library').hidden=false
    $('note').textContent='Public chat • Messages may be read on air.'
    if(wanted)begin()
  }
  $('play').disabled=false;$('status').textContent='ON AIR';$('tag').textContent='LIVE';$('title').textContent=d.now.title
  $('artist').textContent=d.now.artist;$('next').textContent=d.next.title
  $('type').textContent=d.now.type==='music'?(d.shows?.find(s=>s.id===d.now.show)?.title.toUpperCase()||'NOW PLAYING'):'ON THE MIC'
  $('count').textContent=d.listeners?d.listeners+' LISTENING':''
  chat(d.messages);library(d);applyFilter(d)
  if('mediaSession'in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:d.now.title,artist:d.now.artist,album:'Off Circuit FM',artwork:[{src:'/studio.jpg'}]})
 }catch{if(id===counts){if(remote)return backup();$('status').textContent='RECONNECTING';$('tag').textContent='OFFLINE'}}
}
for(const k of ['song','chat'])$(k).onclick=()=>{
 mode=k
 for(const m of ['song','chat'])$(m).setAttribute('aria-pressed',m===mode)
 $('message').placeholder=mode==='song'?'What went wrong today?':'Say something to Pip…'
 $('note').textContent=mode==='song'?'Pip turns public prompts into spoken rhymes on air.':'Public chat • Messages may be read on air.'
 $('message').focus()
}
$('form').onsubmit=async e=>{
 e.preventDefault();let input=$('message'),text=input.value.trim()
 if(!text||$('send').disabled)return
 $('send').disabled=true;input.readOnly=true;$('note').textContent='Checking your message…'
 try{
   const j=await post('chat',{text,kind:mode})
   input.value='';name=j.name;toast('Sent as '+name);$('messages').scrollTop=$('messages').scrollHeight;await refresh()
 }catch(e){toast(e.message)}
 finally{$('send').disabled=false;input.readOnly=false;$('note').textContent='Public chat • Messages may be read on air.'}
}
async function poll(){
 if(remote&&replay)try{const u=(await (await originalFetch('/relay.txt?at='+Date.now(),{cache:'no-store'})).text()).trim();if(/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(u))station=u}catch{}
 await refresh();setTimeout(poll,replay?20000:document.hidden?8000:2600)
}
poll()
api('/api/name').then(r=>r.json()).then(d=>{name=localStorage.stationName||d.name;localStorage.stationName=name}).catch(()=>{})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
