// Local-only SC outbox. No external mail transport.
const scMail=(()=>{
 async function files(x){return [{name:x.id+'_Stock_Requisition.pdf',mime:'application/pdf',data:await requisitionPDF(x)}]}
 function mailDetails(x,mode){
  const sc=mode==='sc'
  const prev=sc?x.requested:x.wl3Mail?.items
  const changed=prev&&x.items?Object.keys({...prev,...x.items}).filter(k=>(prev[k]||0)!==(x.items[k]||0)):[]
  const qty=x.items?units(x.items)+' PCS ('+caseCount(x.items)+' CS)':x.detail||'–'
  return [
   '', 'คำขอ '+x.id+' • '+(x.type||'Sampling')+' • '+(sc?'รอ SC ตรวจสอบ':'ยืนยันยอดจัดส่งแล้ว'),
   'ผู้ขอ '+(x.cd||sales[x.r]||requestType(x))+' | ทีม '+(x.asm||'–'),
   'ลูกค้า '+(x.customer||'–')+' | ต้องการรับ '+(x.due?date(x.due):'–'),
   ...(mode==='delivery'||sc?['ที่อยู่จัดส่ง '+(x.address||defaultAddress(x.r,x.customer)||'–')]:[]),
   ...(x.remark&&mode!=='delivery'?['วัตถุประสงค์ '+x.remark]:[]),
   (sc?'ยอดอนุมัติ ':'ยอดจัดส่ง ')+qty+' • '+baht(x.value),
   ...(changed.length&&mode!=='delivery'?[sc?'จำนวนที่ต่างจากยอดขอ (รวมการปัดเต็มลัง)':'จำนวนที่เปลี่ยนจากยอดอนุมัติ WL3',
    ...changed.slice(0,3).map(k=>'• '+products[k][0]+'  '+(prev[k]||0)+' → '+(x.items[k]||0)+' PCS'),
    ...(changed.length>3?['อีก '+(changed.length-3)+' รายการ ดูในใบเบิกแนบ']:[])]:[]),
   '', 'เอกสารแนบ '+x.id+'_Stock_Requisition.pdf',
   'ขอบคุณครับ','UFS Sampling'
  ]
 }
 const messages=x=>['Receiver','Service Infinity',requestType(x)+' • '+(x.cd||sales[x.r]||'–')].map((to,i)=>({
  to,mailbox:['receiver','service-infinity','cd'][i],
  subject:'[UFS] '+x.id+' | '+['Prepare stock','Arrange delivery','Final quantity confirmed'][i],
  body:[
   'เรียน '+to,'',
   ['กรุณาเตรียมสินค้าตามใบเบิกแนบและส่งมอบให้ Service Infinity หากจำนวนไม่ครบ โปรดแจ้ง BE ก่อนส่งมอบ',
    'กรุณาประสาน Receiver และยืนยันวันส่งกับผู้ขอ และเก็บหลักฐานเมื่อลูกค้ารับสินค้า',
    'BE ยืนยันยอดสุดท้ายแล้ว กรุณาตรวจจำนวนและแจ้งลูกค้าหากมีการเปลี่ยนแปลง'][i],
   ...mailDetails(x,['receiver','delivery','requester'][i])
  ].join('\n')
 }))
 const wrap=data=>data.match(/.{1,76}/g).join('\r\n')
 const encode=s=>btoa(Array.from(new TextEncoder().encode(s),n=>String.fromCharCode(n)).join(''))
 function eml(m,files,x){
  const boundary='ufs_'+x.id
  return ['X-Unsent: 1',m.from?'From: WL3 <wl3@example.invalid>':'From: UFS Demo <'+(x.scSubmittedAt?'be':'sc')+'@example.invalid>','To: =?UTF-8?B?'+encode(m.to.replace(' • ',' - '))+'?= '+(m.from?'<sc@example.invalid>':'<'+m.mailbox+'@example.invalid>'),'Subject: '+m.subject,'Date: '+new Date(x.sentAt).toUTCString(),'MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'+boundary+'"','','--'+boundary,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(encode(m.body)),...files.flatMap(f=>['--'+boundary,'Content-Type: '+f.mime,'Content-Disposition: attachment; filename="'+f.name+'"','Content-Transfer-Encoding: base64','',wrap(f.data)]),'--'+boundary+'--',''].join('\r\n')
 }
 function download(name,blob){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 function showApproval(record){
  const x=record.wl3Mail
  const mail={to:'SC',from:'WL3',subject:'[UFS] '+x.id+' | WL3 approved',body:[
   'เรียนทีม SC','','WL3 อนุมัติแล้ว กรุณาตรวจที่อยู่และจำนวนในใบเบิกแนบ จากนั้นเปิด Request Status → Review และกด Submit เพื่อส่งให้ BE ตรวจสต็อกรอบสุดท้าย',...mailDetails(x,'sc')
  ].join('\n')}
  show(x,[mail],files,'WL3 → SC')
 }
 function show(x,mailList=messages(x),makeFiles=files,title=(x.scSubmittedAt?'BE':'SC')+' → Receiver, Service Infinity, CD'){
  pop.oncancel=null
  pop.innerHTML='<div class="row"><h2>'+title+' • Email preview</h2><button class="right black" onclick="pop.close()">Close</button></div><p class="wait">จำลองการส่งเท่านั้น • ยังไม่ได้ส่งอีเมลจริง</p><p>'+esc(x.id)+' • '+new Date(x.sentAt).toLocaleString('th-TH')+'</p><h3>เอกสารแนบ • ใบขอเบิกสินค้า (PDF)</h3><div class="row" id="attachments">Preparing files…</div>'+mailList.map((m,i)=>'<details '+(i===0?'open':'')+'><summary>'+ (i+1)+'. '+esc(m.to)+'</summary><b>'+esc(m.subject)+'</b><p style="white-space:pre-line">'+esc(m.body)+'</p><button class="secondary" disabled>Download email (.eml)</button></details>').join('')
  pop.showModal()
  const container=$('attachments'),buttons=pop.querySelectorAll('details button')
  makeFiles(x).then(attachments=>{
   container.replaceChildren()
   attachments.forEach(f=>{
    const b=document.createElement('button');b.className='link';b.textContent=f.name
    b.onclick=()=>download(f.name,new Blob([Uint8Array.from(atob(f.data),c=>c.charCodeAt(0))],{type:f.mime}))
    container.append(b)
   })
   buttons.forEach((b,i)=>{b.disabled=false;b.onclick=()=>download(x.id+(mailList[i].from?'_WL3_SC':(x.scSubmittedAt?'_BE_':'_SC_')+mailList[i].mailbox)+'.eml',new Blob([eml(mailList[i],attachments,x)],{type:'message/rfc822'}))})
  }).catch(err=>{container.textContent='สร้างไฟล์ไม่สำเร็จ กรุณาเปิด Email preview อีกครั้ง';console.error(err)})
 }
 return {show,showApproval}
})()

