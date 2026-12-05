/**
 * Manthan & Isha wedding backend — Apps Script web app.
 * Bind this script to the wedding Google Sheet. Configure ADMIN_PASSWORD
 * and PHOTO_FOLDER_NAME in Script Properties before deployment.
 */
const TABS={
 GUESTS:['guest_code','family_name','contact_name','phone','notes','created_at'],
 EVENTS:['event_id','event_name','event_date','event_time','venue','dress_code','sort_order','active'],
 RSVPS:['timestamp','guest_code','family_name','event_id','event_name','attending','guest_count','contact_name','phone','notes'],
 UPLOADS:['timestamp','guest_code','event_id','event_name','file_name','file_id','drive_url','mime_type','file_size','uploaded_by'],
 ANNOUNCEMENTS:['announcement_id','event_id','event_name','status','message','started_at','ended_at','updated_at']
};
const DEFAULT_EVENTS=[['HALDI','Haldi','','','','',1,true],['GARBA','Garba','','','','',2,true],['SATAK','Satak','','','','',3,true],['BARAAT','Baraat','','','','',4,true],['WEDDING','Wedding','2 February 2027','','','',5,true]];
function doGet(e){
 setup_();const p=e.parameter||{},action=String(p.action||'');
 if(action==='public'||action==='guest'){
  const data=publicData_(action==='guest'?p.code:'');
  return jsonp_(p.callback,{ok:true,...data});
 }
 return ContentService.createTextOutput('Manthan & Isha wedding API is running.');
}
function doPost(e){
 let out;
 try{
  const payload=JSON.parse((e.parameter&&e.parameter.payload)||'{}');
  setup_();
  if(payload.action==='rsvp')out=saveRsvp_(payload);
  else if(payload.action==='photo')out=savePhoto_(payload);
  else throw new Error('Unknown action.');
 }catch(err){out={ok:false,error:String(err.message||err)};}
 const safe=JSON.stringify(out).replace(/</g,'\\u003c');
 return HtmlService.createHtmlOutput('<!doctype html><meta charset="utf-8"><script>parent.postMessage('+safe+', "*");</script>')
  .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
function setup(){setup_(); return 'Wedding sheets are ready.';}
function setup_(){
 const ss=SpreadsheetApp.getActiveSpreadsheet();
 Object.keys(TABS).forEach(n=>{let sh=ss.getSheetByName(n);if(!sh)sh=ss.insertSheet(n);if(sh.getLastRow()===0)sh.appendRow(TABS[n]);});
 const ev=ss.getSheetByName('EVENTS');if(ev.getLastRow()===1)DEFAULT_EVENTS.forEach(r=>ev.appendRow(r));
}
function publicData_(code){
 const ss=SpreadsheetApp.getActiveSpreadsheet();
 const events=objects_(ss.getSheetByName('EVENTS')).filter(x=>String(x.active).toLowerCase()!=='false').sort((a,b)=>Number(a.sort_order)-Number(b.sort_order));
 const announcements=objects_(ss.getSheetByName('ANNOUNCEMENTS')).filter(x=>String(x.status)==='STARTED');
 const photos=objects_(ss.getSheetByName('UPLOADS')).map(x=>({event_id:x.event_id,event_name:x.event_name,file_name:x.file_name,drive_url:x.drive_url,file_id:x.file_id})).reverse();
 const guest=code?findGuest_(code):null;
 return {events,announcements,photos,guest};
}
function saveRsvp_(p){
 const code=String(p.guestCode||'').trim().toUpperCase(),guest=findGuest_(code);
 if(!guest)throw new Error('Invitation code not found.');
 if(!Array.isArray(p.responses)||!p.responses.length)throw new Error('No RSVP responses received.');
 const ss=SpreadsheetApp.getActiveSpreadsheet(),events=objects_(ss.getSheetByName('EVENTS'));
 const active={};events.filter(e=>String(e.active).toLowerCase()!=='false').forEach(e=>active[e.event_id]=e);
 const rows=p.responses.filter(r=>active[r.eventId]).map(r=>{
  const ev=active[r.eventId],att=!!r.attending,count=att?Number(r.guestCount):0;
  if(att&&(!Number.isInteger(count)||count<1))throw new Error('Enter at least one attendee for each selected function.');
  return [new Date(),code,guest.family_name,ev.event_id,ev.event_name,att,att?count:0,guest.contact_name||'',guest.phone||'',String(p.notes||'').slice(0,1000)];
 });
 if(!rows.length)throw new Error('No valid function selected.');
 const sh=ss.getSheetByName('RSVPS');sh.getRange(sh.getLastRow()+1,1,rows.length,rows[0].length).setValues(rows);
 return {ok:true};
}
function savePhoto_(p){
 const eventId=String(p.eventId||''),fileName=cleanName_(p.fileName||'wedding-photo'),mime=String(p.mimeType||'');
 if(!/^image\/(jpeg|png|webp|heic|heif|gif)$/i.test(mime))throw new Error('Only supported image files are accepted.');
 if(!eventId||!p.base64)throw new Error('Missing photo or function.');
 const ev=objects_(SpreadsheetApp.getActiveSpreadsheet().getSheetByName('EVENTS')).find(x=>x.event_id===eventId);
 if(!ev)throw new Error('Function not found.');
 const bytes=Utilities.base64Decode(p.base64);
 if(bytes.length>12*1024*1024)throw new Error('Photo exceeds the 12 MB per-file limit.');
 const blob=Utilities.newBlob(bytes,mime,fileName),folder=photoFolder_(),file=folder.createFile(blob);
 SpreadsheetApp.getActiveSpreadsheet().getSheetByName('UPLOADS').appendRow([new Date(),'QR-GUEST',eventId,ev.event_name,fileName,file.getId(),file.getUrl(),mime,bytes.length,'PUBLIC_QR']);
 return {ok:true,fileName,size:bytes.length};
}
function photoFolder_(){
 const props=PropertiesService.getScriptProperties(),id=props.getProperty('PHOTO_FOLDER_ID');
 if(id){try{return DriveApp.getFolderById(id);}catch(e){}}
 const name=props.getProperty('PHOTO_FOLDER_NAME')||'Manthan & Isha Wedding Photos';
 const it=DriveApp.getFoldersByName(name),folder=it.hasNext()?it.next():DriveApp.createFolder(name);
 props.setProperty('PHOTO_FOLDER_ID',folder.getId());return folder;
}
function findGuest_(code){return objects_(SpreadsheetApp.getActiveSpreadsheet().getSheetByName('GUESTS')).find(g=>String(g.guest_code).trim().toUpperCase()===String(code).trim().toUpperCase())||null;}
function objects_(sh){if(!sh||sh.getLastRow()<2)return[];const v=sh.getDataRange().getValues(),h=v.shift().map(String);return v.filter(r=>r.some(x=>x!=='')).map(r=>{const o={};h.forEach((k,i)=>o[k]=r[i] instanceof Date?r[i].toISOString():r[i]);return o;});}
function cleanName_(s){return String(s).replace(/[\\/:*?"<>|]/g,'_').slice(0,160);}
function jsonp_(callback,data){const cb=/^[a-zA-Z_$][\w.$]*$/.test(String(callback||''))?callback:'callback';return ContentService.createTextOutput(cb+'('+JSON.stringify(data).replace(/</g,'\\u003c')+');').setMimeType(ContentService.MimeType.JAVASCRIPT);}
