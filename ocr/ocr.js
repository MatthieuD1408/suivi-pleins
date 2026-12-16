/* Lecture des photos sur le téléphone (gratuit, hors ligne) : Tesseract.js + règles de lecture pour un ticket et pour l'écran « Ordin. bord ». */
(function(){
"use strict";
var BASE=(document.currentScript&&document.currentScript.src||location.href).replace(/[^\/]*$/,"");
var FUELS=[["E85",/\bE\s?85\b|SUPER\s?ETHANOL|ETHANOL/i],["SP98",/\bSP\s?98\b/i],["SP95-E10",/\bE\s?10\b|SP\s?95\s*[-\s]\s*E?\s?10/i],["SP95",/\bSP\s?95\b/i],["Gazole",/GAZOLE|DIESEL|\bGO\b|\bB7\b/i]];
function nombre(s){var v=parseFloat(String(s).replace(/\s/g,"").replace(",","."));return isFinite(v)?v:null}
function r2(x,n){var k=Math.pow(10,n);return Math.round(x*k)/k}

/* ---------- ticket ---------- */
function lireTicket(text){
  var out={date:null,carb:null,qte:null,pl:null,total:null,lieu:null,remarque:null};
  var m,re=/(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{4}|\d{2})(?!\d)/g;
  while((m=re.exec(text))){var d=+m[1],mo=+m[2],y=+m[3];if(y<100)y+=2000;if(d>=1&&d<=31&&mo>=1&&mo<=12&&y>=2015&&y<=2100){out.date=y+"-"+String(mo).padStart(2,"0")+"-"+String(d).padStart(2,"0");break}}
  for(var i=0;i<FUELS.length;i++)if(FUELS[i][1].test(text)){out.carb=FUELS[i][0];break}
  /* nombres décimaux (hors dates) */
  var sans=text.replace(/\d{1,2}\s*[\/.\-]\s*\d{1,2}\s*[\/.\-]\s*\d{2,4}/g," ");
  var nums=[],rn=/(\d{1,3})\s?[.,]\s?(\d{2,3})(?!\d)/g;
  while((m=rn.exec(sans)))nums.push(nombre(m[1]+"."+m[2]));
  var best=null;
  for(var a=0;a<nums.length;a++)for(var b=0;b<nums.length;b++)for(var c=0;c<nums.length;c++){
    if(a===b||b===c||a===c)continue;
    var q=nums[a],p=nums[b],t=nums[c];
    if(q<3||q>150||p<0.6||p>3.5||t<3||t>500)continue;
    var e=Math.abs(q*p-t);if(e<=0.06&&(!best||e<best.e))best={q:q,p:p,t:t,e:e}}
  if(best){out.qte=r2(best.q,2);out.pl=r2(best.p,3);out.total=r2(best.t,2)}
  else{
    var L=text.split(/\n/);
    L.forEach(function(l){var n=(/(\d{1,3})\s?[.,]\s?(\d{2,3})/.exec(l)||[]);if(!n[0])return;var v=nombre(n[1]+"."+n[2]);
      if(out.qte==null&&/litre|volume|quant|\bqt/i.test(l)&&v>=3&&v<=150)out.qte=v;
      else if(out.pl==null&&/prix|€\s*\/\s*l|eur\s*\/\s*l|\/\s*l\b/i.test(l)&&v>=0.6&&v<=3.5)out.pl=v;
      else if(out.total==null&&/montant|total|payer|ttc/i.test(l)&&v>=3&&v<=500)out.total=v})}
  /* nom de la station : premières lignes surtout faites de lettres */
  var lignes=text.split(/\n/).map(function(l){return l.replace(/[^A-Za-zÀ-ÿ0-9 '\-]/g," ").replace(/\s+/g," ").trim()}).filter(Boolean),noms=[];
  for(var k=0;k<Math.min(lignes.length,5)&&noms.length<2;k++){var l=lignes[k],lettres=(l.match(/[A-Za-zÀ-ÿ]/g)||[]).length;if(l.length>=4&&lettres/l.length>=.75&&!/ticket|client|merci|bienvenue|carte/i.test(l))noms.push(l)}
  if(noms.length)out.lieu=noms.join(" ").toUpperCase().slice(0,40);
  return out}

/* ---------- ordinateur de bord ---------- */
function lireBord(lignes){
  var out={odo:null,conso:null,km:null,remarque:null},km=[],tout=lignes.map(function(l){return l.text}).join("\n"),maxX=1;
  lignes.forEach(function(l){if(l.x1>maxX)maxX=l.x1});
  lignes.forEach(function(l){
    var t=l.text,m;
    var rc=/(\d{1,2})\s?[.,]\s?(\d)\s*[lL1I|]?\s*\/\s*1?\s?0\s?0/g;
    while((m=rc.exec(t))){var v=nombre(m[1]+"."+m[2]);if(v>=2&&v<=30&&out.conso==null)out.conso=v}
    var s=t.replace(/[lL1I|]?\s*\/\s*100\s*(km)?/gi," ");
    var rk=/(\d{1,3}(?:[\s .]\d{3})+|\d{1,6})\s*km(?!\s*\/\s*h)/gi;
    while((m=rk.exec(s))){var v=parseInt(m[1].replace(/[\s .]/g,""),10),f=m.index/Math.max(s.length,1);
      if(v>=0)km.push({v:v,y:l.y0,x:l.x0+(l.x1-l.x0)*f})}
  });
  if(out.conso==null){
    var cand=[];lignes.forEach(function(l){var m,r=/(?<![\d.,])(\d{1,2})\s?[.,]\s?(\d)(?![\d.,])(?!\s*[lL]\s*\/\s*h)/g;
      while((m=r.exec(l.text))){var v=nombre(m[1]+"."+m[2]);if(v>=3&&v<=25)cand.push({v:v,y:l.y0,x:l.x0+(l.x1-l.x0)*m.index/Math.max(l.text.length,1)})}});
    cand.sort(function(p,q){return p.y-q.y||p.x-q.x});if(cand.length){out.conso=cand[0].v;out.remarque="Consommation moyenne à vérifier."}}
  var odos=km.filter(function(k){return k.v>=10000}).sort(function(a,b){return a.y-b.y});
  if(odos.length)out.odo=odos[0].v;
  var trajets=km.filter(function(k){return k.v<10000&&k!==odos[0]}).sort(function(a,b){return a.y-b.y||b.x-a.x});
  if(trajets.length){out.km=trajets[0].v;if(trajets.length===1)out.remarque="Distance depuis le plein à vérifier (ce peut être l'autonomie restante)."}
  return out}

/* ---------- Tesseract ---------- */
var chargeLib=null,worker=null,wkPromise=null;
function charge(){
  if(window.Tesseract)return Promise.resolve();
  return chargeLib||(chargeLib=new Promise(function(ok,ko){var s=document.createElement("script");s.src=BASE+"tesseract.min.js";s.onload=ok;s.onerror=function(){chargeLib=null;ko(new Error("lib"))};document.head.append(s)}))}
function getWorker(){
  return wkPromise||(wkPromise=charge().then(function(){return Tesseract.createWorker("eng",1,{workerPath:BASE+"worker.min.js",corePath:BASE,langPath:BASE,gzip:true,workerBlobURL:false,cacheMethod:"none"})}).then(function(w){worker=w;return w}).catch(function(e){wkPromise=null;throw e}))}
async function preparer(blob,inverse){
  var bmp=await createImageBitmap(blob),k=Math.min(2,2200/Math.max(bmp.width,bmp.height)),c=document.createElement("canvas");
  c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);var g=c.getContext("2d",{willReadFrequently:true});g.drawImage(bmp,0,0,c.width,c.height);
  var im=g.getImageData(0,0,c.width,c.height),d=im.data,h=new Uint32Array(256),i;
  for(i=0;i<d.length;i+=4){var y=Math.round(.299*d[i]+.587*d[i+1]+.114*d[i+2]);d[i]=y;h[y]++}
  var n=c.width*c.height,lo=0,hi=255,acc=0;
  for(i=0;i<256;i++){acc+=h[i];if(acc>=n*.02){lo=i;break}}acc=0;for(i=255;i>=0;i--){acc+=h[i];if(acc>=n*.02){hi=i;break}}
  var sp=Math.max(hi-lo,1);
  for(i=0;i<d.length;i+=4){var v=Math.max(0,Math.min(255,Math.round((d[i]-lo)*255/sp)));if(inverse)v=255-v;d[i]=d[i+1]=d[i+2]=v;d[i+3]=255}
  g.putImageData(im,0,0);return c}
async function reconnaitre(blob,psm,inverse){
  var w=await getWorker();await w.setParameters({tessedit_pageseg_mode:String(psm),preserve_interword_spaces:"1"});
  var r=await w.recognize(await preparer(blob,inverse),{},{text:true,blocks:true});
  var d=r.data,lignes=(d.lines||[]).map(function(l){return {text:l.text||"",x0:l.bbox.x0,x1:l.bbox.x1,y0:l.bbox.y0}});
  if(!lignes.length&&d.text)lignes=d.text.split(/\n/).map(function(t,i){return {text:t,x0:0,x1:1000,y0:i*30}});
  return {text:d.text||"",lignes:lignes}}
function plein(o){return Object.keys(o).filter(function(k){return k!=="remarque"&&o[k]!=null}).length}
async function lire(kind,blob,signal){
  var stop=function(){if(signal&&signal.aborted){var e=new Error("cancelled");e.code="cancelled";throw e}};
  var res;
  if(kind===0){var a=await reconnaitre(blob,6,false);stop();res=lireTicket(a.text);
    if(plein(res)<4){var b=await reconnaitre(blob,4,false);stop();var r2_=lireTicket(b.text);if(plein(r2_)>plein(res))res=r2_}}
  else{var a2=await reconnaitre(blob,11,false);stop();res=lireBord(a2.lignes);
    if(res.odo==null||res.conso==null||res.km==null){var b2=await reconnaitre(blob,11,true);stop();var s2=lireBord(b2.lignes);
      ["odo","conso","km"].forEach(function(k){if(res[k]==null&&s2[k]!=null)res[k]=s2[k]})}}
  res.remarque="Lecture sur le téléphone, moins fiable."+(res.remarque?" "+res.remarque:"");
  return res}
window.PleinsOCR={lire:lire,lireTicket:lireTicket,lireBord:lireBord};
})();
