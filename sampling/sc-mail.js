// Local-only SC outbox. No external mail transport.
const scMail=(()=>{
 async function files(x){return [{name:x.id+'_Stock_Requisition.pdf',mime:'application/pdf',data:await requisitionPDF(x)}]}
 function mailDetails(x,mode){
  const keys=Object.keys({...x.requested,...x.stock?.needs,...x.items})
  const rows=keys.map(k=>{
   const n=x.items?.[k]??0,req=x.requested?.[k]??x.stock?.needs?.[k]??'–'
   const [code,name,,price]=products[k]
   return code+' • '+name+'\nขอ '+req+' PCS | '+(mode==='sc'?'อนุมัติ':'จัดส่ง')+' '+n+' PCS ('+n/pack[k]+' CS × '+pack[k]+' PCS) | '+baht(price*n)
  })
  const prev=x.wl3Mail?.items
  const diff=prev?keys.filter(k=>(prev[k]||0)!==(x.items?.[k]||0)).map(k=>products[k][0]+' จาก '+(prev[k]||0)+' เป็น '+(x.items?.[k]||0)+' PCS'):[]
  const summary=x.items?units(x.items)+' PCS ('+caseCount(x.items)+' CS)':x.detail
  return [
   '', 'เลขที่คำขอ '+x.id+' • '+(mode==='sc'?'รอ SC ตรวจสอบ':'ปิดคำขอแล้ว'),
   'ประเภทคำขอ '+requestType(x)+' | ประเภทสินค้า '+(x.type||'–'),
   'CD / Sales '+(x.cd||sales[x.r]||'–')+' | ทีม '+(x.asm||'–'),
   'วันที่ขอ '+(x.day?date(x.day):'–')+' | วันที่ต้องการรับสินค้า '+(x.due?date(x.due):'–'),
   'ลูกค้า '+(x.customer||'–'),'ที่อยู่จัดส่ง '+(x.address||defaultAddress(x.r,x.customer)||'–'),
   'วัตถุประสงค์ '+(x.remark||'–'),'',
   mode==='sc'?'รายการที่ WL3 อนุมัติ • รอ BE ตรวจสอบรอบสุดท้าย':'รายการจัดส่งที่ยืนยันแล้ว',
   ...rows,'รวม '+(summary||'–')+' • '+baht(x.value),
   ...(diff.length?['','ยอดจัดส่งที่เปลี่ยนจากใบอนุมัติ WL3',...diff]:[]),
   '', 'เอกสารแนบ '+x.id+'_Stock_Requisition.pdf',
   mode==='sc'?'เปิด Sampling → Request Status → ค้นหา '+x.id+' → Review → Submit เพื่อส่งให้ BE ตรวจสอบรอบสุดท้าย':'หากพบข้อมูลไม่ตรง กรุณาแจ้งทีม BE พร้อมเลขที่คำขอและรหัส SKU ก่อนดำเนินการ',
   '', 'ขอบคุณครับ','UFS Sampling'
  ]
 }
 const messages=x=>['Receiver','Service Infinity',requestType(x)+' • '+(x.cd||sales[x.r]||'–')].map((to,i)=>({
  to,mailbox:['receiver','service-infinity','cd'][i],
  subject:'[UFS] '+x.id+' / '+(x.scSubmittedAt?'BE final review completed':'SC submitted')+' - '+['Stock Requisition','Delivery coordination','Request confirmation'][i],
  body:[
   'เรียน '+to,'',
   (x.scSubmittedAt?'BE':'SC')+' ยืนยันรายการสินค้าสำหรับคำขอ '+x.id+' แล้ว',
   ['กรุณาจัดสินค้าตามจำนวนจัดส่งในใบเบิก ตรวจรหัสสินค้าและจำนวนลังให้ตรงกันก่อนส่งมอบให้ Service Infinity หากสินค้าไม่ครบ โปรดแจ้ง BE ก่อนส่งมอบ',
    'กรุณาตรวจสอบสถานที่และวันที่ต้องการรับสินค้า ประสานเวลารับของกับ Receiver และแจ้งกำหนดส่งให้ผู้ขอทราบ เมื่อส่งสำเร็จกรุณาเก็บหลักฐานการรับสินค้า',
    'กรุณาตรวจยอดจัดส่งสุดท้ายเทียบกับจำนวนที่ขอ และแจ้งลูกค้าหากจำนวนเปลี่ยนแปลง สถานะ Complete หมายถึงปิดขั้นตอนคำขอ ยังไม่ใช่การยืนยันว่าลูกค้าได้รับสินค้าแล้ว'][i],
   ...mailDetails(x,'final')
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
  const mail={to:'SC',from:'WL3',subject:'[UFS] '+x.id+' / WL3 approved - Stock Requisition',body:[
   'เรียนทีม SC','','WL3 อนุมัติคำขอ '+x.id+' แล้ว กรุณาตรวจสอบลูกค้า ที่อยู่ วันที่ต้องการรับ และจำนวนสินค้าในใบเบิกที่แนบมา หากข้อมูลไม่ตรง กรุณาแจ้งผู้ขอก่อนดำเนินการ','ขั้น SC ตรวจสอบได้อย่างเดียว การปรับ Delivery PCS เป็นหน้าที่ของ BE รอบสุดท้าย',...mailDetails(x,'sc')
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

