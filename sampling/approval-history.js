function signerName(){
 return document.querySelector('aside .identity b')?.textContent.trim()||''
}
function recordAction(target,stage,action){
 const pad=$('signPad')
 const signature=stage!=='Draft'&&pad?.dataset.signed?pad.toDataURL('image/png'):null
 const name=stage==='Draft'?signerName():$('signName')?.value.trim()||signerName()
 target.actionLog=[...(target.actionLog||[]),{stage,action,name,signature,at:new Date().toISOString()}]
}
function renderApprovalHistory(x){
 const route=['Draft',...(x.addressChanged||x.rejectedAt==='Waiting ASM'?['Waiting ASM']:[]),'Waiting BE',...waiting]
 const stop=x.state==='Reject'?x.rejectedAt:x.state
 const currentStep=route.indexOf(stop)
 const labels={Draft:'Requester','Waiting ASM':'ASM • Address Review','Waiting BE':'BE • Stock Review','Waiting BE Final':'BE • Final Stock Review'}
 const rows=route.map((stage,i)=>{
  const entry=x.actionLog?.find(e=>e.stage===stage)
  const legacyTime=stage==='Waiting WL3'?x.wl3Mail?.sentAt:stage==='Waiting SC'?x.scSubmittedAt:stage===finalBE&&x.scSubmittedAt?x.sentAt:null
  const when=entry?.at||legacyTime
  const time=when&&Number.isFinite(Date.parse(when))?new Date(when).toLocaleString('en-GB',{timeZone:'Asia/Bangkok',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—'
  const status=entry?.action||(x.rejectedAt===stage?'Rejected':i===currentStep?'Pending':i>currentStep&&currentStep>=0?'—':legacyTime?(canApprove(stage)?'Approved':'Submitted'):'ไม่มีประวัติ')
  const signature=entry?.signature?.startsWith('data:image/png;base64,')?'<img width="148" height="40" alt="ลายเซ็น" src="'+esc(entry.signature)+'">':entry?.name?'<span style="font:italic 17px Georgia;color:#474180">'+esc(entry.name)+'</span>':'—'
  return ['<b>'+esc(labels[stage]||stage.slice(8))+'</b>','<span class="'+(status==='Rejected'?'bad':status==='Pending'?'wait':entry?'good':'')+'">'+esc(status)+'</span>',esc(entry?.name||'—'),signature,time]
 })
 $('content').insertAdjacentHTML('beforeend','<details id="approvalHistory" style="margin-top:18px"><summary style="cursor:pointer;padding:14px 18px;background:#f0effb;color:#423c83;border:1px solid #dfddf5;border-radius:10px;font-size:16px;font-weight:700">Approval History</summary>'+table(['ขั้นตอน','สถานะ','ชื่อผู้ดำเนินการ','ลายเซ็น','วันที่และเวลา (ไทย)'],rows)+'<small>ลายเซ็นแบบพิมพ์ชื่อหรือวาดสำหรับระบบจำลอง • รายการเดิมที่ไม่มีข้อมูลจะแสดง —</small></details>')
 if(viewing!=='review')return
 $('approvalHistory').insertAdjacentHTML('beforebegin','<div class="filters" style="margin-top:16px;align-items:center"><label>ชื่อผู้ดำเนินการ<input id="signName" maxlength="100" value="'+esc(signerName())+'"></label><div><b>ลายเซ็น</b> <small>หากไม่วาด จะใช้ชื่อที่แสดง</small><canvas id="signPad" aria-label="วาดลายเซ็น" width="560" height="152" style="display:block;width:280px;max-width:100%;background:#fafaff;border:1px dashed #aaa6d6;border-radius:9px;touch-action:none;cursor:crosshair"></canvas></div><button class="secondary" id="clearSign">ล้างลายเซ็น</button></div>')
 const pad=$('signPad'),ctx=pad.getContext('2d')
 ctx.lineWidth=3;ctx.strokeStyle='#302b70';ctx.lineCap='round';ctx.lineJoin='round'
 function point(e){
  const r=pad.getBoundingClientRect()
  return [(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height]
 }
 pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);ctx.beginPath();ctx.moveTo(...point(e))}
 pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId)){ctx.lineTo(...point(e));ctx.stroke();pad.dataset.signed='1'}}
 $('clearSign').onclick=()=>{ctx.clearRect(0,0,pad.width,pad.height);delete pad.dataset.signed}
}
