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
 function emailLayout(x,to,instruction,url){
  const money=n=>'฿'+Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
  const addr=x.originalAddress||(x.addressChanged?'':x.address)||defaultAddress(x.r,x.customer)
  const fields=[
   ['Request By',x.requesterName||x.actionLog?.find(e=>e.stage==='Draft')?.name||sales[x.r]||x.cd],
   [x.nsm?'NSM':'GSM',x.nsm||x.gsm],['RSM',x.rsm],['ASM',x.asm],['Usertelno',x.usertelno||x.cd||sales[x.r]],
   ['Request No.',x.id],['Item Type',x.type],['Customer',x.customer],
   ['Delivery Address',addr],['Changed Delivery Address',x.addressChanged?x.address:'—'],['Required Date',x.due?date(x.due):'—']
  ]
  const headings=['SKU','Product Name','Item Type','Requester PCS','Delivery PCS','฿ / PCS','฿ / CS','PCS / CS','CS','ยอดรวม (฿)']
  const keys=Object.keys({...x.requested,...x.stock?.needs,...x.items})
  const cell=(v,i,head=false)=>'<td style="padding:10px 8px;border:0;border-bottom:1px solid #e4e8f1;text-align:'+(i<3?'left':'right')+';font: '+(head||i===9?'bold ':'')+'11px Arial,Tahoma,sans-serif;white-space:'+(i===1?'normal':'nowrap')+';color:'+(head?'#88400d':'#203450')+'">'+esc(v)+'</td>'
  const rows=keys.map((k,j)=>{
   const [sku,name,,price]=products[k],pcs=x.items?.[k]??0,cs=pcs/pack[k]
   const delivery=x.stock?.confirmed?.[k]??x.requested?.[k]??pcs
   return '<tr bgcolor="'+(j%2?'#f8f9fc':'#ffffff')+'">'+[sku,name,x.type,x.requested?.[k]??pcs,delivery,money(db[3][k][8]??price),money(price*pack[k]),pack[k],cs,money(pcs*price)].map((v,i)=>cell(v,i)).join('')+'</tr>'
  }).join('')
  const href=url||location.href.split(/[?#]/)[0]+'?request='+encodeURIComponent(x.id)
  return '<div lang="en" style="background:white;padding:12px 4px;font:14px/1.45 Tahoma,Arial,sans-serif;color:#101828;text-align:left;white-space:normal">'+
   '<div>Dear : '+esc(to)+'</div><div style="margin:18px 0 24px 22px;color:#001cd4">'+
   '<p style="margin:0 0 18px;color:#065cd6">Please <a style="display:inline;padding:0;color:#005bc4;text-decoration:underline;font-weight:bold" target="_blank" rel="noopener" href="'+esc(href)+'">Click here</a> '+esc(instruction)+'</p>'+
   fields.map(([label,value])=>'<div style="margin-bottom:9px"><b>'+label+' : </b>'+esc(value||'—')+'</div>').join('')+'</div>'+
   '<div style="background:#f3f5f9;padding:12px;color:#213550;font:12px Arial,Tahoma,sans-serif"><b>Select SKU &amp; Quantity</b>'+
   '<div style="overflow-x:auto;margin:10px 0;border-radius:10px"><table width="100%" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse"><tr bgcolor="#fff0df">'+headings.map((v,i)=>cell(v,i,true)).join('')+'</tr>'+rows+'</table></div>'+
   '<div style="text-align:right"><b style="float:left">'+(x.items?units(x.items)+' units':esc(x.detail))+'</b><b>Total Request &nbsp; '+money(x.value)+'</b></div></div>'+
   '<div style="margin:22px 10px;color:#13489b"><b>Remark:</b> '+esc(x.remark||'—')+'</div></div>'
 }
 function messageHtml(m,x){
  const action=m.from?'to review the approved request and submit it to BE for final stock review.':{
   receiver:'to review the final quantities and prepare the goods for Service Infinity.',
   'service-infinity':'to check the delivery address and coordinate dispatch with the receiver.',
   cd:'to review the confirmed quantities and inform the customer of any changes.'
  }[m.mailbox]
  return emailLayout(x,m.to,action)
 }
 const wrap=data=>data.match(/.{1,76}/g).join('\r\n')
 const encode=s=>btoa(Array.from(new TextEncoder().encode(s),n=>String.fromCharCode(n)).join(''))
 function eml(m,files,x){
  const boundary='ufs_'+x.id
  return ['X-Unsent: 1',m.from?'From: WL3 <wl3@example.invalid>':'From: UFS Demo <'+(x.scSubmittedAt?'be':'sc')+'@example.invalid>','To: =?UTF-8?B?'+encode(m.to.replace(' • ',' - '))+'?= '+(m.from?'<sc@example.invalid>':'<'+m.mailbox+'@example.invalid>'),'Subject: '+m.subject,'Date: '+new Date(x.sentAt).toUTCString(),'MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'+boundary+'"','','--'+boundary,'Content-Type: multipart/alternative; boundary="alt_'+boundary+'"','','--alt_'+boundary,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(encode(m.body)),'--alt_'+boundary,'Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(encode(messageHtml(m,x))),'--alt_'+boundary+'--',...files.flatMap(f=>['--'+boundary,'Content-Type: '+f.mime,'Content-Disposition: attachment; filename="'+f.name+'"','Content-Transfer-Encoding: base64','',wrap(f.data)]),'--'+boundary+'--',''].join('\r\n')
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
  pop.style.width='1180px';pop.addEventListener('close',()=>{pop.style.width=''},{once:true})
  pop.oncancel=null
  pop.innerHTML='<div class="row"><h2>'+title+' • Email preview</h2><button class="right black" onclick="pop.close()">Close</button></div><p class="wait">จำลองการส่งเท่านั้น • ยังไม่ได้ส่งอีเมลจริง</p><p>'+esc(x.id)+' • '+new Date(x.sentAt).toLocaleString('th-TH')+'</p><h3>เอกสารแนบ • ใบขอเบิกสินค้า (PDF)</h3><div class="row" id="attachments">Preparing files…</div>'+mailList.map((m,i)=>'<details '+(i===0?'open':'')+'><summary>'+ (i+1)+'. '+esc(m.to)+'</summary><b>'+esc(m.subject)+'</b>'+messageHtml(m,x)+'<button class="secondary" disabled>Download email (.eml)</button></details>').join('')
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
 return {show,showApproval,emailLayout}
})()

