const $=id=>document.getElementById(id), dialog=document.querySelector('dialog')
let grade=0,index=11,reading=false,hidden=false,done=false,lines=[],choice='',drawing=null
let round=0, questions=[], writingOK=false, passed=new Set()
let char,word,answer,paths,on,kun,words,record={}
try{record=JSON.parse(localStorage.kanjiLab||'{}');[grade,index]=record.page||[0,11]}catch{}
function save(){
 record.page=[grade,index]
 try{localStorage.kanjiLab=JSON.stringify(record)}catch{}
}
const chars=()=>Object.keys(grades[grade])
const model=(color='#1c334b')=>'<svg viewBox="0 0 109 109" fill="none" stroke="'+color+'" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">'+paths.map(d=>'<path d="'+d+'"/>').join('')+'</svg>'
function pickQuestions(pool){
 // Weighted sampling without replacement. Prefer common vocabulary and
 // include both readings when the pool supports them.
 const remaining=pool.slice(),picked=[]
 for(const type of ['音','訓',null]){
  const fresh=remaining.filter(q=>!picked.some(a=>a[1]===q[1]))
  const options=fresh.filter(q=>!type||q[2]===type)
  const candidates=options.length?options:fresh
  const weights=candidates.map(q=>(q[4]??1)*(picked.some(a=>a[0].slice(0,2)===q[0].slice(0,2))?.18:1))
  let n=Math.random()*weights.reduce((a,b)=>a+b,0)
  const chosen=candidates[weights.findIndex(w=>(n-=w)<0)]||candidates.at(-1)
  picked.push(chosen)
  remaining.splice(remaining.indexOf(chosen),1)
 }
 return picked
}
function promptWord(){
 const ruby=questions[round][3]||{}
 return [...word].map((k,i)=>ruby[i]?'<ruby>'+k+'<rt>'+ruby[i]+'</rt></ruby>':k).join('')
}
function nextUnstudied(newGrade=false){
 const all=chars()
 const pending=all.map((c,i)=>i).filter(i=>!record.studied?.[all[i]])
 const others=pending.filter(i=>newGrade||i!==index)
 reading=false
 if(!pending.length){
  start(newGrade?0:index)
  modal('<h2>'+(grade+3)+'年生の漢字はすべて実施済みです！</h2><p>ほかの学年を選ぶか、漢字一覧から復習したい字を選んでね。</p>')
  return
 }
 const options=others.length?others:pending
 start(options[Math.floor(Math.random()*options.length)])
}
function dictionary(){
 const show=done||(!hidden&&!reading)
 const format=a=>a.map(x=>x.replaceAll('.','').replaceAll('-','')).join('、')||'—'
 $('entry').innerHTML=show?`<div class="hero" aria-label="${char}">${model()}<span>${paths.length} 画</span><img src="penguin.svg" alt=""><button id="play">▶ 書き順</button></div>
 <div class="info"><div class="line"><b>音読み</b>${format(on).replace(/[ぁ-ゖ]/g,x=>String.fromCharCode(x.charCodeAt(0)+96))}</div>
 <div class="line"><b>訓読み</b>${format(kun)}</div>
 <h3>熟語・ことば</h3><div class="words">${words.map(([w,r])=>`<div><small>${r}</small>${w}</div>`).join('')}</div>
 <div style="margin:12px 0">用例　${word.replace(char,'<u>'+char+'</u>')}</div></div>`:
 `<div class="quiz"><small>${reading?questions[round][2]+'読み　'+(round+1)+' / '+questions.length+' 問<br>ことば全体をひらがなで書こう':'下線を漢字一字で書こう'}</small>${reading?'<span class="readingWord">'+promptWord()+'</span>':word.replace(char,'<u>'+answer+'</u>')}</div>`
 if(show){
  const svg=document.querySelector('.hero svg')
  svg.onclick=$('play').onclick=()=>{
   const strokes=[...svg.children]
   strokes.forEach((path,i)=>{
    path.getAnimations().forEach(a=>a.cancel())
    const length=path.getTotalLength()
    path.style.strokeDasharray=length
    path.animate([{strokeDashoffset:length,stroke:'#078779'},{strokeDashoffset:0,stroke:'#1c334b'}],{duration:520,delay:i*570,fill:'both'})
   })
  }
 }
 $('hide').hidden=reading||done
 $('hide').textContent=hidden?'お手本を表示':'お手本をかくす'
}
function mark(c,value){
 record.studied??={}
 record.studied[c]=value
 if(c===char)$('studied').checked=value
 save()
}
$('studied').onchange=e=>mark(char,e.target.checked)
function start(i=index,step='new'){
 if(step==='new'){
  round=0;writingOK=false;passed.clear()
 }
 $("retry")?.remove()
 index=(i+chars().length)%chars().length
 char=chars()[index]
 $('studied').checked=!!record.studied?.[char]
 ;[word,answer,paths,on,kun,words]=grades[grade][char]
 if(step==='new')questions=pickQuestions(grades[grade][char][7])
 if(reading){
  ;[word,answer]=questions[round]
  if(step==='retry')passed.delete(round)
 }else writingOK=false
 save()
 lines=[];drawing=null;choice='';done=false
 $('years').innerHTML=grades.map((_,j)=>`<button class="${j===grade?'active':''}">${j+3}年生</button>`).join('')
 Array.from($('years').children).forEach((b,j)=>b.onclick=()=>{if(j!==grade){grade=j;nextUnstudied(true)}})
 $('number').textContent=(index+1)+' / '+chars().length
 $('write').className=reading?'':'active'
 $('read').className=reading?'active':''
 $('result').textContent=''
 $('check').disabled=true
 $('check').textContent='答え合わせ'
 dictionary()
 if(reading){
  readingPad()
  return
 }
 $('workspace').innerHTML='<div class="tools"><b id="count"></b><button id="trace">なぞる</button><button id="undo">↶ もどす</button><button id="clear">全消し</button></div><div class="board">'+model('#e3eceb')+'<canvas width="1090" height="1090" aria-label="漢字の練習欄"></canvas></div>'
 const board=document.querySelector('.board'),canvas=board.querySelector('canvas'),guide=board.querySelector('svg')
 guide.style.display='none'
 $('trace').onclick=()=>{guide.style.display=$('trace').classList.toggle('active')?'':'none'}
 $('undo').onclick=()=>{lines.pop();paint()}
 $('clear').onclick=()=>{lines=[];paint()}
 function point(e){
  const r=canvas.getBoundingClientRect()
  return [(e.clientX-r.left)*109/r.width,(e.clientY-r.top)*109/r.height]
 }
 canvas.onpointerdown=e=>{
  if(done||drawing!==null||e.button!==0)return
  canvas.setPointerCapture(e.pointerId);drawing=e.pointerId
  lines.push([point(e)]);paint()
 }
 canvas.onpointermove=e=>{
  if(e.pointerId===drawing){lines.at(-1).push(point(e));paint()}
 }
 canvas.onlostpointercapture=e=>{if(e.pointerId===drawing)drawing=null}
 paint()
}
function paint(errors=[]){
 document.querySelector('.board').classList.toggle('failed',errors.length>0)
 document.querySelector('.missing')?.remove()
 if($('result').firstChild)$('result').replaceChildren()
 const ctx=document.querySelector('canvas').getContext('2d')
 ctx.setTransform(10,0,0,10,0,0);ctx.clearRect(0,0,109,109)
 ctx.strokeStyle='#1c334b';ctx.lineWidth=4;ctx.lineCap=ctx.lineJoin='round'
 for(const [i,line] of lines.entries()){
  ctx.strokeStyle=errors.includes(i)?'#d12243':'#1c334b'
  ctx.beginPath();ctx.moveTo(...line[0]);for(const p of line)ctx.lineTo(...p);ctx.stroke()
 }
 $('count').textContent=lines.length+' / '+paths.length+' 画'
 $('undo').disabled=$('clear').disabled=$('check').disabled=!lines.length
}
// Compare points sampled at equal arc lengths, preserving direction and stroke order.
// Sample once by arc length so pointer speed doesn't affect the interpolation.
// Preserve stroke order. With equal counts the grading and morphing indices
// must agree. Otherwise skip strokes only on the longer side.
function alignStrokes(hand,model){
 if(hand.length===model.length)return hand.map((line,i)=>[line,model[i]])
 const extra=hand.length>model.length
 const [long,short]=extra?[hand,model]:[model,hand]
 const costs=Array.from({length:long.length+1},()=>Array(short.length+1).fill(Infinity))
 const matched=costs.map(row=>row.map(()=>false))
 for(let i=0;i<=long.length;i++){
  costs[i][0]=0
  for(let j=1;j<=Math.min(i,short.length);j++){
   let distance=0
   for(let k=0;k<97;k+=8){
    const a=long[i-1][k],b=short[j-1][k]
    distance+=Math.hypot(a.x-b.x,a.y-b.y)
   }
   const take=costs[i-1][j-1]+distance
   const skip=costs[i-1][j]
   matched[i][j]=take<skip
   costs[i][j]=Math.min(take,skip)
  }
 }
 const pairs=[]
 let j=short.length
 for(let i=long.length;i>0;i--){
  const other=matched[i][j]?short[--j]:null
  pairs.push(extra?[long[i-1],other]:[other,long[i-1]])
 }
 return pairs.reverse()
}
function compareWriting(errors){
 const svg=document.querySelector('.board svg'), canvas=document.querySelector('canvas')
 const sample=path=>{
  const length=path.getTotalLength()
  return Array.from({length:97},(_,i)=>path.getPointAtLength(length*i/96))
 }
 const targets=Array.from(svg.children,sample)
 const strokes=lines.map(line=>{
  const path=document.createElementNS(svg.namespaceURI,'path')
  path.setAttribute('d','M'+line.join(' '))
  return sample(path)
 })
 const pairs=alignStrokes(strokes,targets)
 const overlay=svg.cloneNode(false)
 svg.after(overlay)
 const shapes=pairs.map(()=>overlay.appendChild(document.createElementNS(svg.namespaceURI,'path')))
 svg.setAttribute('stroke','#069983')
 $('result').innerHTML='<div class="row"><span style="color:#1c334b">自分の字</span><input type="range" min="0" max="100" value="0" aria-label="自分の字からお手本へ変形">お手本</div>'
 const slider=$('result').querySelector('input')
 slider.oninput=()=>{
  const t=slider.valueAsNumber/100
  canvas.style.visibility=t===0?'visible':'hidden'
  svg.style.display=t===1?'':'none'
  overlay.style.display=t>0&&t<1?'':'none'
  slider.setAttribute('aria-valuetext',t===0?'自分の字':t===1?'お手本':'お手本 '+slider.value+'%')
  if(!t||t===1)return
  overlay.setAttribute('stroke',`rgb(${28-22*t},${51+102*t},${75+56*t})`)
  pairs.forEach(([a,b],i)=>{
   const shape=shapes[i]
   if(errors.includes(i))shape.setAttribute('stroke',`rgb(${209-203*t},${34+119*t},${67+64*t})`)
   shape.setAttribute('opacity',!a?t:!b?1-t:1)
   shape.setAttribute('d','M'+(a||b).map((p,k)=>{
    const q=b?b[k]:p
    return (p.x+(q.x-p.x)*t).toFixed(3)+','+(p.y+(q.y-p.y)*t).toFixed(3)
   }).join(' '))
  })
 }
 slider.oninput()
}
function mistakes(){
 const samples=document.querySelectorAll('.board path')
 return lines.map((line,i)=>{
  if(!samples[i])return '余分な線'
  const hand=document.createElementNS('http://www.w3.org/2000/svg','path')
  hand.setAttribute('d','M'+line.join(' '))
  const ref=samples[i],len=ref.getTotalLength(),actual=hand.getTotalLength()
  if(actual<.32*len||actual>len*2.4)return '長さ'
  let sum=0
  for(let j=0;j<=12;j++){
   const a=hand.getPointAtLength(actual*j/12),b=ref.getPointAtLength(len*j/12)
   sum+=Math.hypot(a.x-b.x,a.y-b.y)
  }
  const a=line[0],b=line.at(-1),p=ref.getPointAtLength(0),q=ref.getPointAtLength(len)
  if((b[0]-a[0])*(q.x-p.x)+(b[1]-a[1])*(q.y-p.y)<0)return '線の向き'
  return sum/13>13?'位置・形・書き順':''
 })
}
$('check').onclick=()=>{
 if(done){
  if(!reading){reading=true;round=0;start(index,'continue')}
  else if(round+1<questions.length){round++;start(index,'continue')}
  else{
   if(writingOK&&passed.size===questions.length)mark(char,true)
   nextUnstudied()
  }
  return
 }
 if(drawing!==null)return
 if(!reading&&lines.length!==paths.length){
  const diff=lines.length-paths.length
  const refs=Array.from(document.querySelectorAll('.board path'))
  const points=path=>Array.from({length:97},(_,k)=>path.getPointAtLength(path.getTotalLength()*k/96))
  const source=lines.map(line=>{
   const p=document.createElementNS('http://www.w3.org/2000/svg','path')
   p.setAttribute('d','M'+line.join(' '));return points(p)
  })
  const pairs=alignStrokes(source,refs.map(points))
  paint(pairs.flatMap(([a,b],i)=>!b?[i]:[]))
  document.querySelector('.board').classList.add('failed')
  if(diff<0){
   const ghost=document.querySelector('.board svg').cloneNode(false)
   ghost.classList.add('missing');ghost.style.display=''
   ghost.setAttribute('stroke','#d12243');ghost.setAttribute('stroke-dasharray','2 5')
   pairs.forEach(([a,b],i)=>{if(!a)ghost.append(refs[i].cloneNode())})
   document.querySelector('.board').append(ghost)
  }
  const tip=diff>0?'画多いよ。赤い線を確認しよう。':'画足りないよ。赤い点線を確認しよう。'
  $('result').innerHTML='<p class="warning">自分の字は'+lines.length+'画、お手本は'+paths.length+'画。<br>'+Math.abs(diff)+tip+'</p>'
  return
 }
 done=true
 const assisted=reading&&$('reveal').dataset.used==='yes'
 let correct=choice===answer&&!assisted
 if(reading){
  $('workspace').replaceChildren($('response'))
  Array.from($('response').children).forEach((f,i)=>{f.className=f.value===answer[i]?'right':'wrong';f.disabled=true})
  if(assisted){
   $('response').remove()
   $('result').innerHTML='<div class="solution">'+word+'<br><strong>'+answer+'</strong></div><p>「もう一度」で正解すると記録できます。</p>'
  }else $('result').textContent=correct?'正解！　'+answer:'正しい読みは「'+answer+'」'
 }else{
  const reasons=mistakes()
  const bad=reasons.flatMap((r,i)=>r?[i]:[])
  correct=!bad.length
  writingOK=correct
  paint(bad)
  const msg=correct?'よくできました！ 書き順も合っています':(bad[0]+1)+'画目の'+reasons[bad[0]]+'を確認しよう。赤い線が見直すところだよ。'
  document.querySelector('.tools').innerHTML='<b class="'+(correct?'':'errorText')+'">'+msg+'</b>'
  compareWriting(bad)
 }
 if(reading){
  if(correct)passed.add(round)
  else passed.delete(round)
 }
 dictionary()
 const key=reading?'r':'w'
 record[key]??={}
 if(!reading||!correct||round===questions.length-1)record[key][char]=reading?passed.size===questions.length:correct
 save()
 const last=reading&&round===questions.length-1
 $('check').textContent=!reading?'読み取りへ →':last?'次の漢字へ →':'次の読みへ →'
 if(last){
  const notice=document.createElement('p')
  notice.textContent=writingOK&&passed.size===questions.length?'全問正解！ 次へ進むと実施済みになります。':'読み取り '+passed.size+' / '+questions.length+'問正解。書き取りと読み取りを全部正解すると実施済みになります。'
  $('result').append(notice)
 }
 $('check').insertAdjacentHTML('beforebegin','<button id="retry" style="white-space:nowrap">もう一度</button>')
 $('retry').onclick=()=>start(index,'retry')
}
$('hide').onclick=()=>{hidden=!hidden;dictionary()}
$('prev').onclick=()=>start(index-1)
$('next').onclick=()=>{if(done&&reading&&round===questions.length-1)$('check').click();else nextUnstudied()}
$('read').onclick=()=>{if(!reading){reading=true;start(index,'continue')}}
$('write').onclick=()=>{reading=false;start()}
function modal(html){$('content').innerHTML=html;dialog.showModal()}
$('list').onclick=()=>{
 modal('<b>'+(grade+3)+'年生の漢字</b><br><input id="search" placeholder="漢字・読みで検索"><label id="manage"><input type="checkbox" id="editMarks">実施済みの印をつける・外す</label><div id="items"></div>')
 $('search').oninput=()=>{
  const q=$('search').value.trim().replace(/[ァ-ヶ]/g,x=>String.fromCharCode(x.charCodeAt(0)-96))
  $('items').innerHTML=chars().map((c,i)=>{
   const v=grades[grade][c]
   return [c,v[1],...v[3],...v[4]].some(x=>x.replace('.','').includes(q))?`<button data-i="${i}" aria-label="${c}${record.studied?.[c]?' 実施済み':''}" class="${record.studied?.[c]?'marked ':''}${c===char?'active':''}">${c}</button>`:''
  }).join('')||'見つかりません'
 }
 $('search').oninput()
 $('items').onclick=e=>{
  const button=e.target.closest('button')
  if(!button)return
  const i=+button.dataset.i,c=chars()[i]
  if(!$('editMarks').checked){dialog.close();start(i);return}
  const marked=!record.studied?.[c]
  mark(c,marked)
  button.classList.toggle('marked',marked)
  button.setAttribute('aria-label',c+(marked?' 実施済み':''))
 }
}
$('history').onclick=()=>modal('<b>学習記録</b><p>実施済みは手動の印です。書き取り・読み取りは直近で正解した字の数です。</p>'+grades.map((g,i)=>{
 const count=k=>Object.keys(g).filter(c=>record[k]?.[c]).length
 return '<p>'+(i+3)+'年生（'+Object.keys(g).length+'字）　実施済み '+count('studied')+'<br>書き取り '+count('w')+'　読み取り '+count('r')+'</p>'
}).join(''))
$('about').onclick=()=>modal(`<b>教材データについて</b><p>小学校学習指導要領（平成29年告示）学年別漢字配当表の3〜6年生。辞書の読みには学年外・常用外も含みます。書き順判定は画数・位置・方向による目安です。</p>
<p>字形・筆順は <a href="https://kanjivg.tagaini.net/">KanjiVG</a> © Ulrich Apel ほかのパスを抽出。<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a></p>
<p>読みは <a href="https://github.com/davidluzgouveia/kanji-data">kanji-data</a>（KANJIDIC2 © EDRDG、CC BY-SA）より抜粋。</p>
<p>熟語は IPADIC より抽出・編集。© 2000–2003 Nara Institute of Science and Technology. <a href="IPADIC.txt">使用条件</a></p>`)
start()

// Compare stroke shapes after removing differences in scale and position.
let templates
function signature(paths){
 const points=paths.flatMap(d=>{
  const path=document.createElementNS('http://www.w3.org/2000/svg','path')
  path.setAttribute('d',d)
  const len=path.getTotalLength()
  return Array.from({length:21},(_,i)=>path.getPointAtLength(len*i/20))
 })
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
 const x=Math.min(...xs),y=Math.min(...ys)
 const w=Math.max(...xs)-x,h=Math.max(...ys)-y,size=Math.max(w,h,1)
 return points.flatMap(p=>[(p.x-x-w/2)/size,(p.y-y-h/2)/size])
}
function recognize(ink){
 templates??=Object.entries(kana).map(([letter,paths])=>[letter,signature(paths)])
 const input=signature(ink.map(line=>'M'+line.join(' ')))
 const points=ink.flat()
 const span=Math.max(...points.map(p=>p[1]))-Math.min(...points.map(p=>p[1]))
 const width=Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0]))
 const small=Math.max(span,width)<44
 return templates.map(([letter,shape])=>{
  const n=Math.min(shape.length,input.length)
  let error=0
  for(let i=0;i<n;i++)error+=(shape[i]-input[i])**2
  const penalty=small!==('ぁぃぅぇぉゃゅょっゎ'.includes(letter))?.021:0
  return [letter,penalty+error/n+.065*Math.abs(shape.length-input.length)/42]
 }).sort((a,b)=>a[1]-b[1]).slice(0,6).map(pair=>pair[0])
}
function readingPad(){
 $('workspace').innerHTML=`<div class="readingHelp"><span>ひらがなで答えよう</span><button id="reveal">答えを見る</button></div><div id="response"></div>
 <div class="tools"><b id="slotLabel"></b><button id="erase">一字消す</button></div>
 <div class="board" id="pad"><canvas width="654" height="654" aria-label="ひらがなの手書き欄"></canvas></div>
 <div id="notice" aria-live="polite"></div>
 <div class="tools"><button id="sizeKey">大⇄小</button><button id="back">↶ もどす</button><button id="resetInk">書き直す</button></div>`
 const canvas=$('pad').firstElementChild,ctx=canvas.getContext('2d')
 $('reveal').onclick=()=>{
  $('reveal').dataset.used='yes'
  $('check').disabled=false
  $('check').click()
 }
 const ink=[]
 let pointer=null,selected=0,timer,last=-1
 const fields=Array.from(answer,(_,i)=>{
  const field=document.createElement('input')
  field.type='text';field.readOnly=true;field.maxLength=1
  field.setAttribute('aria-label',(i+1)+'文字目')
  field.onclick=()=>select(i)
  field.onkeydown=e=>{
   if(e.key==='Enter'||e.key===' ')select(i)
  }
  $('response').append(field)
  return field
 })
 const swap={や:'ゃ',ゆ:'ゅ',よ:'ょ',つ:'っ',わ:'ゎ',あ:'ぁ',い:'ぃ',う:'ぅ',え:'ぇ',お:'ぉ'}
 for(const [a,b] of Object.entries(swap))swap[b]=a
 ctx.scale(6,6);ctx.strokeStyle='#1c334b';ctx.lineWidth=4;ctx.lineCap=ctx.lineJoin='round'
 function refresh(){
  choice=fields.map(f=>f.value).join('')
  $('check').disabled=choice.length!==fields.length||!!ink.length
  $('erase').disabled=!fields[selected].value&&!ink.length
  $('back').disabled=$('resetInk').disabled=!ink.length
  $('sizeKey').disabled=!!ink.length||!swap[fields[last]?.value]
  $('sizeKey').textContent=swap[fields[last]?.value]?`「${fields[last].value}」→「${swap[fields[last].value]}」`:'大⇄小'
  fields.forEach((f,i)=>f.classList.toggle('current',i===selected))
  $('slotLabel').textContent=choice.length===fields.length&&!ink.length?'直すマスを選んでね':(selected+1)+'文字目を書こう'
  $('notice').textContent=ink.length?'書き終わると自動で入力します':'直したいマスを押して、もう一度書けます'
 }
 function clearPad(){
  clearTimeout(timer);ink.length=0;ctx.clearRect(0,0,109,109)
 }
 function commit(){
  if(!canvas.isConnected||!ink.length||pointer!==null)return
  fields[selected].value=recognize(ink)[0]
  last=selected
  clearPad()
  for(let j=1;j<fields.length;j++){
   const next=(selected+j)%fields.length
   if(!fields[next].value){selected=next;break}
  }
  refresh()
 }
 function select(i){
  if(done||pointer!==null)return
  if(i!==selected)commit()
  clearPad();selected=last=i;refresh()
 }
 function render(){
  clearTimeout(timer)
  ctx.clearRect(0,0,109,109)
  for(const line of ink){
   ctx.beginPath();ctx.moveTo(...line[0])
   for(const p of line)ctx.lineTo(...p)
   ctx.stroke()
  }
  if(ink.length&&pointer===null)timer=setTimeout(commit,1000)
  refresh()
 }
 function point(e){
  const r=canvas.getBoundingClientRect()
  return [(e.clientX-r.left)*109/r.width,(e.clientY-r.top)*109/r.height]
 }
 canvas.onpointerdown=e=>{
  if(pointer!==null||e.button!==0)return
  pointer=e.pointerId;canvas.setPointerCapture(pointer)
  ink.push([point(e)]);render()
 }
 canvas.onpointermove=e=>{
  if(pointer!==e.pointerId)return
  const line=ink.at(-1)
  ctx.beginPath();ctx.moveTo(...line.at(-1));line.push(point(e));ctx.lineTo(...line.at(-1));ctx.stroke()
 }
 canvas.onlostpointercapture=e=>{
  if(pointer===e.pointerId){pointer=null;if(canvas.isConnected)render()}
 }
 $('back').onclick=()=>{if(pointer===null){ink.pop();render()}}
 $('resetInk').onclick=()=>{if(pointer===null){ink.length=0;render()}}
 $('erase').onclick=()=>{if(pointer===null){clearPad();fields[selected].value='';last=selected;refresh()}}
 $('sizeKey').onclick=()=>{fields[last].value=swap[fields[last].value];refresh()}
 render()
}
