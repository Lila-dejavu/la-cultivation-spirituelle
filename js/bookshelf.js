// 書架：儲存玩家自己玩出來的結局，最多 10 本，跨存檔/跨周目保留（獨立 localStorage）。
// 段落拼裝：存書只保存段落 ID＋狀態快照（path），閱讀時依 ID 拼裝這一世的小說全文。
// 同一個人生、不同的路：共同段落不變，分支/回響段落依選擇與狀態進書。
// 小說全文只在這裡展開，遊玩過程不顯示。舊書（scene/choice/page 紀錄）以 legacy 對照遷移拼裝。
"use strict";
const BOOKSHELF_KEY="lingxiu-bookshelf-v1";
const BOOKSHELF_MAX=10;
let bookshelfView={mode:"shelf",bookIndex:null,page:0,pendingBook:null};

function loadBooks(){
  try{
    const raw=localStorage.getItem(BOOKSHELF_KEY);
    const parsed=raw?JSON.parse(raw):null;
    if(parsed&&Array.isArray(parsed.books))return parsed.books.filter(b=>b&&typeof b==="object"&&Array.isArray(b.log)).slice(0,BOOKSHELF_MAX);
  }catch(e){}
  return [];
}
function saveBooks(books){
  try{localStorage.setItem(BOOKSHELF_KEY,JSON.stringify({books:books.slice(0,BOOKSHELF_MAX)}));}catch(e){}
}
// 目前結局的識別鍵：同一結局畫面連點不會重複存；新的一世（新存檔/回節點重走）可以再存一本。
function endingKey(){
  return (state.deathId?("death:"+state.deathId):state.completedChapter2?"chapter2-complete":"chapter1-complete")+"|"+state.journal.length+"|"+JSON.stringify(state.choices);
}
// 書名就是他的結局：所有書名一律《未竟之路：<結局稱號>》，包括完成章節與主線結局。
// 稱號依死法與人生狀態生成（早期無名而死是無名小卒）；死法編號只放封面小字，不當書名。
const DEATH_EPITHETS={"001":"無名小卒","002":"溪邊趕路人","003":"試藥的少年","014":"護著小獸的人","005":"後門邊的人"};
function currentEndingInfo(){
  if(state.node==="death"&&state.deathId&&DEATH_ENDINGS[state.deathId]){
    const e=DEATH_ENDINGS[state.deathId];
    const epithet=DEATH_EPITHETS[state.deathId]||e.title;
    return {type:"死亡結局",endingId:state.deathId,epithet,title:"未竟之路："+epithet,coverNote:"No."+state.deathId+"・"+e.title,chapter:state.deathId==="005"?"第二章":"第一章"};
  }
  if(state.completedChapter2||state.node==="ch2ending"){
    return {type:"章節完成",endingId:"chapter2",epithet:"客棧少年",title:"未竟之路：客棧少年",coverNote:"第二章・柳娘的客棧",chapter:"第二章"};
  }
  if(state.completed||state.node==="ending"){
    return {type:"章節完成",endingId:"chapter1",epithet:"山村少年",title:"未竟之路：山村少年",coverNote:"第一章・活下去，來找我",chapter:"第一章"};
  }
  return null;
}
// 舊存檔沒有 storyLog 時，依進度/已解鎖場景/選擇合成場景＋選擇紀錄，讓舊結局也能存成完整小說書。
function synthesizeLog(){
  const nodeScene={village:"village",activity:"activity",ruins:"ruins",beast:"beast",battleIntro:"battleIntro",battle:"battleIntro",reward:"reward",town:"town",ending:"ending",
    ch2inn:"c2inn",ch2ask:"c2ask",ch2street:"c2street",ch2night:"c2night",ch2battleIntro:"c2battle",ch2dawn:"c2dawn",ch2ending:"c2dawn"};
  const unlockedScene={village:"village",activity:"activity",ruins:"ruins",beast:"beast",battleBefore:"battleIntro",battleAfter:"reward",town:"town",
    c2inn:"c2inn",c2ask:"c2ask",c2street:"c2street",c2night:"c2night",c2battle:"c2battle",c2dawn:"c2dawn"};
  let max=-1;
  const bump=scene=>{const i=ALL_SCENE_ORDER.indexOf(scene);if(i>max)max=i;};
  bump(nodeScene[state.node]);
  for(const id of state.unlocked||[])bump(unlockedScene[id]);
  if(state.choices.village)bump("village");
  if(state.activity||state.choices.activity)bump("activity");
  if((state.clues||[]).length)bump("ruins");
  if(state.choices.beast)bump("beast");
  if(state.battleWins>0||state.equipment)bump("reward");
  if(state.completed)bump("ending");
  if(state.completedChapter2)bump("c2dawn");
  if(state.deathId==="002"||state.deathId==="003")max=Math.min(Math.max(max,3),3);
  if(state.deathId==="001"||state.deathId==="014")max=Math.min(Math.max(max,4),4);
  if(state.deathId==="005")max=ALL_SCENE_ORDER.indexOf("c2battle");
  const log=[];
  const villageDetail=String(state.choices.village||"").includes("紋路")?"pattern"
    :(String(state.choices.village||"").includes("藥草")||String(state.choices.village||"").includes("辨藥"))?"herbs"
    :state.choices.village?"ashi":null;
  for(let i=0;i<=max;i++){
    const scene=ALL_SCENE_ORDER[i];
    log.push({t:"scene",scene});
    if(scene==="village"&&state.choices.village)log.push({t:"choice",key:"village",text:state.choices.village,detailId:villageDetail});
    if(scene==="activity"){
      if(state.choices.activity)log.push({t:"choice",key:"activity",text:state.choices.activity,detailId:state.activity||null});
      for(const d of state.spotDetails||[])log.push({t:"choice",key:"spot:"+d.id,text:"去了"+d.name,detailId:((state.activity==="hunt"?"gather":state.activity)||"chop")+":"+d.id});
    }
    if(scene==="ruins")for(const d of state.clueDetails||[])log.push({t:"choice",key:"clue:"+d.id,text:"查看了"+d.name,detailId:d.id});
    if(scene==="beast"){
      if(state.choices.beast)log.push({t:"choice",key:"beast",text:state.choices.beast,detailId:state.flags.beastCare||null});
      if(state.flags.woundCareDone)log.push({t:"choice",key:"herb",text:"抱小灰到溪邊清洗",detailId:"wash"});
      if(state.flags.nightDone)log.push({t:"choice",key:"night",text:"等天亮再走",detailId:"wait"});
      if(state.deathId==="002")log.push({t:"choice",key:"night",text:"連夜往山外走",detailId:"walk"});
      if(state.deathId==="003")log.push({t:"choice",key:"herb",text:"摘溪邊草葉替小灰敷上",detailId:"leaves"});
    }
    if(scene==="battleIntro"&&(state.battleWins>0||state.deathId==="001"||state.deathId==="014"))
      log.push({t:"battle",result:state.battleWins>0?"win":state.deathId==="014"?"death014":"death001",turns:null});
    if(scene==="reward"&&state.choices.equipment)
      log.push({t:"choice",key:"equipment",text:state.choices.equipment,detailId:state.equipment?.id||null});
    if(scene==="c2ask"&&state.choices.ask)
      log.push({t:"choice",key:"ask",text:state.choices.ask,detailId:String(state.choices.ask).includes("來歷")?"strangers":"mother"});
    if(scene==="c2night"&&state.choices.guest)
      log.push({t:"choice",key:"guest",text:state.choices.guest,detailId:String(state.choices.guest).includes("藏")?"hide":"ignore"});
    if(scene==="c2battle"&&(state.innBattleResult||state.deathId==="005"))
      log.push({t:"battle",key:"innBattle",result:state.innBattleResult||"death005",turns:null,guestSafe:Boolean(state.flags.guestSafe)});
    if(scene==="c2dawn"&&state.choices.depart)
      log.push({t:"choice",key:"depart",text:state.choices.depart,detailId:String(state.choices.depart).includes("修")?"stay":"leave"});
  }
  return log;
}
function makeBook(subtitle){
  const info=currentEndingInfo();
  if(!info)return null;
  const log=(Array.isArray(state.storyLog)&&state.storyLog.length?state.storyLog:synthesizeLog())
    .map(e=>({...e}));
  const path=storyPathFromState(state);
  const segmentIds=segmentIdsForStoryPath(path);
  return {
    segmentIds,path:{village:path.village,activity:path.activity,spot:path.spot,clue:path.clue,beast:path.beast,herb:path.herb,night:path.night,equipment:path.equipment,battle:path.battle,battleTurns:path.battleTurns,deathId:path.deathId,upto:path.upto,completed:path.completed,flags:path.flags,relations:path.relations,shareSource:path.shareSource,warmSource:path.warmSource,bandageHerbs:path.bandageHerbs,woundHeat:path.woundHeat,
      ask:path.ask,guest:path.guest,depart:path.depart,innBattle:path.innBattle,guestSafe:path.guestSafe,completedChapter2:path.completedChapter2},
    id:"book-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,7),
    title:info.title,subtitle:(subtitle||"").trim(),epithet:info.epithet,coverNote:info.coverNote,
    endingType:info.type,endingId:info.endingId,chapter:info.chapter,
    date:new Date().toISOString(),
    choicesSummary:log.filter(e=>e.t==="choice").map(e=>e.text),
    log
  };
}
// 存入書架：未滿直接加；滿了必須指定 overwriteIndex，絕不默默刪最舊的。
function addBook(book,overwriteIndex){
  const books=loadBooks();
  if(books.length>=BOOKSHELF_MAX){
    if(overwriteIndex===undefined||overwriteIndex===null||!books[overwriteIndex])return {ok:false,reason:"full",books};
    books[overwriteIndex]=book;
  }else{
    books.push(book);
  }
  saveBooks(books);
  return {ok:true,books,index:books.indexOf(book)};
}
function deleteBook(index){
  const books=loadBooks();
  if(!books[index])return books;
  books.splice(index,1);
  saveBooks(books);
  return books;
}
// 玩家自訂的是副標，書名（結局稱號）不被覆蓋，辨識永遠在。
function renameBook(index,subtitle){
  const books=loadBooks();
  if(books[index]){books[index].subtitle=(subtitle||"").trim();saveBooks(books);}
  return books;
}
// v0.4.1 以前舊書（只有 log、無 segmentIds）：依舊選擇文字還原退役段，
// 不把當初那一世悄悄改寫成主幹化新版。舊版重要事實由選擇門控，照舊還原。
const OLD_VILLAGE_CHOICE_TEXTS=["幫母親整理藥草","問母親衣物內襯的紋路","問母親內襯紋路","到籬笆邊和阿石說話"];
function isOldChapter1Log(log){
  return (log||[]).some(e=>e.t==="choice"&&(
    (e.key==="village"&&OLD_VILLAGE_CHOICE_TEXTS.includes(e.text))
    ||(String(e.key||"").startsWith("clue:")&&String(e.text||"").startsWith("查看了"))));
}
function legacyChapter1SegmentIds(ids,path){
  const oldPattern=path.village==="pattern";
  const oldHerb=path.village==="herbs";
  const oldWhistle=path.clue==="prints";
  const oldMeal=path.clue==="meal";
  const oldArray=path.clue==="array";
  const oldFragment=oldPattern?"v1c01-ruins-fragment-pattern"
    :oldArray?"v1c01-ruins-fragment-array":"v1c01-ruins-fragment-plain";
  const out=[];
  for(const id of ids){
    switch(id){
      case "v1c01-village-spine-basics":
      case "v1c01-activity-spine-signs":
      case "v1c01-ruins-spine-meal":
      case "v1c01-ruins-spine-prints":
      case "v1c01-ruins-spine-array":
      case "v1c01-ruins-fragment-depth":
      case "v1c01-reward-spine-pattern":
        continue;
      case "v1c01-village-herbs-deep": out.push("v1c01-village-herbs"); continue;
      case "v1c01-ruins-linger-meal": out.push("v1c01-ruins-clue-meal"); continue;
      case "v1c01-ruins-linger-prints": out.push("v1c01-ruins-clue-prints"); continue;
      case "v1c01-ruins-linger-array": out.push("v1c01-ruins-clue-array"); continue;
      case "v1c01-ruins-search-doll": out.push("v1c01-ruins-search"); continue;
      case "v1c01-ruins-fragment-spine": out.push(oldFragment); continue;
      case "v1c01-beast-bandage-dark": out.push("v1c01-beast-bandage-cloth"); continue;
      case "v1c01-beast-wound-herbs":
        if(oldHerb||path.spot==="herbs")out.push(id);
        continue;
      case "v1c01-reward-bracer-worn": out.push("v1c01-reward-bracer"); continue;
      case "v1c01-reward-bracer-depth":
        if(oldPattern)out.push("v1c01-reward-bracer-pattern");
        continue;
      case "v1c01-town-ask-ashi":
        if(path.village==="ashi")out.push("v1c01-town-echo-ashi");
        continue;
      case "v1c01-town-echo-ashi-cake": continue;
      case "v1c01-town-echo-prints": if(oldWhistle)out.push(id); continue;
      case "v1c01-town-echo-pattern": if(oldPattern)out.push(id); continue;
      case "v1c01-town-echo-herbs": if(oldHerb)out.push(id); continue;
      case "v1c01-town-echo-meal": if(oldMeal)out.push(id); continue;
      case "v1c01-town-echo-array": if(oldArray)out.push(id); continue;
      case "v1c02-inn-keepsakes-whistle":
        out.push(oldWhistle?id:"v1c02-inn-keepsakes-doll"); continue;
      case "v1c02-inn-herb":
        if(oldHerb||path.spot==="herbs")out.push(id);
        continue;
      case "v1c02-inn-herb-basic":
        if(!(oldHerb||path.spot==="herbs"))out.push("v1c02-inn-medicine");
        continue;
      case "v1c02-ask-spine-strangers-pattern":
        out.push(oldPattern?id:path.equipment==="bracer"
          ?"v1c02-ask-spine-strangers-bracer":"v1c02-ask-spine-strangers-plain");
        continue;
      default: out.push(id);
    }
  }
  return out.filter(id=>ALL_SEGMENTS[id]);
}
function bookSegmentIds(book){
  if(Array.isArray(book.segmentIds)&&book.segmentIds.length){
    return {ids:book.segmentIds.filter(id=>ALL_SEGMENTS[id]),path:normalizeStoryPath(book.path||{})};
  }
  const log=Array.isArray(book.log)?book.log:[];
  const pageEvents=log.filter(e=>e.t==="page");
  if(pageEvents.length&&!log.some(e=>e.t==="choice"||e.t==="scene")){
    const ids=[];
    for(const e of pageEvents){
      const id=LEGACY_PAGE_SEGMENTS[e.id];
      if(id&&!ids.includes(id))ids.push(id);
    }
    return {ids,path:normalizeChapter1Path({upto:"ending"})};
  }
  const hasCh2=log.some(e=>e.t==="scene"&&CHAPTER2_SCENE_ORDER.includes(e.scene))
    ||log.some(e=>e.t==="choice"&&["ask","guest","depart"].includes(e.key))
    ||log.some(e=>e.t==="battle"&&e.key==="innBattle");
  if(hasCh2){
    const path=storyPathFromLog(log,null,book.endingType!=="死亡結局",book.endingId==="chapter2");
    if(book.endingType==="死亡結局"&&book.endingId==="005"){path.deathId="005";path.innBattle="death005";path.upto="c2battle";}
    let ids=segmentIdsForStoryPath(path);
    if(isOldChapter1Log(log))ids=legacyChapter1SegmentIds(ids,path);
    // v0.4.0 舊書（只有 log、無 segmentIds）：依舊選擇文字還原退役段，
    // 不把當初那一世悄悄改寫成新版後堂。
    const askLog=log.find(e=>e.t==="choice"&&e.key==="ask");
    if(askLog&&["問母親走前說了什麼","問帶走母親的人是什麼來歷"].includes(askLog.text)){
      const oldAsk=path.ask==="mother"?["v1c02-ask-open","v1c02-ask-perception-"+path.village,"v1c02-ask-mother","v1c02-ask-close"]
        :["v1c02-ask-open","v1c02-ask-perception-"+path.village,
          (path.village==="pattern"||path.clue==="array")?"v1c02-ask-strangers-pattern":path.equipment==="bracer"?"v1c02-ask-strangers-bracer":"v1c02-ask-strangers-plain",
          "v1c02-ask-close"];
      const out=[];let askInserted=false;
      for(const id of ids){
        const seg=ALL_SEGMENTS[id];
        if(seg&&seg.scene==="c2ask"){if(!askInserted){out.push(...oldAsk);askInserted=true;}continue;}
        if(id==="v1c02-street-return-home"){out.push("v1c02-street-return");continue;}
        if(id==="v1c02-night-press-mother-echo"||id==="v1c02-night-press-strangers-echo")continue;
        if(id==="v1c02-night-pattern-known"&&path.ask==="mother"&&path.village!=="pattern"&&path.clue!=="array"&&path.equipment!=="bracer"){
          out.push("v1c02-night-pattern-plain");continue;
        }
        out.push(id);
      }
      ids=out.filter(id=>ALL_SEGMENTS[id]);
    }
    return {ids,path};
  }
  const path=chapter1PathFromLog(log,book);
  let ids=segmentIdsForChapter1Path(path);
  if(isOldChapter1Log(log))ids=legacyChapter1SegmentIds(ids,path);
  return {ids,path};
}
function assembleBookBlocks(book){
  const blocks=[{kind:"cover",title:book.title,subtitle:book.subtitle||"",meta:(book.coverNote?book.coverNote+"・":"")+book.endingType+"・走到"+book.chapter+"・"+formatBookDate(book.date)}];
  const {ids,path}=bookSegmentIds(book);
  let lastScene=null;
  for(const id of ids){
    const segment=ALL_SEGMENTS[id];
    if(!segment)continue;
    if(segment.scene!==lastScene){
      const heading=segment.scene==="c2ask"&&ids.includes("v1c02-ask-open")?"只答一件":(SCENE_HEADINGS[segment.scene]||segment.scene);
      blocks.push({kind:"heading",text:(SCENE_CHAPTER[segment.scene]||"第一章")+"・"+heading});
      lastScene=segment.scene;
    }
    blocks.push({kind:"para",text:segmentText(id,"novel",path),segmentId:id});
  }
  if(book.endingType==="死亡結局"&&DEATH_ENDINGS[book.endingId]){
    const e=DEATH_ENDINGS[book.endingId];
    blocks.push({kind:"heading",text:e.title});
    for(const par of e.body)blocks.push({kind:"para",text:par});
    blocks.push({kind:"epitaph",text:e.epitaph});
    blocks.push({kind:"para",text:e.survivors});
  }
  return blocks;
}
function formatBookDate(iso){
  const d=new Date(iso);
  if(isNaN(d))return "";
  return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
}
function openBookshelf(){
  bookshelfView={mode:"shelf",bookIndex:null,page:0,pendingBook:null};
  renderBookshelf();
  $("#bookshelfBackdrop").classList.add("open");
  const closer=$("[data-close-bookshelf]");if(closer)closer.focus();
}
function openSaveBook(){
  const info=currentEndingInfo();
  if(!info){showToast("走到結局時，才能把這一世存成一本書。");return;}
  if(state.bookSavedKey===endingKey()){showToast("這一世已經存入書架了。");openBookshelf();return;}
  bookshelfView={mode:"save",bookIndex:null,page:0,pendingBook:null,autoTitle:info.title,coverNote:info.coverNote};
  renderBookshelf();
  $("#bookshelfBackdrop").classList.add("open");
  const input=$("#bookTitleInput");if(input){input.focus();input.select();}
}
function closeBookshelf(){
  $("#bookshelfBackdrop").classList.remove("open");
  $("#app").focus({preventScroll:true});
}
function confirmSaveBook(overwriteIndex){
  const input=$("#bookTitleInput");
  const book=makeBook(input?input.value:"");
  if(!book)return;
  const result=addBook(book,overwriteIndex);
  if(!result.ok){renderBookshelf();return;}
  state.bookSavedKey=endingKey();saveState("已存入書架：《"+book.title+"》");
  bookshelfView={mode:"read",bookIndex:result.index,page:0,pendingBook:null};
  renderBookshelf();
  render();
}
function renderBookshelf(){
  const box=$("#bookshelfContent");
  const books=loadBooks();
  if(bookshelfView.mode==="save"){
    const full=books.length>=BOOKSHELF_MAX;
    box.innerHTML=`<p class="muted">把這一世存成一本書，之後可以在書架上以小說模式重讀你走過的路。書架 ${books.length} / ${BOOKSHELF_MAX} 本，跨存檔保留。</p>
    <p class="book-auto-title">《${esc(bookshelfView.autoTitle||"")}》<span>${esc(bookshelfView.coverNote||"")}</span></p><label class="book-title-label">副標（可留空）<input id="bookTitleInput" type="text" maxlength="40" value="" placeholder="替這一世留一句話"></label>
    ${full?`<p class="muted">書架滿了。選一本覆蓋，或取消——不會自動刪掉任何一本。</p>
    <div class="shelf-grid">${books.map((b,i)=>`<div class="book-slot filled"><strong>《${esc(b.title)}》</strong>${b.subtitle?`<span>${esc(b.subtitle)}</span>`:""}<span>${esc(b.coverNote||b.endingType)}・${esc(b.chapter)}</span><span>${formatBookDate(b.date)}</span><button class="ghost-btn" type="button" data-overwrite-book="${i}">覆蓋這本</button></div>`).join("")}</div>
    <div class="menu"><button class="ghost-btn" type="button" data-cancel-save-book>取消，不存了</button></div>`
    :`<div class="menu"><button class="primary-btn" type="button" data-confirm-save-book>存入書架</button><button class="ghost-btn" type="button" data-cancel-save-book>取消</button></div>`}`;
  }else if(bookshelfView.mode==="read"&&books[bookshelfView.bookIndex]){
    const book=books[bookshelfView.bookIndex];
    const blocks=assembleBookBlocks(book);
    const perPage=3;
    const pages=Math.max(1,Math.ceil(blocks.length/perPage));
    bookshelfView.page=clamp(bookshelfView.page,0,pages-1);
    const slice=blocks.slice(bookshelfView.page*perPage,bookshelfView.page*perPage+perPage);
    const progress=Math.round((bookshelfView.page+1)/pages*100);
    box.innerHTML=`<div class="book-reader">
      ${slice.map(b=>{
        if(b.kind==="cover")return `<div class="book-cover"><div class="kicker">書架上的這一世</div><h3>《${esc(b.title)}》</h3>${b.subtitle?`<p class="book-subtitle">${esc(b.subtitle)}</p>`:""}<p class="muted">${esc(b.meta)}</p></div>`;
        if(b.kind==="heading")return `<h3 class="book-heading">${esc(b.text)}</h3>`;
        if(b.kind==="choice")return `<p class="book-choice">${esc(b.text)}</p>`;
        if(b.kind==="epitaph")return `<div class="epitaph">${esc(b.text)}</div>`;
        return `<p class="book-para">${esc(b.text)}</p>`;
      }).join("")}
      <div class="progress" aria-label="閱讀進度"><i style="width:${progress}%"></i></div>
      <div class="pager"><button class="pager-btn" type="button" data-book-prev ${bookshelfView.page===0?"disabled":""}>上一頁</button><span class="page-count">${bookshelfView.page+1} / ${pages}・${progress}%</span><button class="pager-btn" type="button" data-book-next ${bookshelfView.page>=pages-1?"disabled":""}>下一頁</button></div>
      <label class="book-title-label">副標<input id="bookRenameInput" type="text" maxlength="40" value="${esc(book.subtitle||"")}" placeholder="替這一世留一句話"></label>
      <div class="menu">
        <button class="ghost-btn" type="button" data-rename-book>存副標</button>
        <button class="ghost-btn" type="button" data-back-shelf>回到書架</button>
        <button class="ghost-btn" type="button" data-delete-book>刪除這本</button>
      </div>
    </div>`;
  }else{
    const slots=[];
    for(let i=0;i<BOOKSHELF_MAX;i++){
      const b=books[i];
      slots.push(b?`<button type="button" class="book-slot filled" data-open-book="${i}"><strong>《${esc(b.title)}》</strong>${b.subtitle?`<span>${esc(b.subtitle)}</span>`:""}<span>${esc(b.coverNote||b.endingType)}・走到${esc(b.chapter)}</span><span>${formatBookDate(b.date)}</span></button>`
                   :`<div class="book-slot empty" aria-label="空書格"><span>空書格</span></div>`);
    }
    box.innerHTML=`<p class="muted">書架 ${books.length} / ${BOOKSHELF_MAX} 本。每一本都是你親自走出來的一世，點開以小說模式重讀。</p><div class="shelf-grid">${slots.join("")}</div>`;
  }
  $$("[data-open-book]",box).forEach(b=>b.addEventListener("click",()=>{bookshelfView={mode:"read",bookIndex:Number(b.dataset.openBook),page:0,pendingBook:null};renderBookshelf();}));
  $$("[data-back-shelf]",box).forEach(b=>b.addEventListener("click",()=>{bookshelfView={mode:"shelf",bookIndex:null,page:0,pendingBook:null};renderBookshelf();}));
  $$("[data-book-prev]",box).forEach(b=>b.addEventListener("click",()=>{bookshelfView.page=Math.max(0,bookshelfView.page-1);renderBookshelf();}));
  $$("[data-book-next]",box).forEach(b=>b.addEventListener("click",()=>{bookshelfView.page+=1;renderBookshelf();}));
  $$("[data-confirm-save-book]",box).forEach(b=>b.addEventListener("click",()=>confirmSaveBook()));
  $$("[data-overwrite-book]",box).forEach(b=>b.addEventListener("click",()=>confirmSaveBook(Number(b.dataset.overwriteBook))));
  $$("[data-cancel-save-book]",box).forEach(b=>b.addEventListener("click",()=>{bookshelfView={mode:"shelf",bookIndex:null,page:0,pendingBook:null};renderBookshelf();}));
  $$("[data-rename-book]",box).forEach(b=>b.addEventListener("click",()=>{
    const input=$("#bookRenameInput");
    renameBook(bookshelfView.bookIndex,input?input.value:"");
    showToast("副標已更新。");renderBookshelf();
  }));
  $$("[data-delete-book]",box).forEach(b=>b.addEventListener("click",()=>{
    const book=loadBooks()[bookshelfView.bookIndex];
    if(!book)return;
    showConfirm("刪除《"+book.title+"》？這一世的書會從書架消失，無法復原。",()=>{
      deleteBook(bookshelfView.bookIndex);
      bookshelfView={mode:"shelf",bookIndex:null,page:0,pendingBook:null};
      showToast("已刪除。");renderBookshelf();
    });
  }));
}
