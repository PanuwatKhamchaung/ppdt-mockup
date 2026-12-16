// Local-only SC outbox. No external mail transport.
const scMail=(()=>{
 const xml=s=>esc(s).replaceAll('>','&gt;').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'')
 const rows=(x,detail)=>detail?[
  ['Request','SKU','Product','PCS / CS','THB / unit','THB'],
  ...Object.entries(x.items).map(([k,n])=>[x.id,String(products[k][0]),products[k][1],x.requested?n+' / '+n/pack[k]:n,products[k][3],n*products[k][3]]),
  ['','','Total',units(x.items),'',x.value]
 ]:[['Field','Value'],['Request',x.id],['Submitted by SC',new Date(x.sentAt).toLocaleString('en-GB')],['Request type',requestType(x)],['Item type',x.type],['RSM',x.rsm],['ASM',x.asm],['CD / Sales',x.cd],['Customer',x.customer],['Address',x.address||'–'],['Required date',x.due],['Requested PCS',units(x.requested||x.items)],['Delivery PCS',units(x.items)],['Cases',x.requested?caseCount(x.requested):'–'],['Total THB',x.value],['Remark',x.remark||'–']]
 async function excel(data,widths){
  const z=new JSZip(),ns='http://schemas.openxmlformats.org/',rel=ns+'officeDocument/2006/relationships',sheet=ns+'spreadsheetml/2006/main'
  const links=(type,path)=>'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+path+'"/></Relationships>'
  z.file('[Content_Types].xml','<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')
  z.file('_rels/.rels',links('officeDocument','xl/workbook.xml'))
  z.file('xl/workbook.xml','<workbook xmlns="'+sheet+'" xmlns:r="'+rel+'"><sheets><sheet name="Sampling" sheetId="1" r:id="rId1"/></sheets></workbook>')
  z.file('xl/_rels/workbook.xml.rels',links('worksheet','worksheets/sheet1.xml'))
  z.file('xl/worksheets/sheet1.xml','<worksheet xmlns="'+sheet+'"><cols>'+widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+data.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>'<c r="'+String.fromCharCode(65+j)+(i+1)+'" '+(typeof v==='number'?'t="n"><v>'+v+'</v>':'t="inlineStr"><is><t xml:space="preserve">'+xml(v??'')+'</t></is>')+'</c>').join('')+'</row>').join('')+'</sheetData></worksheet>')
  return z.generateAsync({type:'base64'})
 }
 async function pdf(x,data,widths,title){
  const doc=await PDFLib.PDFDocument.create(),canvas=document.createElement('canvas')
  canvas.width=1440;canvas.height=1960
  const ctx=canvas.getContext('2d');ctx.scale(2,2)
  let y=0
  const write=(s,x,y,size,color,bold=false)=>{ctx.font=(bold?'bold ':'')+size+'px "Segoe UI",Tahoma,sans-serif';ctx.fillStyle=color;ctx.fillText(s,x,y)}
  function header(){
   ctx.fillStyle='white';ctx.fillRect(0,0,720,980)
   write('UFS DAILY    /    SAMPLING',38,52,16,'#df621e',true)
   write(title,38,94,28,'#2d2845',true)
   write(x.id+'   •   '+x.customer+'   •   '+x.asm,38,128,15,'#544b84')
   y=159
  }
  async function finish(){
   write('SC   /   '+x.id+'    •    Demo document',38,944,12,'#676174')
   const img=await doc.embedPng(canvas.toDataURL())
   doc.addPage([720,980]).drawImage(img,{x:0,y:0,width:720,height:980})
  }
  header()
  for(const [i,row] of data.entries()){
   const cells=row.map((v,j)=>{
    ctx.font='14px "Segoe UI",Tahoma,sans-serif'
    const lines=['']
    for(const c of String(v??'')){
     if(c==='\n'||ctx.measureText(lines.at(-1)+c).width>widths[j]-20)lines.push('')
     if(c!=='\n')lines[lines.length-1]+=c
    }
    return lines
   })
   for(let start=0;start<Math.max(...cells.map(c=>c.length));start+=32){
    let n=Math.min(32,Math.max(...cells.map(c=>c.length))-start),h=n*21+18
    if(y+h>910){await finish();header()}
    ctx.fillStyle=!i?'#655999':i%2?'#f4f3fa':'#fcfcfe';ctx.fillRect(38,y,644,h)
    let left=46
    cells.forEach((cell,j)=>{cell.slice(start,start+n).forEach((line,k)=>write(line,left,y+24+k*21,14,i?'#29293a':'white',!i));left+=widths[j]})
    y+=h
   }
  }
  await finish();return doc.saveAsBase64()
 }
 async function files(x){
  const out=[]
  for(const detail of [false,true]){
   const data=rows(x,detail),name=x.id+(detail?'_Items':'_Summary')
   out.push({name:name+'.xlsx',mime:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',data:await excel(data,detail?[18,14,38,10,16,16]:[25,70])})
   out.push({name:name+'.pdf',mime:'application/pdf',data:await pdf(x,data,detail?[104,80,200,54,103,103]:[175,469],detail?'Item details':'Request summary')})
  }
  return out
 }
 const messages=x=>['Receiver','Service Infinity',requestType(x)+' • '+x.cd].map((to,i)=>({
  to,subject:'[UFS] '+x.id+' / '+['Delivery request','Delivery coordination','Request confirmation'][i],
  body:['Please prepare the attached items for delivery.','Please coordinate delivery of the attached items.','SC has approved your request. The final item list is attached.'][i]+'\n\nCustomer: '+x.customer+'\nAddress: '+(x.address||'–')+'\nRequired date: '+x.due+'\nUnits: '+units(x.items)+'\nTotal: THB '+x.value.toLocaleString('en-US')
 }))
 const wrap=data=>data.match(/.{1,76}/g).join('\r\n')
 const encode=s=>btoa(Array.from(new TextEncoder().encode(s),n=>String.fromCharCode(n)).join(''))
 function eml(m,files,x){
  const boundary='ufs_'+x.id
  return ['X-Unsent: 1','From: UFS Demo <sc@example.invalid>','To: =?UTF-8?B?'+encode(m.to)+'?= <recipient@example.invalid>','Subject: '+m.subject,'Date: '+new Date(x.sentAt).toUTCString(),'MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'+boundary+'"','','--'+boundary,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(encode(m.body)),...files.flatMap(f=>['--'+boundary,'Content-Type: '+f.mime,'Content-Disposition: attachment; filename="'+f.name+'"','Content-Transfer-Encoding: base64','',wrap(f.data)]),'--'+boundary+'--',''].join('\r\n')
 }
 function download(name,blob){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 function show(x){
  pop.oncancel=null
  pop.innerHTML='<div class="row"><h2>SC • Email preview</h2><button class="right black" onclick="pop.close()">Close</button></div><p class="wait">จำลองการส่งเท่านั้น • ยังไม่ได้ส่งอีเมลจริง</p><p>'+esc(x.id)+' • '+new Date(x.sentAt).toLocaleString('th-TH')+'</p><h3>Attachments per email</h3><div class="row" id="attachments">Preparing files…</div>'+messages(x).map((m,i)=>'<details '+(i===0?'open':'')+'><summary>'+ (i+1)+'. '+esc(m.to)+'</summary><b>'+esc(m.subject)+'</b><p style="white-space:pre-line">'+esc(m.body)+'</p><button class="secondary" disabled>Download email (.eml)</button></details>').join('')
  pop.showModal()
  const container=$('attachments'),buttons=pop.querySelectorAll('details button')
  files(x).then(attachments=>{
   container.replaceChildren()
   attachments.forEach(f=>{
    const b=document.createElement('button');b.className='link';b.textContent=f.name
    b.onclick=()=>download(f.name,new Blob([Uint8Array.from(atob(f.data),c=>c.charCodeAt(0))],{type:f.mime}))
    container.append(b)
   })
   buttons.forEach((b,i)=>{b.disabled=false;b.onclick=()=>download(x.id+'_'+(i+1)+'.eml',new Blob([eml(messages(x)[i],attachments,x)],{type:'message/rfc822'}))})
  }).catch(err=>{container.textContent='สร้างไฟล์ไม่สำเร็จ กรุณาเปิด Email preview อีกครั้ง';console.error(err)})
 }
 return {show}
})()
