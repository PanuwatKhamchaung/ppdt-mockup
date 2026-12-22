const masterExcel=(()=>{
 const ns='http://schemas.openxmlformats.org/'
 const rel=ns+'officeDocument/2006/relationships',sheet=ns+'spreadsheetml/2006/main'
 const letter=j=>String.fromCharCode(65+j)
 const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.'
 async function exportRows(){
  const i=masterIndex,head=i===1?budgetHeaders:i===4?addressHeaders:fields[i],rows=[head,...masterData],zip=new JSZip()
  const widths={1:[13,18,24,27,30,24],3:[20,44,20,18,16],4:[24,27,30,35,44,80]}[i]
  const end=letter(head.length-1)+rows.length
  const name=masterNames[i].replaceAll(' ','_')+(i===1?'_'+budgetPeriodKey(budgetYear,budgetMonth):'')+'.xlsx'
  const links=items=>'<Relationships xmlns="'+ns+'package/2006/relationships">'+items.map(([type,path],j)=>'<Relationship Id="rId'+(j+1)+'" Type="'+rel+'/'+type+'" Target="'+path+'"/>').join('')+'</Relationships>'
  zip.file('[Content_Types].xml','<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+[['workbook','sheet.main'],['styles','styles'],['worksheets/sheet1','worksheet']].map(([p,t])=>'<Override PartName="/xl/'+p+'.xml" ContentType="'+mime+t+'+xml"/>').join('')+'</Types>')
  zip.file('_rels/.rels',links([['officeDocument','xl/workbook.xml']]))
  zip.file('xl/_rels/workbook.xml.rels',links([['worksheet','worksheets/sheet1.xml'],['styles','styles.xml']]))
  zip.file('xl/workbook.xml','<workbook xmlns="'+sheet+'" xmlns:r="'+rel+'"><sheets><sheet name="'+masterNames[i]+'" sheetId="1" r:id="rId1"/></sheets></workbook>')
  zip.file('xl/styles.xml','<styleSheet xmlns="'+sheet+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF514780"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>')
  const data=rows.map((r,n)=>'<row r="'+(n+1)+'" ht="'+(n?21:26)+'" customHeight="1">'+r.map((value,j)=>{
   const ref=letter(j)+(n+1)
   if(typeof value==='number')return '<c r="'+ref+'" s="'+(i===3&&j===5?0:2)+'"><v>'+value+'</v></c>'
   return '<c r="'+ref+'" t="inlineStr" s="'+(!n?1:i===3&&!j?3:0)+'"><is><t>'+esc(value)+'</t></is></c>'
  }).join('')+'</row>').join('')
  zip.file('xl/worksheets/sheet1.xml','<worksheet xmlns="'+sheet+'"><dimension ref="A1:'+end+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>'+widths.map((w,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+w+'" customWidth="1"'+(i===3&&!j?' style="3"':'')+'/>').join('')+'</cols><sheetData>'+data+'</sheetData><autoFilter ref="A1:'+end+'"/></worksheet>')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(await zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:mime+'sheet'}))
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }
 const tags=(node,t)=>Array.from(node.getElementsByTagNameNS('*',t))
 async function read(file){
  const zip=await JSZip.loadAsync(file)
  async function xml(path){
   const entry=zip.file(path)
   if(!entry)throw Error('ไม่พบข้อมูล Excel กรุณาใช้ไฟล์จาก Export')
   const raw=await entry.async('string')
   if(raw.includes('<!DOCTYPE'))throw Error('รูปแบบไฟล์ไม่ถูกต้อง')
   const doc=new DOMParser().parseFromString(raw,'application/xml')
   if(tags(doc,'parsererror').length)throw Error('อ่านข้อมูล Excel ไม่สำเร็จ')
   return doc
  }
  const first=tags(await xml('xl/workbook.xml'),'sheet')[0]
  const id=first?.getAttributeNS(rel,'id')
  const path=tags(await xml('xl/_rels/workbook.xml.rels'),'Relationship').find(r=>r.getAttribute('Id')===id)?.getAttribute('Target')||''
  const doc=await xml(path.startsWith('/')?path.slice(1):'xl/'+path)
  const txt=node=>tags(node,'t').map(t=>t.textContent).join('')
  const strings=zip.file('xl/sharedStrings.xml')?tags(await xml('xl/sharedStrings.xml'),'si').map(txt):[]
  const rows=[]
  for(const line of tags(doc,'row')){
   const n=Number(line.getAttribute('r'))||rows.length+1,r=[]
   for(const c of tags(line,'c')){
    const ref=c.getAttribute('r')||letter(r.length),type=c.getAttribute('t')
    if(tags(c,'f').length||type==='e')throw Error('แถว '+n+' กรุณาใช้ค่าข้อมูลแทนสูตรหรือค่า Error')
    let val=tags(c,'v')[0]?.textContent??''
    if(type==='s')val=strings[Number(val)]||''
    if(type==='inlineStr')val=txt(c)
    if(!val.trim())continue
    if(!/^[A-Z][0-9]*$/.test(ref))throw Error('คอลัมน์เกินจากแม่แบบ')
    r[ref.charCodeAt(0)-65]=val.trim()
   }
   if(r.length)rows.push([n,r])
  }
  return rows
 }
 function prepare(i,lines){
  const headers=lines.shift()?.[1]||[],cols=fields[i]
  const hasGsm=[1,4].includes(i)&&headers.includes('GSM')
  const hasRsm=[1,4].includes(i)&&headers.includes('RSM')
  const hasAsm=i===4&&headers.includes('ASM')
  const legacy=i===3?['Brand','Category'].filter(c=>headers.includes(c)).length:0
  if(headers.length!==cols.length+legacy+Number(hasAsm)+Number(hasRsm)+Number(hasGsm)||cols.some(c=>!headers.includes(c)))throw Error('หัวตารางไม่ตรงกับ '+masterNames[i]+' กรุณาใช้ไฟล์จาก Export')
  if(!lines.length)throw Error('ไม่พบรายการสำหรับนำเข้า')
  const next=structuredClone(db),rows=next[i],seen=new Set(),errors=[],changes=[]
  const key=r=>JSON.stringify(r.slice(0,i===1?3:1)).toLowerCase()
  const index=new Map()
  rows.forEach((r,k)=>{if(!r[7])index.set(key(r),k)})
  let add=0,update=0
  for(const [n,cells] of lines){
   let r=cols.map(c=>cells[headers.indexOf(c)]||'')
   const fail=why=>errors.push('แถว '+n+' · '+why)
   const bad=r.findIndex(v=>!v||/[<>]/.test(v)||v.length>(i===4?300:100))
   if(bad>=0||cells.length>headers.length){fail('ตรวจสอบ '+(cols[bad]||'จำนวนคอลัมน์'));continue}
   const money=s=>/^\d+(\.\d{1,2})?$/.test(s)&&+s>0&&+s<=999999999
   if(i===1){
    if(/^\d{1,2}$/.test(r[1]))r[1]=months[+r[1]-1]
    if(!budgetYears().includes(r[0])||!months.includes(r[1])||!asmNames.includes(r[2])||!money(r[3])){fail('ตรวจสอบ Year, Month, ASM และงบรายเดือน');continue}
    if(hasGsm&&cells[headers.indexOf('GSM')]&&cells[headers.indexOf('GSM')]!==budgetGsmOf(budgetRegion(r[2]))){fail('GSM ไม่ตรงกับสังกัด ASM');continue}
    if(hasRsm&&cells[headers.indexOf('RSM')]&&cells[headers.indexOf('RSM')]!==budgetRegion(r[2])){fail('RSM ไม่ตรงกับ ASM');continue}
    r[3]=Number(r[3])
   }else if(i===3){
    const old=rows[index.get(key(r))]
    if(!money(r[3])||!/^\d+$/.test(r[4])||+r[4]<1||+r[4]>99999){fail('ตรวจสอบราคากับจำนวนชิ้นต่อลัง');continue}
    r=catalogRow(r,old)
    if(!types.includes(r[3])&&!rows.some(x=>!x[7]&&x[3]===r[3])){fail('ไม่พบ Type '+r[3]);continue}


   }else if(!sales.slice(0,activeCount).includes(r[0])){fail('ไม่พบ CD / Sales');continue}
   if(i===4&&addressHierarchy(r[0]).some((name,j)=>{
    const value=cells[headers.indexOf(addressHeaders[j])]
    return value&&value!==name
   })){fail('GSM / RSM / ASM ไม่ตรงกับ CD / Sales');continue}
   const id=key(r),k=index.get(id)
   if(seen.has(id)){fail(i===4?'CD / Sales ซ้ำในไฟล์ กำหนดได้เพียง 1 ร้านค้า':'รายการซ้ำในไฟล์');continue}
   seen.add(id)
   if(k!==undefined&&r.every((v,j)=>rows[k][j]===v))continue
   changes.push([n,k===undefined?'เพิ่ม':'แก้ไข',(i===3?skuFields(r):r).join(' · ')])
   if(k===undefined){add++;rows.push(r)}
   else{
    update++
    if(i===3){rows[k][7]=true;rows.push(r)}
    else rows[k]=r
   }
  }
  return {next,errors,changes,add,update}
 }
 function open(){
  const i=masterIndex
  pop.oncancel=null
  pop.innerHTML='<h2>Import '+masterNames[i]+'</h2><p>ใช้ไฟล์ Excel (.xlsx) จาก Export ระบบอ่านชีตแรกและจับคู่ด้วย <b>'+({1:'Year + Month + ASM',3:'SKU',4:'CD / Sales (1 ร้านค้าต่อ Sales)'})[i]+'</b> รายการที่ไม่มีในไฟล์จะยังคงอยู่</p><input type="file" accept=".xlsx" id="excelFile"><div id="excelPreview" role="status"></div><div class="actions"><button class="secondary" onclick="pop.close()">Cancel</button><button id="excelSave" disabled>Confirm Import</button></div>'
  pop.showModal()
  const file=$('excelFile'),preview=$('excelPreview'),save=$('excelSave')
  file.onchange=async()=>{
   save.disabled=true;file.disabled=true;preview.textContent='กำลังตรวจสอบไฟล์…'
   try{
    const lines=await read(file.files[0]),count=lines.length-1
    const {next,errors,changes,add,update}=prepare(i,lines)
    if(errors.length){preview.innerHTML='<p class="bad">พบข้อผิดพลาด '+errors.length+' แถว ยังไม่มีการบันทึก</p>'+errors.map(esc).join('<br>');return}
    preview.innerHTML='<p>เพิ่ม '+add+' · แก้ไข '+update+' · ไม่เปลี่ยนแปลง '+(count-add-update)+'</p>'+(changes.length?table(['แถว','รายการ','ข้อมูลใหม่'],changes.map(r=>r.map(esc))):'')
    save.disabled=!changes.length
    save.onclick=()=>{
     if(masterRaw!==localStorage.getItem(masterKey)){preview.textContent='ข้อมูลเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่';save.disabled=true;return}
     const raw=JSON.stringify(next)
     try{localStorage.setItem(masterKey,raw)}catch{preview.textContent='พื้นที่จัดเก็บไม่พอ ยังไม่มีการบันทึก';return}
     db=next;masterRaw=raw;applyMaster();pop.close()
     if(i===1)budgetGsm=budgetRsm=budgetAsm=all
     if(i===1)[budgetYear,budgetMonth]=db[1].find(r=>[r[0],r[1],r[2],r[3]].join(' · ')===changes[0][2])||[budgetYear,budgetMonth]
     masterPage(i)
     $('masterNotice').textContent='เพิ่ม '+add+' · แก้ไข '+update+' รายการ'
    }
   }catch(e){preview.textContent='นำเข้าไม่ได้ · '+e.message}
   finally{file.disabled=false}
  }
 }
 return {exportRows,open}
})()
