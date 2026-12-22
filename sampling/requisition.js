function currentRequisition(){
 const x={...form}
 if(current===3){x.items=fullCases(basket);x.state='Draft'}else if(!viewing){
  if(!syncQty())return
  Object.assign(x,{items:fullCases(basket),customer:v('customer'),address:v('address'),due:v('due'),asm:v('asm'),r:sales.indexOf(v('rep')),requestType:v('type'),type:v('itemType'),remark:v('remark'),state:'Draft'})
 }else if(scReview()&&($('cart')||$('scTotal'))){
  if($('cart')?!syncQty():!updateSC(true))return
  x.items=fullCases(basket)
 }else if(viewing==='review'&&x.state==='Waiting BE'){
  const stock=checkStock()
  if(!stock.valid)return alert('กรุณาตรวจสอบจำนวนสินค้า')
  x.items=stock.delivery
 }
 if(!viewing&&(!x.items||!units(x.items)))return alert('ไม่มีรายการสินค้าให้พิมพ์ กรุณาเพิ่ม SKU และจำนวนก่อน')
 return x
}
function requisitionPreview(){
 const x=currentRequisition()
 if(!x)return
 const frame=document.createElement('iframe')
 frame.title='ใบขอเบิกสินค้า'
 frame.style='width:100%;height:70vh;border:1px solid #ddd;background:white'
 pop.oncancel=null
 pop.innerHTML='<div class="row" style="margin-bottom:12px"><b>ใบขอเบิกสินค้า</b><button class="right" id="printFOC" disabled>พิมพ์ / Save PDF</button><button class="secondary" onclick="pop.close()">ปิด</button></div>'
 pop.style.width='920px'
 pop.addEventListener('close',()=>{pop.style.width='';frame.remove()},{once:true})
 frame.onload=()=>{$('printFOC').disabled=false}
 frame.srcdoc=requisitionHTML(x)
 pop.append(frame)
 $('printFOC').onclick=()=>{frame.contentWindow.focus();frame.contentWindow.print()}
 pop.showModal()
}
function requisitionHTML(x){
 const money=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
 const field=z=>esc(z&&z!==all?z:'–')
 const items=Object.entries(x.items||{}).filter(([,n])=>n>0)
 const rows=items.map(([k,n])=>{
  const [code,name,,price]=products[k]
  return `<tr><td>${esc(code)}</td><td>${esc(name)}</td><td>${pack[k]}</td><td>${n%pack[k]?n+' PCS':n/pack[k]}</td><td>${money(price*pack[k])}</td><td>${money(n*price)}</td></tr>`
 })
 const summaryOnly=!x.items
 if(summaryOnly)rows.push('<tr><td colspan="6">ไม่มีรายละเอียด SKU ในคำขอเดิม • '+field(x.detail)+'</td></tr>')
 const whole=!summaryOnly&&items.every(([k,n])=>!(n%pack[k]))
 const signature=(name,cls='')=>'<div class="'+cls+'">'+name+'<span></span></div>'
 return `<!doctype html><html lang="th"><meta charset="utf-8"><title>Stock Requisition ${field(x.id)}</title>
 <style>
 @page{size:A4 portrait;margin:11mm 12mm}
 *{box-sizing:border-box}body{font:10pt/1.38 Tahoma,Arial,sans-serif;color:#171717;margin:0;overflow-wrap:anywhere}
 @media screen{body{max-width:210mm;padding:8mm;margin:auto}}
 h1{font-size:17pt;text-align:center;margin:0}h2{font:700 10pt Arial;text-align:center;letter-spacing:1px;margin:1mm 0 4mm}
 .row,.sign{display:grid;grid-template-columns:1fr 1fr;gap:1.5mm 6mm;margin:2mm 0}
 .wide{grid-column:1/-1}section{border-block:1.5px solid;padding:1mm 0}
 table{border-collapse:collapse;width:100%;table-layout:fixed;font-size:9pt;margin:4mm 0 3mm}
 th,td{border:1px solid #333;padding:1mm;text-align:center}th{font-size:8.5pt;background:#eee;print-color-adjust:exact}
 td:nth-child(2){text-align:left}td:nth-child(n+5),td:last-child{text-align:right}tr,.bottom,.row,section{break-inside:avoid}
 .total{font-weight:bold;border-top:2px solid}small{font-size:8pt}
 .charges{display:grid;grid-template-columns:1fr 1fr;border:1px solid;margin:4mm 0;font-size:9pt;line-height:1.7}
 .charges div{padding:2mm}.charges div+div{border-left:1px solid}
 .charges{line-height:1.38;margin:2mm 0}
 .sign{display:block;font:700 7.6pt Arial,Tahoma,sans-serif}
 .sign article{display:grid;grid-template-columns:32% 30% 15% 17%;gap:2%;align-items:end;min-height:7mm}
 .sign div{display:flex;align-items:end;gap:1mm}
 .sign span{flex:1;border-bottom:1px dotted;height:5mm}
 .sign .approval{grid-template-columns:33mm 5mm 49mm 62mm}
 .approval b{text-align:right}.approval i{border:1px solid;height:3.6mm;margin-bottom:.4mm}
 .sign .receipt{grid-template-columns:38% 26% 32%}
 .sign .finance{grid-template-columns:52% 46%}
 .sign .verify{margin:2mm auto 3mm;width:82%}
 .notice,.wht{font:700 8pt/1.38 Tahoma,Arial,sans-serif;print-color-adjust:exact;-webkit-print-color-adjust:exact}
 .notice{color:#bd1212}.wht{background:#fff900;color:#0029ab;padding:1.5mm 2mm}
 footer{margin-top:2mm;border-top:1px solid;padding-top:1mm;font-size:8pt}
 </style>
 <h1>ใบขอเบิกสินค้า</h1><h2>STOCK REQUISITION</h2>
 <div class="row"><div><b>Date</b>　${date(x.day||todayISO())}</div><div><b>Number</b>　${field(x.id||'Draft')}</div><div><b>Unilever Food Solutions</b> · ${field(x.type)}</div><div><b>Status</b>　${field(x.state)}</div></div>
 <section><div class="row"><div><b>ผู้ขอเบิก</b>　${field(sales[x.r]||x.cd)}</div><div><b>ASM</b>　${field(x.asm)} · ${field(requestType(x))}</div><div><b>ลูกค้า</b>　${field(x.customer)}</div><div><b>วันที่ต้องการรับสินค้า</b>　${date(x.due)}</div><div class="wide"><b>ที่อยู่จัดส่ง</b>　${field(x.address||defaultAddress(x.r,x.customer))}</div></div></section>
 <table><colgroup>${[14,32,12,11,14,17].map(w=>'<col style="width:'+w+'%">').join('')}</colgroup>
 <thead><tr><th>Material Code<br>รหัสสินค้า</th><th>Particular<br>รายการสินค้า</th><th>Packing<br>PCS / CS</th><th>Quantity<br>จำนวนลัง</th><th>Unit price<br>บาท / ลัง</th><th>Total amount<br>จำนวนเงิน</th></tr></thead>
 <tbody>${rows.join('')}${Array(Math.max(0,5-rows.length)).fill('<tr>'+('<td>&nbsp;</td>'.repeat(6))+'</tr>').join('')}
 <tr class="total"><td colspan="3">${summaryOnly?'ยอดตามคำขอ':'รวม '+units(x.items)+' ชิ้น'}</td><td>${whole?caseCount(x.items):'–'}</td><td>THB</td><td>${money(summaryOnly?x.value||0:total(x.items))}</td></tr></tbody></table>
 <div><b>รายละเอียดงาน / วัตถุประสงค์</b>　${field(x.remark)}</div>
 <div class="bottom"><div class="charges"><div><b>1) CHARGE TO INDIRECTS</b><br>Movement Type __________________<br>Cost Center _____________________<br>G/L account _____________________<br>Reason Code ___________________</div>
 <div><b>2) CHARGE TO BMI</b><br>Movement Type __________________<br>Internal Order ___________________<br>G/L account _____________________<br>Reason Code ___________________</div></div>
 <div class="sign">
 ${['REQUESTED BY','CHECKED BY'].map(role=>'<article>'+[role,'Full Name','Tel.','Dept.'].map(s=>signature(s)).join('')+'</article>').join('')}
 ${['APPROVED BY　WL1C','WL2','WL3','VP/ Chairman'].map(role=>'<article class="approval"><b>'+role+'</b><i></i>'+signature('')+signature('Full Name')+'</article>').join('')}
 <article class="receipt">${signature('RECEIVED BY')}${signature('Date received')}${signature('Full Name')}</article>
 <article class="finance"><b class="notice">หากมีผู้รับมากกว่า 1 คน กรุณาทำใบแนบเพื่อเซ็นรับของ</b>${signature('FINANCE SIGNED')}</article>
 ${signature('VERIFIED STOCK / AUTHORIZATION','verify')}
 </div>
 <div class="wht">เอกสารตัวอย่างสำหรับทดสอบเท่านั้น • ข้อมูลสินค้าและราคาเป็นข้อมูลสมมติ</div><footer>UFS · Sampling (Pilot Run)　 |　 ${field(x.id||'Draft')}　 |　 ${x.state==='Complete'?'Complete':'เอกสารตัวอย่าง • ยังไม่เสร็จสิ้นกระบวนการ'}</footer></div></html>`
}
async function requisitionPDF(x){
 const frame=document.createElement('iframe')
 try{
  const width=703
  frame.style.cssText='position:fixed;left:-3000px;top:0;width:703px;height:1px;border:0;visibility:hidden'
  const loaded=new Promise(resolve=>frame.onload=resolve)
  frame.srcdoc=requisitionHTML(x).replace('</style>','html{overflow:hidden}body{padding:0;width:703px;display:flow-root;visibility:visible}</style>')
  document.body.append(frame)
  await loaded
  const doc=frame.contentDocument
  await doc.fonts.ready
  const height=Math.ceil(doc.body.getBoundingClientRect().height)+4
  const breaks=[...doc.querySelectorAll('tbody tr,.bottom,footer')].map(el=>Math.floor(el.getBoundingClientRect().top))
  const xml=new XMLSerializer().serializeToString(doc.documentElement)
  const pdf=await PDFLib.PDFDocument.create()
  pdf.setTitle('Stock Requisition '+(x.id||'Draft'))
  for(let top=0;top<height;){
   let end=height
   if(height-top>1120)end=breaks.filter(y=>y>top+200&&y<=top+1030).at(-1)||Math.min(height,top+1030)
   const h=end-top
   const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width*3+'" height="'+h*3+'" viewBox="0 0 '+width+' '+h+'"><foreignObject x="0" y="'+(-top)+'" width="'+width+'" height="'+height+'">'+xml+'</foreignObject></svg>'
   const img=new Image()
   img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
   await img.decode()
   const c=document.createElement('canvas')
   c.width=width*3;c.height=h*3
   const ctx=c.getContext('2d')
   ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0)
   const pic=await pdf.embedPng(c.toDataURL('image/png'))
   const page=pdf.addPage([595.28,841.89]),scale=Math.min(527/width,780/h)
   page.drawImage(pic,{x:(595.28-width*scale)/2,y:811-h*scale,width:width*scale,height:h*scale})
   top=end
  }
  return await pdf.saveAsBase64()
 }finally{frame.remove()}
}
async function downloadRequisition(button){
 const x=currentRequisition()
 if(!x)return
 button.disabled=true
 const original=button.textContent
 button.textContent='กำลังสร้าง PDF…'
 try{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(await requisitionPDF(x)),c=>c.charCodeAt(0))],{type:'application/pdf'}))
  a.download=(x.id||'Draft')+'_Stock_Requisition.pdf'
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }catch(e){console.error(e);alert('สร้าง PDF ไม่สำเร็จ กรุณาใช้ปุ่มพิมพ์ใบขอเบิกสินค้า แล้วเลือก Save PDF')}
 finally{button.disabled=false;button.textContent=original}
}
