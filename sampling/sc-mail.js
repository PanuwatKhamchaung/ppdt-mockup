const samplingRecipients=(()=>{
 const key='ufsSampling.emailSetup.v1'
 const groups=[['wh','WH'],['service-infinity','Service Infinity']]
 const list=value=>[...new Set(value.split(/[,;]/).map(s=>s.trim()).filter(Boolean))]
 function valid(s){
  const input=document.createElement('input')
  input.type='email';input.value=s
  return s.length<=254&&!/[\r\n]/.test(s)&&input.value===s&&input.validity.valid
 }
 function read(id){
  const defaults={to:[id+'@example.invalid'],cc:[]}
  try{
   const data=JSON.parse(localStorage.getItem(key)||'{}')[id]
   if(data&&data.to.length&&[data.to,data.cc].every(a=>Array.isArray(a)&&a.every(v=>typeof v==='string'&&valid(v))))return data
  }catch{}
  return defaults
 }
 function render(){
  $('content').innerHTML='<form id="routing"><div class="control"><b>BE Final • Email recipients</b><p>แยกผู้รับใบเบิกตามทีม ใส่ได้หลายอีเมลโดยคั่นด้วย , หรือ ;</p><small>บันทึกในเบราว์เซอร์นี้เท่านั้น ใช้ใน Email Preview และไฟล์ .eml ไม่มีการส่งอีเมลจริง</small></div>'+
   groups.map(([id,title])=>{
    const data=read(id)
    return '<h3>'+title+'</h3><div class="filters">'+['to','cc'].map(field=>'<label>'+ (field==='to'?'To *':'Cc (optional)')+'<input type="text" inputmode="email" autocomplete="off" '+(field==='to'?'required ':'')+'id="'+id+'-'+field+'" placeholder="name@example.com" value="'+esc(data[field].join(', '))+'"></label>').join('')+'</div>'
   }).join('')+'<div class="actions"><span id="routeInfo" role="status"></span><button type="reset" class="secondary">Cancel</button><button type="submit">Save</button></div></form>'
  const form=$('routing'),info=$('routeInfo')
  form.oninput=form.onreset=()=>{info.textContent=''}
  form.onsubmit=e=>{
   e.preventDefault()
   const result={}
   info.className='bad'
   for(const [id,title] of groups){
    const to=list(v(id+'-to')),cc=list(v(id+'-cc'))
    for(const [field,emails] of [['to',to],['cc',cc]]){
     if((field==='to'&&!emails.length)||emails.some(a=>!valid(a))){
      info.textContent=title+' • กรุณาตรวจสอบอีเมล '+field.toUpperCase();$(id+'-'+field).focus();return
     }
    }
    result[id]={to,cc:cc.filter(a=>!to.includes(a))}
   }
   try{localStorage.setItem(key,JSON.stringify(result))}catch{info.textContent='บันทึกไม่สำเร็จ กรุณาตรวจสอบสิทธิ์จัดเก็บข้อมูล';return}
   for(const [id] of groups)for(const field of ['to','cc']){
    const el=$(id+'-'+field);el.defaultValue=el.value=result[id][field].join(', ')
   }
   info.className='good';info.textContent='บันทึก Email Setup แล้ว'
  }
 }
 return {read,render}
})()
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
 const messages=x=>['WH','Service Infinity'].map((to,i)=>({
  recipients:samplingRecipients.read(['wh','service-infinity'][i]),to,mailbox:['wh','service-infinity'][i],
  subject:'[UFS Sampling] '+x.id+' - Closed to WH and Service Infinity',
  body:[
   'เรียน '+to,'',
   'Please review and check the attached requisition',
   ...mailDetails(x,['wh','delivery'][i])
  ].join('\n')
 }))
 function emailLayout(x,to,instruction,url,attachmentOnly=false){
  const money=n=>'฿'+Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
  const addr=x.originalAddress||(x.addressChanged?'':x.address)||defaultAddress(x.r,x.customer)
  const fields=[
   ['Request By',x.requesterName||x.actionLog?.find(e=>e.stage==='Draft')?.name||sales[x.r]||x.cd],
   [x.nsm?'NSM':'GSM',x.nsm||x.gsm],['RSM',x.rsm],['ASM',x.asm],['Usertelno',x.usertelno||x.cd||sales[x.r]],
   ['Request No.',x.id],['Item Type',x.type],['Customer',x.customer],
   ['Delivery Address',addr],['Changed Delivery Address',x.addressChanged?x.address:'—'],['Required Date',x.due?date(x.due):'—']
  ]
  const headings=['SKU','Product Name','Item Type','Requested PCS','Delivery PCS','฿ / PCS','฿ / CS','PCS / CS','CS','Amount']
  const keys=Object.keys({...x.requested,...x.stock?.needs,...x.items})
  const cell=(v,i,head=false)=>'<td style="padding:12px 7px;border:0;border-bottom:1px solid #e4e8f1;text-align:'+(i<3?'left':'right')+';font: '+(head||i===9?'bold ':'')+'12px Arial,Tahoma,sans-serif;white-space:'+(i===1||head?'normal':'nowrap')+';color:'+(head?'#88400d':'#203450')+'">'+esc(v)+'</td>'
  const rows=keys.map((k,j)=>{
   const [sku,name,,price]=products[k],pcs=x.items?.[k]??0,cs=pcs/pack[k]
   const delivery=x.stock?.confirmed?.[k]??x.requested?.[k]??pcs
   return '<tr bgcolor="'+(j%2?'#f8f9fc':'#ffffff')+'">'+[sku,name,x.type,x.requested?.[k]??pcs,delivery,money(db[3][k][8]??price),money(price*pack[k]),pack[k],cs,money(pcs*price)].map((v,i)=>cell(v,i)).join('')+'</tr>'
  }).join('')
  const href=url||location.href.split(/[?#]/)[0]+'?request='+encodeURIComponent(x.id)
  const layout='role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;border:0;border-collapse:collapse;table-layout:fixed"'
  const tile=(label,value)=>'<td valign="top" style="background:#f3f3fc;text-align:left;border:0;padding:14px 16px;color:#564e8e;font:12px Arial,sans-serif">'+label+'<div style="font:bold 18px Arial,sans-serif;color:#222e51;margin-top:6px">'+esc(value)+'</div></td>'
  const field=i=>'<div style="margin:7px 0;font-size:13px"><b style="color:#54627c">'+fields[i][0]+' &nbsp;</b> '+esc(fields[i][1]||'—')+'</div>'
  const group=(name,body)=>'<td valign="top" style="background:white;text-align:left;padding:16px;border:1px solid #e4e8f1;color:#23385b"><b style="font-size:15px;color:#393477">'+name+'</b>'+body+'</td>'
  const pieces=x.items?units(x.items):0
  const cases=x.items?caseCount(x.items):0
  const count=Object.values(x.items||{}).filter(n=>n>0).length
  return '<div lang="en" style="background:#fff;font:14px/1.5 Arial,Tahoma,sans-serif;color:#202f4a;text-align:left;white-space:normal">'+
   '<div style="background:#202e50;border-left:5px solid #fb853f;border-radius:10px;padding:17px 20px;color:white"><div style="font:bold 11px Arial;color:#ffbd8e;letter-spacing:1.6px">UFS &nbsp; / &nbsp; SAMPLING</div><div style="font:bold 22px Arial;margin-top:7px">Stock requisition &nbsp;·&nbsp; '+esc(x.id)+'</div></div>'+
   '<div style="padding:17px 2px"><b>Dear '+esc(to)+',</b><div style="margin:6px 0 13px">Please '+(attachmentOnly?'review and check the attached requisition':esc(instruction.replace(/^to /,'')))+'</div>'+
   (attachmentOnly?'':'<a style="display:inline-block;background:#bc460c;border:10px solid #bc460c;border-width:10px 18px;border-radius:8px;font:bold 14px Arial;color:#fff;text-decoration:none" target="_blank" rel="noopener" href="'+esc(href)+'">Open request &nbsp;→</a>')+'</div>'+
   '<table '+layout+'><tr>'+tile('Required date',fields[10][1])+tile('Packed quantity',x.items?pieces+' PCS / '+cases+' CS':'—')+tile('Total request',money(x.value))+'</tr></table>'+
   '<table '+layout+'><tr>'+group('Requester',field(0)+field(4)+field(1)+field(2)+field(3))+group('Delivery details',field(7)+field(8)+(x.addressChanged?'<div style="background:#fff0dc;padding:6px">'+field(9)+'</div>':field(9))+field(6))+'</tr></table>'+
   '<div style="margin:20px 0 10px;font-size:16px"><b>SKU &amp; Quantity</b> &nbsp; <small style="color:#616e83">'+count+' SKU</small></div>'+
   '<div style="overflow-x:auto"><table width="100%" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;table-layout:auto"><tr bgcolor="#ffefdf">'+headings.map((v,i)=>cell(v,i,true)).join('')+'</tr>'+rows+'</table></div>'+
   '<div style="padding:12px 10px;background:#f3f5fa;text-align:right"><b>Total request &nbsp; '+money(x.value)+'</b></div>'+
   '<div style="margin:10px 0;color:#596981;font-size:12px">PCS = pieces &nbsp; · &nbsp; CS = cases. Totals are rounded up to full cases per SKU.</div>'+
   '<div style="padding:12px 15px;border-left:3px solid #f48a46;background:#fff8f1"><b>Remark</b> &nbsp; '+esc(x.remark||'—')+'</div></div>'
 }
 function messageHtml(m,x){
  const action=m.from?'to review the approved request and submit it to BE for final stock review.':{
   wh:'to review the final quantities and prepare the goods for Service Infinity.',
   'service-infinity':'to check the delivery address and coordinate dispatch with WH.'
  }[m.mailbox]
  return emailLayout(x,m.to,action,null,!m.from)
 }
 const wrap=data=>data.match(/.{1,76}/g).join('\r\n')
 const encode=s=>btoa(Array.from(new TextEncoder().encode(s),n=>String.fromCharCode(n)).join(''))
 function eml(m,files,x){
  const boundary='ufs_'+x.id
  return ['X-Unsent: 1',m.from?'From: WL3 <wl3@example.invalid>':'From: UFS Demo <'+(x.scSubmittedAt?'be':'sc')+'@example.invalid>','To: '+(m.from?'SC <sc@example.invalid>':m.recipients.to.join(', ')),...(m.recipients?.cc.length?['Cc: '+m.recipients.cc.join(', ')]:[]),'Subject: '+m.subject,'Date: '+new Date(x.sentAt).toUTCString(),'MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'+boundary+'"','','--'+boundary,'Content-Type: multipart/alternative; boundary="alt_'+boundary+'"','','--alt_'+boundary,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(encode(m.body)),'--alt_'+boundary,'Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(encode(messageHtml(m,x))),'--alt_'+boundary+'--',...files.flatMap(f=>['--'+boundary,'Content-Type: '+f.mime,'Content-Disposition: attachment; filename="'+f.name+'"','Content-Transfer-Encoding: base64','',wrap(f.data)]),'--'+boundary+'--',''].join('\r\n')
 }
 function download(name,blob){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 function showApproval(record){
  const x=record.wl3Mail
  const mail={to:'SC',from:'WL3',subject:'[UFS Sampling] '+x.id+' - Waiting SC (WL3 approved)',body:[
   'เรียนทีม SC','','WL3 อนุมัติแล้ว กรุณาตรวจที่อยู่และจำนวนในใบเบิกแนบ จากนั้นเปิด Request Status → Review และกด Submit เพื่อส่งให้ BE ตรวจสต็อกรอบสุดท้าย',...mailDetails(x,'sc')
  ].join('\n')}
  show(x,[mail],files,'WL3 → SC')
 }
 function show(x,mailList=messages(x),makeFiles=files,title=(x.scSubmittedAt?'BE':'SC')+' → WH, Service Infinity'){
  pop.style.width='1180px';pop.addEventListener('close',()=>{pop.style.width=''},{once:true})
  pop.oncancel=null
  pop.innerHTML='<div class="row"><h2>'+title+' • Email preview</h2><button class="right black" onclick="pop.close()">Close</button></div><p class="wait">จำลองการส่งเท่านั้น • ยังไม่ได้ส่งอีเมลจริง</p><p>'+esc(x.id)+' • '+new Date(x.sentAt).toLocaleString('th-TH')+'</p><h3>เอกสารแนบ • ใบขอเบิกสินค้า (PDF)</h3><div class="row" id="attachments">Preparing files…</div>'+mailList.map((m,i)=>'<details '+(i===0?'open':'')+'><summary>'+ (i+1)+'. '+esc(m.to)+'</summary>'+(m.recipients?'<p style="overflow-wrap:anywhere"><b>To</b> '+esc(m.recipients.to.join(', '))+(m.recipients.cc.length?'<br><b>Cc</b> '+esc(m.recipients.cc.join(', ')):'')+'</p>':'')+'<b>'+esc(m.subject)+'</b>'+messageHtml(m,x)+'<button class="secondary" disabled>Download email (.eml)</button></details>').join('')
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

