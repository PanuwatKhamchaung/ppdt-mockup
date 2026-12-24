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
 pop.innerHTML='<div class="row" style="margin-bottom:12px"><b>ใบขอเบิกสินค้า · A4 แนวตั้ง</b><button class="right" id="printFOC" disabled>พิมพ์ A4 / Save PDF</button><button class="secondary" onclick="pop.close()">ปิด</button></div>'
 pop.style.width='920px'
 pop.addEventListener('close',()=>{pop.style.width='';frame.remove()},{once:true})
 frame.onload=()=>{$('printFOC').disabled=false}
 frame.srcdoc=requisitionHTML(x)
 pop.append(frame)
 $('printFOC').onclick=()=>{frame.contentWindow.focus();frame.contentWindow.print()}
 pop.showModal()
}
// Coordinates follow the first page of the FOC stock requisition.
function drawFOC(x,send){
 const lines=Object.entries(x.items||{}).filter(([,n])=>n>0)
 const pages=Math.max(1,Math.ceil(lines.length/10))
 const money=n=>Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
 for(let p=0;p<pages;p++){
  const canvas=document.createElement('canvas')
  canvas.width=770*4;canvas.height=1090*4
  const c=canvas.getContext('2d')
  c.scale(4,4);c.fillStyle='white';c.fillRect(0,0,770,1090)
  c.translate(385,465);c.scale(1.12,1.12);c.translate(-398,-430)
  c.lineWidth=.58;c.textBaseline='middle'
  function txt(s,a,b,w,size=6,bold=true,align='left',color='black'){
   c.fillStyle=color;c.textAlign=align;c.font=(bold?'700 ':'')+size+'px Arial,Tahoma,sans-serif'
   c.fillText(String(s??''),a,b,w)
  }
  function line(a,b,end,y=b,dots=false){
   c.setLineDash(dots?[.8,1]:[]);c.beginPath();c.moveTo(a,b);c.lineTo(end,y);c.stroke();c.setLineDash([])
  }
  function box(a,b,w,h,fill){
   if(fill){c.fillStyle=fill;c.fillRect(a,b,w,h)}
   c.strokeRect(a,b,w,h)
  }
  const mid=(s,a,b,w,size)=>txt(s,a,b,w,size,true,'center')
  const right=(s,a,b,w,bold=false)=>txt(s,a,b,w,6.4,bold,'right')
  txt('ใบขอเบิกสินค้า',398,98,270,11,true,'center')
  mid('(STOCK REQUISITION)',398,111,250,9)
  txt('Date',90,120,25);txt(date(x.day||todayISO()),115,120,90,6,false)
  txt('Number',565,136,40);line(607,140,708);mid(x.id||'Draft',657,136,98,7)
  for(const [a,b,label] of [[124,133,'UTT'],[220,132,'ULT'],[124,148,'HPC'],[220,148,'Foods&IC'],[305,148,'Foodsolutions'],[429,148,'Unilever-Network']]){
   const on=['UTT','Foodsolutions'].includes(label)
   box(a,b,11,8,on?'yellow':null);if(on)mid('x',a+5.5,b+4,9,6)
   txt(label,a+13,b+4,83,6.5)
  }
  const cols=[88,232,518,563,606,654,708]
  cols.forEach(a=>line(a,165,a,283))
  line(88,165,708)
  ;[['Material Code','รหัสสินค้า'],['Particular','รายละเอียด'],['Packing','หน่วย'],['Quantity','จำนวน'],['Unit price','ราคาต่อหน่วย'],['Total amount','มูลค่ารวม']].forEach((pair,i)=>{
   pair.forEach((s,j)=>mid(s,(cols[i]+cols[i+1])/2,170+j*8,cols[i+1]-cols[i]-3,6.7))
  })
  for(let i=0;i<=10;i++)line(88,183+10*i,708)
  let sum=0,qty=0
  lines.slice(p*10,p*10+10).forEach(([k,n],i)=>{
   const [code,name,,price]=products[k],sz=pack[k],y=188+i*10
   const count=Math.ceil(n/sz),rate=Math.round(price*sz*100)/100
   qty+=count;sum+=Math.round(rate*100)*count
   mid(code,160,y,138,6.6);txt(name,234,y,282,6.4,false)
   mid(name.match(/\b\d+(?:X\d+)*(?:\.\d+)?(?:KG|G|LTR|L|ML)\b/i)?.[0]||sz+' PCS/CS',540,y,42,6.2)
   right(count,604,y,39);right(money(rate),652,y,44);right(money(rate*count),706,y,50)
  })
  if(!x.items)txt(x.detail||'ไม่มีรายละเอียด SKU',234,188,282)
  box(563,283,43,13);box(654,283,54,13)
  mid(pages>1?'Page total':'Total',540,290,43,6.5)
  right(qty,604,290,39,true);right(money(x.items?sum/100:x.value||0),706,290,50,true)
  txt('วันที่ขอเบิกสินค้า :',140,290,53);line(194,296,267);mid(x.due?date(x.due):'',230,290,70,6)
  txt('แจกโดย:',90,315,98);txt(sales[x.r]||x.cd,195,315,195,6.5,false)
  txt(x.customer,395,315,310,6.5,false)
  txt('รายละเอียดงาน:',90,327,98);txt(x.remark,195,327,510,6.5,false)
  line(194,321,708);line(194,334,708)
  box(88,346,620,182);line(317,346,317,528)
  for(const [a,title,move,key] of [[90,'1) CHARGE TO INDIRECTS','901','Cost Center'],[331,'2) CHARGE TO BMI','963','Internal Order #']]){
   txt(title,a,353,210,8);txt('Movement Type',a,363,96);txt(move,a+105,363,60)
   txt(key,a,371,98);txt('G/L account',a,381,98);txt('Reason Code',a,398,47)
   const v=a===90?194:443
   if(a===331){c.fillStyle='yellow';c.fillRect(v,367,76,18)}
   line(v,376,v+76);line(v,385,v+76,385,true)
  }
  const reasons=[
   ['2008 Employee Welfare (VAT)','2009 Donation to Public (no VAT)','2012 Others (VAT)','2011 Gift to Visitors (VAT)','2020 Lab/Development (No VAT)','9006 Away Day (VAT)'],
   ['7020 Sampling to Consumer (no VAT, no WHT)','7021 Donation to Public (no VAT, no WHT)','7022 Prize to Consumer (VAT, 5% WHT) with raffle scheme','7023 Prize / Premium to Customer (VAT, 3% WHT)','7024 Donation to Other (VAT)','7025 Other-Premium / Product (VAT) to ................................','Write off for reason (VAT, no WHT) .....................................']
  ]
  reasons.forEach((group,i)=>group.forEach((s,j)=>{
   const y=397+j*17.6,a=i?425:140
   box(a,y-5,14,10,i&&j===0&&x.type==='Sampling'?'black':null)
   txt(s,i?444:195,y,i?260:120,5.6)
   if(i&&(j===2||j===3))txt('**',418,y,6,5,true,'left','blue')
  }))
  txt('สำหรับ Reason Code 7025 กรุณาระบุรายละเอียดเพิ่มเติม',332,517,370,5.7,true,'left','red')
  const field=(s,a,b,start,end)=>{txt(s,a,b,start-a-2,5.8);line(start,b+3,end,b+3,true)}
  ;['REQUESTED BY','CHECKED BY'].forEach((s,i)=>{
   const y=539+i*11
   field(s,90,y,138,267);field('Full Name:',299,y,331,416);field('Tel.',442,y,455,520);field('Dept.',591,y,620,707)
  })
  txt(sales[x.r]||x.cd,332,539,83,5.7,false);txt(requestType(x),622,539,82,5.7,false)
  txt('APPROVED BY',90,561,43)
  ;['WL1C','WL2','WL3','VP/ Chairman'].forEach((s,i)=>{
   const y=561+i*16
   txt(s,136,y,65);box(205,y-4,14,8);line(233,y+3,318,y+3,true);field('Full Name:',386,y,421,519)
  })
  field('RECEIVED BY',90,622,136,267);field('Date received',280,622,318,385);field('Full Name:',449,622,482,564)
  txt('ถ้าผู้รับมีมากกว่า 1 คน กรุณาทำใบแนบเพื่อเซ็นรับของ',90,636,259,6.5,true,'left','red')
  field('FINANCE SIGNED',368,637,419,565)
  field('VERIFIED STOCK/ AUTHORIZATION',168,654,266,442)
  c.fillStyle='yellow';c.fillRect(89,675,619,57)
  const notes=["กรณีใช้ Reason Code 7022 หรือ 7023 ซึ่งมี WHT (ภาษีหัก ณ ที่จ่าย)","1. ตรวจสอบรายละเอียดและเงื่อนไขกับแผนก Tax ก่อนเบิกสินค้า","2. ขอข้อมูลการนำส่ง WHT จากฝ่ายการเงิน","3. จัดเตรียมสำเนาใบฝากเงิน / Slip พร้อมสำเนาใบส่งของ","4. กรอกรายละเอียดใน Template WHT และตรวจสอบเอกสารกับฝ่ายการเงิน"]
  notes.forEach((s,i)=>txt(s,90,679+i*8,616,6.5,true,'left','blue'))
  txt('เอกสารตัวอย่างสำหรับทดสอบเท่านั้น • ข้อมูลสินค้าและราคาเป็นข้อมูลสมมติ',90,736,617,6.5,true,'left','red')
  txt([x.customer,x.address].filter(Boolean).join(' • '),90,752,618,7,false)
  txt('UFS • Pilot Run   |   '+(x.id||'Draft')+'   |   '+x.state,90,766,350,6.5)
  right((p+1)+' / '+pages+'    '+money(x.items?total(x.items):x.value||0)+' THB',708,766,190,true)
  send(canvas)
 }
}
function requisitionHTML(x){
 let html='<!doctype html><meta charset="utf-8"><style>@page{size:A4;margin:0}body{margin:0}img{width:100%;display:block;break-after:page}img:last-child{break-after:auto}@media print{html,body{width:210mm;padding:0}img{width:210mm;height:296.8mm;object-fit:contain;break-inside:avoid;print-color-adjust:exact}}</style>'
 drawFOC(x,c=>html+='<img alt="Stock Requisition" src="'+c.toDataURL()+'">')
 return html
}
async function requisitionPDF(x){
 const pdf=await PDFLib.PDFDocument.create(),images=[]
 pdf.setTitle('Stock Requisition '+(x.id||'Draft'))
 drawFOC(x,c=>images.push(c.toDataURL()))
 for(const data of images){
  const pic=await pdf.embedPng(data)
  pdf.addPage([595.28,841.89]).drawImage(pic,{x:0,y:0,width:595.28,height:841.89})
 }
 return pdf.saveAsBase64()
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
