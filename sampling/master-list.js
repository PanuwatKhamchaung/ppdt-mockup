'use strict'
const masterKey='samplingPublicMaster1'
let masterRaw=localStorage.getItem(masterKey)
const initialShops=shopsByCD.slice(0,activeCount).flatMap((shops,r)=>shops.map(name=>[sales[r],name,initialAddress(r,name)]))
let db=JSON.parse(masterRaw)||[
 requestTypes.map(t=>[t]),Object.entries(asmBudgets),types.map(t=>[t]),
 products.map(([code,name,brand,price,category],k)=>[String(code),name,brand,originalGroup(k),+(price*pack[k]).toFixed(2),pack[k],category]),
 initialShops,null
]
const budgetPeriodKey=(year,month)=>year+'-'+String(months.indexOf(month)+1).padStart(2,'0')
const budgetRegion=asm=>salesRSM[salesASM.indexOf(asm)]||'–'
// Local preview only. Production hierarchy comes from vw_organization.gsmid.
const gsmByRsm={'RSM Demo 1':'GSM Demo A','RSM Demo 2':'GSM Demo A','RSM Demo 3':'GSM Demo B'}
const budgetGsmOf=rsm=>gsmByRsm[rsm]||'Unassigned'
const budgetRegions=()=>Object.keys(managers).filter(r=>budgetGsm===all||budgetGsmOf(r)===budgetGsm)
const budgetTeams=()=>budgetRegions().filter(r=>budgetRsm===all||r===budgetRsm).flatMap(r=>managers[r])
const budgetHeaders=['Year','Month','GSM','RSM','ASM','Monthly Budget']
let budgetGsm=all,budgetAsm=all,budgetRsm=all,budgetYear=todayISO().slice(0,4),budgetMonth=months[Number(todayISO().slice(5,7))-1]
const budgetYears=()=>[...new Set([...db[1].map(r=>r[0]),budgetYear,...Array.from({length:7},(_,i)=>String(Number(todayISO().slice(0,4))+i-2))])].sort().reverse()
const monthlyBudget=(asm,key)=>asmBudgets[key]?.[asm]||0
// Expand the previous recurring allocation only once. Empty months stay empty.
const migrateBudget=db[1].some(r=>r.length===2)
if(migrateBudget||db[5]==null||!db[6]?.periods2026||!db[6]?.sampling58||!db[6]?.singleShop){
 if(!db[6]?.singleShop){
  const samples=new Set(initialShops.map(row=>JSON.stringify(row)))
  const selected=new Map()
  const rank=row=>!samples.has(JSON.stringify(row))?2:records.some(x=>sales[x.r]===row[0]&&x.customer===row[1])?1:0
  for(const row of db[4]){
   const old=selected.get(row[0])
   if(!old||rank(row)>rank(old))selected.set(row[0],row)
  }
  db[6]={...db[6],singleShop:true,previousAddresses:db[4].filter(row=>selected.get(row[0])!==row)}
  db[4]=Array.from(selected.values())
 }
 if(!db[6]?.sampling58){
  const codesToUpdate=new Set(samplingCatalog.map(row=>row[0]))
  // Keep old indexes intact for saved requests and their PDFs.
  db[3].forEach((row,k)=>{
   if((k<6&&String(products[k][0])===row[0])||codesToUpdate.has(row[0]))row[7]=true
  })
  if(!db[2].some(([name])=>name==='Sampling'))db[2].unshift(['Sampling'])
  db[3].push(...samplingCatalog)
  db[6]={...db[6],sampling58:true}
 }
 if(db[5]==null){const w=initialWindow();db[5]=[[w.start,w.end]]}
 if(!db[6]?.periods2026){
  const shift=(day,n)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10)
  for(const [month,last] of [['06',30],['07',31],['09',30],['10',31],['11',30]]){
   const start='2026-'+month+'-25',end='2026-'+month+'-'+last
   db[5]=db[5].flatMap(([a,b])=>{
    if(b<start||a>end)return [[a,b]]
    return [...(a<start?[[a,shift(start,-1)]]:[]),...(b>end?[[shift(end,1),b]]:[])]
   })
   db[5].push([start,end])
  }
  db[5].sort((a,b)=>a[0].localeCompare(b[0]))
  db[6]={...db[6],periods2026:true}
 }
 if(migrateBudget){
 const years=[...new Set(['2026',budgetYear,...records.map(x=>x.day.slice(0,4))])]
 db[1]=db[1].flatMap(([asm,value])=>years.flatMap(y=>months.map(m=>[y,m,asm,value])))
 }
 try{const raw=JSON.stringify(db);localStorage.setItem(masterKey,raw);masterRaw=raw}catch{alert('ไม่สามารถบันทึกข้อมูล Master List ได้')}
}
const withOriginal=(values,value)=>value&&!values.includes(value)?[...values,value]:values
const itemGroup=k=>db[3][k][3],skuActive=k=>!db[3][k][7]
function defaultAddress(r,name){
 const matches=row=>row[0]===sales[r]&&row[1]===name
 return (db[4].find(matches)||db[6].previousAddresses?.find(matches))?.[2]||''
}
function applyMaster(){
 requestTypes.splice(0,requestTypes.length,...db[0].flat())
 types.splice(0,types.length,...db[2].flat())
 for(const k of Object.keys(asmBudgets))delete asmBudgets[k]
 for(const [y,m,asm,value] of db[1])(asmBudgets[budgetPeriodKey(y,m)]??={})[asm]=value
 db[3].forEach(([code,name,brand,type,price,size,category],k)=>{
  products[k]=[code,name,brand,price/size,category]
  pack[k]=size
 })
 for(let r=0;r<activeCount;r++)shopsByCD[r]=db[4].filter(row=>row[0]===sales[r]).map(row=>row[1])
}
applyMaster()
function periods(){return db[5]}
function accepting(day=todayISO()){return periods().some(([a,b])=>a<=day&&day<=b)}
function windowLabel(){
 const today=todayISO(),open=accepting(today)
 const row=periods().find(([,end])=>end>=today)
 const label=row?(open?'Request Period':'รอบถัดไป'):'ยังไม่กำหนดรอบถัดไป'
 return '<div class="windowNote"><b>'+label+'</b> '+(row?date(row[0])+' – '+date(row[1]):'')+' <span class="'+(open?'good':'bad')+'">'+(open?'Open • เปิดรับคำขอ':'Closed • ปิดรับคำขอใหม่')+'</span></div>'
}
function refreshPeriod(){
 const open=accepting()
 document.querySelectorAll('button[aria-label="New Request"]').forEach(b=>{
  b.disabled=!open
  b.title=open?'New Request':'อยู่นอกช่วง Request Period'
 })
 if($('windowInfo'))$('windowInfo').innerHTML=windowLabel()
 if(!viewing&&(current===1||current===3)){
  const note=document.querySelector('#content .windowNote')
  if(note)note.outerHTML=windowLabel()
  document.querySelectorAll('button[aria-label="Save Draft"]').forEach(b=>b.disabled=!open&&!form.id)
  const submit=document.querySelector('button[onclick="commit(false)"]')
  if(submit)submit.disabled=!open||used()+amount(basket)>allocated()
 }
}
window.addEventListener('storage',e=>{
 if(e.key===masterKey&&e.newValue){db[5]=JSON.parse(e.newValue)[5]||[];refreshPeriod()}
})
window.addEventListener('focus',refreshPeriod)
setInterval(refreshPeriod,30000)
function configurePeriod(){masterPage(5)}
const fields=[['Requester Type'],['Year','Month','ASM','Monthly Budget'],['Item Type'],['SKU','Product Name','Type','฿ / CS','PCS / CS'],['CD / Sales','Customer','Default Address'],['Start date','End date']]
// Keep historical catalog slots intact for existing request lines.
const skuFields=r=>[r[0],r[1],r[3],r[4],r[5]]
function catalogRow([code,name,type,price,size],old){
 const row=[code,name,old?.[2]||'',type,+price,+size,old?.[6]||'']
 if(old?.[8]!=null&&old[4]===+price&&old[5]===+size){row[7]=false;row[8]=old[8]}
 return row
}
function getRows(){return masterIndex===5?periods():db[masterIndex]}
const addressHeaders=['GSM','RSM','ASM',...fields[4]]
function addressHierarchy(cd){
 const r=sales.indexOf(cd),region=salesRSM[r]
 return [budgetGsmOf(region),region||'–',salesASM[r]||'–']
}
function addressScope(){
 return ['addrGsm','addrRsm','addrAsm','addrSales'].map(id=>v(id))
}
function setupAddressSelectors(prefix,cdId,scope,choices,refresh){
 const gsm=$(prefix+'Gsm'),rsm=$(prefix+'Rsm'),asm=$(prefix+'Asm'),cd=$(cdId)
 const empty=refresh?all:''
 const org=choices.map(name=>[...addressHierarchy(name),name])
 const controls=[gsm,rsm,asm,cd]
 function rebuild(from,initial=[]){
  let pool=org
  controls.forEach((el,j)=>{
   if(j>=from){
    const opts=[...new Set(pool.map(row=>row[j]))]
    el.replaceChildren(new Option(refresh?all:'Select '+addressHeaders[j],empty),...opts.map(n=>new Option(n,n)))
    el.value=opts.includes(initial[j])?initial[j]:empty
    el.disabled=!refresh&&(!opts.length||(j>0&&!controls[j-1].value))
   }
   if(el.value!==empty)pool=pool.filter(row=>row[j]===el.value)
  })
 }
 rebuild(0,scope)
 controls.forEach((el,j)=>el.onchange=()=>{rebuild(j+1);refresh?.()})
}
function addressFilters(scope=[]){
 const tools=$('content').querySelector('.masterTools')
 tools.classList.add('addressTools')
 tools.insertAdjacentHTML('afterbegin',select('GSM','addrGsm',[])+select('RSM','addrRsm',[])+select('ASM','addrAsm',[])+select('CD / Sales','addrSales',[]))
 $('masterCount').insertAdjacentHTML('beforebegin','<button class="secondary" onclick="masterPage(4)">Reset</button>')
 setupAddressSelectors('addr','addrSales',scope,sales.slice(0,activeCount),masterRows)
}
function masterPage(i,query='',skuType=all,scope=[]){
 if(viewing){viewing=false;form={};basket={}}
 current=7;masterIndex=i;titles[7]=masterNames[i];layout(7);window.scrollTo(0,0)
 if(i===6)return samplingRecipients.render()
 $('pageTools').innerHTML=btn('Add','openMaster()')
 $('content').innerHTML=(i===5?windowLabel():'')+'<div class="row masterTools"><input type="search" class="search" id="masterSearch" placeholder="Search '+masterNames[i]+'" aria-label="Search '+masterNames[i]+'" oninput="masterRows()"><b id="masterCount"></b><span role="status" class="good" id="masterNotice"></span></div><div id="masterRows"></div>'
 if(i===1){
  $('content').className='budgetCatalog'
  $('pageTools').innerHTML=btn('Add Budget','openMaster()').replace('>Add Budget<','>＋ Add Budget<')
  $('content').innerHTML='<div class="budgetFilters">'+select('Year','budgetYear',budgetYears(),budgetYear)+select('Month','budgetMonth',months,budgetMonth)+select('GSM','budgetGsm',[all,...new Set(Object.keys(managers).map(budgetGsmOf))],budgetGsm)+select('RSM','budgetRsm',[all,...budgetRegions()],budgetRsm)+select('ASM','budgetAsm',[all,...budgetTeams()],budgetAsm)+
   '<label>Search<div class="lookup">'+icon('Search')+'<input type="search" id="masterSearch" oninput="masterRows()"></div></label>'+btn('Reset','resetBudgetFilters()','secondary')+'</div>'+
   '<div class="budgetStrip"><div><small id="budgetCaption"></small><strong id="budgetSum"></strong></div><div><small>GSM</small><strong id="gsmCount"></strong></div><div><small>RSM</small><strong id="regionCount"></strong></div><div><small>ASM</small><strong id="masterCount"></strong></div><span class="good" role="status" id="masterNotice"></span></div><div id="masterRows"></div>'
  const refill=(id,names)=>$(id).replaceChildren(...[all,...names].map(n=>new Option(n,n)))
  $('budgetGsm').onchange=()=>{
   budgetGsm=v('budgetGsm');budgetRsm=all
   refill('budgetRsm',budgetRegions())
   $('budgetRsm').onchange()
  }
  $('budgetRsm').onchange=()=>{
   budgetRsm=v('budgetRsm');budgetAsm=all
   refill('budgetAsm',budgetTeams());masterRows()
  }
  $('budgetAsm').onchange=()=>{budgetAsm=v('budgetAsm');masterRows()}
  $('masterSearch').placeholder='Search team'
  $('budgetYear').onchange=$('budgetMonth').onchange=()=>{budgetYear=v('budgetYear');budgetMonth=v('budgetMonth');masterRows()}
 }
 if(i===3){
  const choices=[...new Set([all,...types,...db[3].filter(r=>!r[7]).map(r=>r[3])])]
  $('content').className='skuCatalog'
  $('pageTools').innerHTML=btn('Add SKU','openMaster()').replace('>Add SKU<','>＋ Add SKU<')
  $('content').querySelector('.masterTools').innerHTML='<div class="lookup">'+icon('Search')+'<input type="search" id="masterSearch" aria-label="Search SKU" placeholder="Search SKU or product" oninput="masterRows()"></div>'+select('Type','skuTypeFilter',choices,skuType)+'<button class="secondary" onclick="masterPage(3)">Reset</button><span role="status" class="good" id="masterNotice"></span><b id="masterCount"></b>'
  $('skuTypeFilter').onchange=masterRows
 }
 if([1,3,4].includes(i))$('pageTools').insertAdjacentHTML('afterbegin',btn('Import','masterExcel.open()','secondary')+btn('Export','masterExcel.exportRows()','secondary'))
 if(i===4)addressFilters(scope)
 $('masterSearch').value=query
 masterRows()
}
function resetBudgetFilters(){
 budgetYear=todayISO().slice(0,4)
 budgetMonth=months[Number(todayISO().slice(5,7))-1]
 budgetGsm=budgetRsm=budgetAsm=all
 masterPage(1)
}
function displayRow(i,row){
 if(i===4)return [...addressHierarchy(row[0]),...row]
 if(i===1)return [row[0],row[1],budgetGsmOf(budgetRegion(row[2])),budgetRegion(row[2]),row[2],baht(row[3])]
 if(i===3)return [row[0],row[1],row[3],baht(row[4]),row[5]]
 if(i===5)return [...row.map(date),row[0]>todayISO()?'Upcoming':row[1]<todayISO()?'Closed':'Open']
 return row
}
function masterRows(){
 const i=masterIndex,q=v('masterSearch').toLowerCase()
 const selectedType=i===3?v('skuTypeFilter'):all
 const [gsm,region,team,rep]=i===4?addressScope():[]
 const head=i===4?addressHeaders:i===1?budgetHeaders:i===5?[...fields[i],'Status']:fields[i]
 let count=0,rows=[]
 masterData=[]
 const entries=[...getRows().entries()]
 if(i===5)entries.sort(([,a],[,b])=>b[0].localeCompare(a[0]))
 entries.forEach(([k,row])=>{
  if(i===1&&(row[0]!==budgetYear||row[1]!==budgetMonth))return
  if(i===3&&!skuActive(k))return
  count++
  if(i===1&&budgetGsm!==all&&budgetGsmOf(budgetRegion(row[2]))!==budgetGsm)return
  if(i===1&&budgetAsm!==all&&row[2]!==budgetAsm)return
  if(i===1&&budgetRsm!==all&&budgetRegion(row[2])!==budgetRsm)return
  if(i===4){
   const r=sales.indexOf(row[0])
   if((gsm!==all&&budgetGsmOf(salesRSM[r])!==gsm)||(region!==all&&salesRSM[r]!==region)||(team!==all&&salesASM[r]!==team)||(rep!==all&&row[0]!==rep))return
  }
  if(selectedType!==all&&row[3]!==selectedType)return
  const cells=displayRow(i,row)
  if(![...cells,...(i===3?skuFields(row):row)].join(' ').toLowerCase().includes(q))return
  masterData.push(i===3?skuFields(row):i===4?cells:i===1?[row[0],row[1],budgetGsmOf(budgetRegion(row[2])),budgetRegion(row[2]),row[2],row[3]]:row.slice(0,fields[i].length))
  if(i===1){
   const [year,month,gsmName,regionName,teamName,amount]=cells.map(esc)
   const color=['#6655aa','#13867e','#bc651d','#3875b8'][Object.keys(managers).indexOf(regionName)%4]||'#6655aa'
   rows.push([year,month,gsmName,'<span class="regionLabel" style="--dot:'+color+'">'+regionName+'</span>','<strong>'+teamName+'</strong>',amount,
    '<div class="masterActions">'+btn('Edit','openMaster('+k+')','link')+btn('Delete','openMaster('+k+',true)','link')+'</div>'])
   return
  }
  if(i===3){
   const [code,name,type,price,size]=cells.map(esc)
   const color=({Sampling:'teal',Brochure:'blue',POSM:'amber',Premium:'purple'})[type]||'purple'
   rows.push(['<strong>'+name+'</strong><small>SKU '+code+'</small>','<span class="skuBadge '+color+'">'+type+'</span>',unitPriceLabel(k),price,size,'<div class="masterActions">'+btn('Edit','openMaster('+k+')','link')+btn('Delete','openMaster('+k+',true)','link')+'</div>'])
   return
  }
  rows.push([rows.length+1,'<div class="masterActions">'+btn('Edit','openMaster('+k+')','link')+btn('Delete','openMaster('+k+',true)','link')+'</div>',...cells.map(esc)])
 })
 $('masterCount').textContent=rows.length+' / '+count
 if(i===1){
  $('budgetCaption').textContent='Total budget · '+budgetMonth+' '+budgetYear
  $('budgetSum').textContent=baht(sum(masterData,r=>r[5]))
  $('gsmCount').textContent=new Set(masterData.map(r=>r[2])).size
  $('regionCount').textContent=new Set(masterData.map(r=>r[3])).size
  $('masterCount').textContent=rows.length
  $('masterRows').innerHTML=rows.length?table([...head,'Actions'],rows):'<p class="skuEmpty">ไม่พบงบประมาณตามตัวกรองที่เลือก</p>'
  return
 }
 if(i===3){
  $('masterCount').textContent+=' SKUs'
  $('masterRows').innerHTML=rows.length?table(['Product / SKU','Type','฿ / PCS','฿ / CS','PCS / CS','Actions'],rows):'<p class="skuEmpty">No matching SKUs</p>'
  return
 }
 $('masterRows').innerHTML=table(['#','Action',...head],rows).replace('No matching requests','No matching records')
}
function budgetFormHierarchy(team){
 const asm=$('mf2')
 asm.closest('label').insertAdjacentHTML('beforebegin','<label>GSM<select id="formGsm" required></select></label><label>RSM<select id="formRsm" required></select></label>')
 const gsm=$('formGsm'),rsm=$('formRsm')
 const fill=(field,label,choices,selected)=>{
  field.replaceChildren(new Option('Select '+label,''),...choices.map(n=>new Option(n,n)))
  field.disabled=!choices.length
  field.value=choices.includes(selected)?selected:''
 }
 const region=team?budgetRegion(team):budgetRsm
 const initial=region===all?budgetGsm:budgetGsmOf(region)
 const regions=Object.keys(managers)
 fill(gsm,'GSM',[...new Set(regions.map(budgetGsmOf))],initial)
 function teams(selected){fill(asm,'ASM',managers[rsm.value]||[],selected)}
 function groups(selected,child){
  fill(rsm,'RSM',regions.filter(n=>budgetGsmOf(n)===gsm.value),selected)
  teams(child)
 }
 gsm.onchange=()=>groups()
 rsm.onchange=()=>teams()
 groups(region,team)
}
function openMaster(k=-1,remove=false){
 const i=masterIndex,row=getRows()[k]||(i===1?[budgetYear,budgetMonth,budgetAsm===all?undefined:budgetAsm]:[]),action=remove?'Delete':k<0?'Add':'Edit'
 if(i===3&&k<0&&v('skuTypeFilter')!==all)row[3]=v('skuTypeFilter')
 if(i===4&&k<0&&v('addrSales')!==all)row[0]=v('addrSales')
 const options={
  Year:budgetYears(),Month:months,ASM:i===1?(budgetAsm===all?budgetTeams():[budgetAsm]):asmNames,
  Type:withOriginal(types,row[3]),'CD / Sales':sales.slice(0,activeCount).filter(s=>!db[4].some((a,n)=>a[0]===s&&n!==k))
 }
 const inputs=fields[i].map((label,j)=>{
  const id='mf'+j,value=esc((i===3?skuFields(row):row)[j]??''),choices=options[label]
  let input
  if(choices)input='<select required id="'+id+'"><option value="">Select '+label+'</option>'+choices.map(x=>'<option '+(x===(i===3?skuFields(row):row)[j]?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select>'
  else{
   const type=i===5?'date':i===1&&j===3||i===3&&[3,4].includes(j)?'number':'text'
   input='<input required id="'+id+'" type="'+type+'" value="'+value+'" maxlength="'+(i===4?300:100)+'" '+(type==='number'?(i===3&&j===4?'min="1" step="1" max="99999"':'min="0.01" step="0.01" max="999999999"'):'')+'>'
  }
  return '<label>'+label+input+'</label>'
 }).join('')
 const warning=i===1?'ASM นี้จะไม่มีงบสำหรับส่งคำขอใหม่ในเดือนที่เลือก':i===5?'วันที่นอกรอบที่เหลือจะบันทึกได้เฉพาะ Draft':'รายการนี้จะไม่ปรากฏให้เลือกในคำขอใหม่'
 pop.oncancel=null
 pop.innerHTML='<form id="masterForm"><h2>'+action+' '+masterNames[i]+'</h2>'+(remove?'<p>'+displayRow(i,row).map(esc).join(' · ')+'</p><p>'+warning+'</p>':'<div class="masterInputs">'+inputs+'</div>')+'<p class="bad" role="alert" id="masterError"></p><div class="actions"><button type="button" class="secondary" onclick="pop.close()">Cancel</button><button type="submit" class="'+(remove?'danger':'')+'">'+(remove?'Confirm delete':i===1&&k<0?'Add Budget':'Save')+'</button></div></form>'
 if(i===1&&!remove)budgetFormHierarchy(row[2])
 if(i===4&&!remove){
  $('mf0').closest('label').insertAdjacentHTML('beforebegin',select('GSM','formGsm',[])+select('RSM','formRsm',[])+select('ASM','formAsm',[]))
  const scope=row[0]?[...addressHierarchy(row[0]),row[0]]:addressScope()
  setupAddressSelectors('form','mf0',scope,options['CD / Sales'])
 }
 $('masterError').hidden=true
 $('masterForm').onsubmit=e=>{e.preventDefault();$('masterError').hidden=false;saveMaster(k,remove)}

 if(i===4&&!options['CD / Sales'].length){
  $('masterError').hidden=false
  $('masterError').textContent='ทุก Sales มีร้านค้าแล้ว กรุณาใช้ Edit เพื่อเปลี่ยนร้านค้าหรือที่อยู่'
  $('masterForm').querySelector('[type=submit]').disabled=true
 }
 pop.showModal()
}
function saveMaster(k,remove){
 const i=masterIndex,next=structuredClone(db)
 if(i===5)next[5]=periods().map(row=>[...row])
 const rows=next[i],old=rows[k],fail=m=>$('masterError').textContent=m
 if(localStorage.getItem(masterKey)!==masterRaw)return fail('ข้อมูลมีการเปลี่ยนแปลงในอีกหน้าต่าง กรุณาโหลดหน้าใหม่')
 const row=remove?[]:fields[i].map((_,j)=>v('mf'+j))
 if(!remove){
  if(row.some(x=>!x||/[<>]/.test(x)))return fail('กรุณากรอกทุกช่อง และไม่ใช้เครื่องหมาย < หรือ >')
  const key=r=>JSON.stringify(r.slice(0,i===1?3:1)).toLowerCase()
  if(rows.some((r,n)=>n!==k&&!r[7]&&key(r)===key(row)))return fail(i===1?'มีงบ ASM นี้ในเดือนนี้แล้ว กรุณาใช้ Edit':'มีข้อมูลนี้อยู่แล้ว')
  if(i===1){
   if(!managers[v('formRsm')]?.includes(row[2])||budgetGsmOf(v('formRsm'))!==v('formGsm'))return fail('กรุณาเลือก GSM, RSM และ ASM ให้ตรงกัน')
   row[3]=Number(row[3])
  }

  if(i===5){
   if(row[1]<row[0])return fail('วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่มต้น')
   if(rows.some(([a,b],n)=>n!==k&&row[0]<=b&&a<=row[1]))return fail('วันที่ทับซ้อนกับรอบที่มีอยู่')
  }
 }
 if(i===2&&old){
  const linked=next[3].filter(r=>!r[7]&&r[3]===old[0])
  if(remove&&linked.length)return fail('ยังมี SKU ใช้ Type นี้ กรุณาเปลี่ยน Type ของ SKU ก่อนลบ')
  linked.forEach(r=>r[3]=row[0])
 }
 // Request lines retain their original catalog index, pack size and price.
 if(i===3){
  if(old)old[7]=true
  if(!remove)rows.push(catalogRow(row,old))
 }else if(remove)rows.splice(k,1)
 else if(k<0)rows.push(row)
 else rows[k]=row
 if(i===5)rows.sort((a,b)=>a[0].localeCompare(b[0]))
 const raw=JSON.stringify(next)
 try{localStorage.setItem(masterKey,raw)}catch{return fail('บันทึกไม่ได้ กรุณาตรวจสอบพื้นที่จัดเก็บของเบราว์เซอร์')}
 if(i===1&&!remove){
  budgetYear=row[0];budgetMonth=row[1]
  if(budgetGsm!==all)budgetGsm=v('formGsm')
  if(budgetRsm!==all)budgetRsm=v('formRsm')
  if(budgetAsm!==all)budgetAsm=row[2]
 }
 masterRaw=raw;db=next;applyMaster();pop.close()
 masterPage(i,remove?v('masterSearch'):'',i===3?v('skuTypeFilter'):all,i===4?addressScope():[])
 $('masterNotice').textContent=remove?'ลบข้อมูลแล้ว':'บันทึกแล้ว'
}


