// 主程式：渲染入口、事件綁定、選擇處理、全域監聽、啟動。最後載入。
"use strict";
let toastTimer=null;
let pendingConfirm=null;
function showConfirm(message,onConfirm){
  pendingConfirm=onConfirm;
  $("#confirmText").textContent=message;
  $("#confirmBackdrop").classList.add("open");
  $("#confirmNo").focus();
}
function closeConfirm(confirmed){
  $("#confirmBackdrop").classList.remove("open");
  const cb=pendingConfirm;pendingConfirm=null;
  if(confirmed&&cb)cb();
}
function showToast(message){
  const t=$("#toast");clearTimeout(toastTimer);t.classList.remove("show");t.textContent=message;
  requestAnimationFrame(()=>t.classList.add("show"));
  $("#liveRegion").textContent=message;
  toastTimer=setTimeout(()=>{t.classList.remove("show");t.textContent="";},2600);
}
function go(node){
  state.node=node;state.started=true;if(node!=="title")state.resumeNode=node;
  if(node==="battleIntro"||node==="ch2battleIntro")state.checkpoint=JSON.parse(JSON.stringify({...state,checkpoint:null,deathId:null}));
  if(node==="ch2battleIntro")state.battleKind="inn";
  if(node==="battleIntro")state.battleKind="wolves";
  saveState();render();
  window.scrollTo({top:0,behavior:"smooth"});
  $("#app").focus({preventScroll:true});
}
function render(){
  const app=$("#app");
  // 只記錄到過的場景供結局書展開小說全文；遊玩畫面不顯示小說分頁、選擇不鎖定。
  if(NOVEL_SCENE_ORDER.includes(state.node))recordStoryEvent({t:"scene",scene:state.node});
  const nodeScene2={ch2inn:"c2inn",ch2ask:"c2ask",ch2days:"c2days",ch2street:"c2street",ch2night:"c2night",ch2battleIntro:"c2battle",ch2dawn:"c2dawn",ch2ending:"c2dawn"};
  if(nodeScene2[state.node])recordStoryEvent({t:"scene",scene:nodeScene2[state.node]});
  const views={title:viewTitle,village:viewVillage,activity:viewActivity,ruins:viewRuins,beast:viewBeast,battleIntro:viewBattleIntro,battle:viewBattle,reward:viewReward,town:viewTown,ending:viewEnding,death:viewDeath,
    ch2inn:viewCh2Inn,ch2ask:viewCh2Ask,ch2days:viewCh2Days,ch2street:viewCh2Street,ch2night:viewCh2Night,ch2battleIntro:viewCh2BattleIntro,ch2dawn:viewCh2Dawn,ch2ending:viewCh2Ending};
  app.innerHTML=(views[state.node]||viewTitle)();
  bindCommon();
  if(state.node==="battle")bindBattle();
}
// 夜裡的選擇：等天亮，或連夜往山外走。後者直接走向死亡敘事，事前不另給停手選項。
function chooseNight(k){
  if(k==="wait"){applySegmentEffectsToState("v1c01-beast-dawn");state.flags.nightDone=true;recordStoryEvent({t:"choice",key:"night",text:"等天亮再走",detailId:"wait"});recordJournal("那一夜，清河等天亮才走。");saveState();render();}
  if(k==="walk"){recordStoryEvent({t:"choice",key:"night",text:"連夜往山外走",detailId:"walk"});recordJournal("清河抱著小灰，連夜往山外走。");triggerDeath("002");}
}
// 小灰傷口發熱時的選擇：摘溪邊草葉敷上，或抱牠到溪邊清洗。前者直接走向死亡敘事。
function chooseHerb(k){
  if(k==="wash"){applySegmentEffectsToState("v1c01-beast-wash");state.flags.woundCareDone=true;state.flags.woundHeat=false;recordStoryEvent({t:"choice",key:"herb",text:"抱小灰到溪邊清洗",detailId:"wash"});recordJournal("小灰傷口發熱，清河抱牠到溪邊清洗，守到牠睡穩。");saveState();render();}
  if(k==="leaves"){recordStoryEvent({t:"choice",key:"herb",text:"摘溪邊草葉替小灰敷上",detailId:"leaves"});recordJournal("小灰傷口發熱，清河摘了溪邊草葉替牠敷上。");triggerDeath("003");}
}
function bindCommon(){
  const root=$("#app");
  $$("[data-go]",root).forEach(b=>b.addEventListener("click",()=>go(b.dataset.go)));
  $$("[data-open-codex]",root).forEach(b=>b.addEventListener("click",openCodex));
  $$("[data-death-retry]",root).forEach(b=>b.addEventListener("click",retryFromCheckpoint));
  $$("[data-death-new]",root).forEach(b=>b.addEventListener("click",()=>{state=defaultState();state.started=true;state.node="village";state.resumeNode="village";battle=null;unlockStory("village");saveState("新的一世開始，圖鑑保留。");render();window.scrollTo({top:0,behavior:"smooth"});}));
  $$("[data-night-choice]",root).forEach(b=>b.addEventListener("click",()=>chooseNight(b.dataset.nightChoice)));
  $$("[data-herb-choice]",root).forEach(b=>b.addEventListener("click",()=>chooseHerb(b.dataset.herbChoice)));
  $$("[data-open-bookshelf]",root).forEach(b=>b.addEventListener("click",()=>openBookshelf()));
  $$("[data-save-book]",root).forEach(b=>b.addEventListener("click",()=>openSaveBook()));
  $$("[data-open-scroll]",root).forEach(b=>b.addEventListener("click",openScroll));
  $$("[data-open-checker]",root).forEach(b=>b.addEventListener("click",openChecker));
  $$("[data-close-scroll]",root).forEach(b=>b.addEventListener("click",closeScroll));
  $$("[data-save-now]",root).forEach(b=>b.addEventListener("click",()=>saveState("已存檔，重新整理也能繼續。")));
  $$("[data-go-title]",root).forEach(b=>b.addEventListener("click",()=>{state.node="title";saveState();render();window.scrollTo({top:0,behavior:"smooth"});}));
  const ng=$("#newGameBtn");if(ng)ng.addEventListener("click",startNewGame);
  $$("[data-village-choice]",root).forEach(b=>b.addEventListener("click",()=>{
    if(state.choices.village)return;
    const effect=b.dataset.effect;
    recordChoice("village",b.dataset.villageChoice,effect);
    applySegmentEffectsToState("v1c01-village-spine-basics");
    applySegmentEffectsToState(villageDeepSegmentId(effect));
    recordJournal(segPlay(villageDeepSegmentId(effect)));
    saveState();render();
  }));
  $$("[data-activity]",root).forEach(b=>b.addEventListener("click",()=>{
    if(state.activity)return;
    state.activity=b.dataset.activity;state.activityDone=[];state.spotDetails=[];
    recordChoice("activity",state.activity==="chop"?"上山砍柴":"上山採集山貨",state.activity);
    applySegmentEffectsToState("v1c01-activity-"+state.activity);
    recordJournal(segPlay("v1c01-activity-"+state.activity));
    unlockStory("activity");saveState();render();
  }));
  $$("[data-activity-spot]",root).forEach(b=>b.addEventListener("click",()=>{
    const id=b.dataset.activitySpot;
    if(state.activityDone.includes(id)||state.activityDone.length>=1)return;
    state.activityDone.push(id);
    applySegmentEffectsToState("v1c01-spot-"+state.activity+"-"+id);
    const detail=segPlay("v1c01-spot-"+state.activity+"-"+id);
    state.spotDetails.push({id,name:SPOT_NAMES[id],text:detail});
    recordStoryEvent({t:"choice",key:"spot:"+id,text:"去了"+SPOT_NAMES[id],detailId:state.activity+":"+id});recordJournal("上山時去了"+SPOT_NAMES[id]+"。"+detail);
    saveState();render();
    showToast("天色漸暗，該回家了。");
  }));
  $$("[data-clue]",root).forEach(b=>b.addEventListener("click",()=>{
    const id=b.dataset.clue;
    if(state.clues.includes(id)||state.clues.length>=1)return;
    state.clues.push(id);
    for(const spineId of ["v1c01-ruins-spine-meal","v1c01-ruins-spine-prints","v1c01-ruins-spine-array"])
      applySegmentEffectsToState(spineId);
    applySegmentEffectsToState("v1c01-ruins-linger-"+id);
    const detail=segPlay("v1c01-ruins-linger-"+id);
    const lingerName={meal:"在灶房停留最久",prints:"在村口停留最久",array:"在焦痕前停留最久"}[id];
    state.clueDetails.push({id,name:lingerName,text:detail});
    recordStoryEvent({t:"choice",key:"clue:"+id,text:lingerName,detailId:id});recordJournal("廢墟裡"+lingerName+"。"+detail);
    saveState();render();
  }));
  $$("[data-beast-choice]",root).forEach(b=>b.addEventListener("click",()=>{
    if(state.choices.beast)return;
    const kind=b.dataset.beastChoice;
    state.flags.beastCare=kind;state.bond=2;
    if(kind==="bandage")recordChoice("beast","先替小灰包紮傷口",kind);
    if(kind==="share"){
      if(state.flags.ashiPromise&&state.resources.ration>0)recordChoice("beast","把阿石的糕餅分給小灰",kind);
      else if(state.resources.forage>0)recordChoice("beast","把採到的山貨分給小灰",kind);
      else if(state.resources.ration>0)recordChoice("beast","把乾糧分一半給小灰",kind);
      else recordChoice("beast","把最後的食物分給小灰",kind);
    }
    if(kind==="warm")recordChoice("beast","抱著小灰在火邊取暖",kind);
    applySegmentEffectsToState("v1c01-beast-"+kind);
    recordJournal(segPlay("v1c01-beast-"+kind));
    unlockStory("beast");
    state.checkpoint=JSON.parse(JSON.stringify({...state,checkpoint:null,deathId:null}));
    saveState();render();
  }));
  $$("[data-equip]",root).forEach(b=>b.addEventListener("click",()=>equipItem(b.dataset.equip)));
  $$("[data-inn-day]",root).forEach(b=>b.addEventListener("click",()=>{
    const act=b.dataset.innDay;
    if(!Array.isArray(state.innDays))state.innDays=[];
    if(state.innDays.length>=3)return;
    const slot=state.innDays.length+1;
    const repeat=state.innDays.includes(act);
    state.innDays.push(act);
    recordChoice("innDay"+slot,"客棧空檔："+INN_ACTIVITIES[act].name+(repeat?"（再去一次）":""),act);
    applySegmentEffectsToState("v1c02-day"+slot+"-"+act+(repeat&&slot>1?"-again":""));
    saveState();render();
  }));
  $$("[data-street-buy]",root).forEach(b=>b.addEventListener("click",()=>{
    if(state.streetBuy)return;
    const id=b.dataset.streetBuy;
    state.streetBuy=id;
    recordChoice("streetBuy",{ration:"花五十文買兩份乾糧",medicine:"花六十文買傷藥",save:"街市省錢，什麼都不買"}[id],id);
    applySegmentEffectsToState("v1c02-street-buy-"+id);
    saveState();render();
  }));
  $$("[data-ch2-choice]",root).forEach(b=>b.addEventListener("click",()=>{
    const [key,value]=b.dataset.ch2Choice.split(":");
    if(state.choices[key])return;
    const texts={ask:{mother:"追問母親留下的話",strangers:"追問袖口青紋的來歷"},
      guest:{hide:"拉開門閂，把敲門的人藏進柴房",ignore:"裝作沒聽見後門的敲門聲"},
      depart:{stay:"留下來幫柳娘修屋頂",leave:"天亮就走，跟商隊往東"}};
    recordChoice(key,texts[key][value],value);
    const segId={ask:value==="mother"?"v1c02-ask-press-mother":"v1c02-ask-press-strangers",
      guest:value==="hide"?"v1c02-night-hide":"v1c02-night-ignore",
      depart:value==="stay"?"v1c02-dawn-stay":"v1c02-dawn-leave"}[key];
    if(segId)applySegmentEffectsToState(segId);
    saveState();render();
  }));
}
function startNewGame(){
  const begin=()=>{
    state=defaultState();state.started=true;state.node="village";state.resumeNode="village";battle=null;
    unlockStory("village");saveState("新旅程開始。");render();
  };
  if(state.started)showConfirm("開始新遊戲會覆寫目前進度與故事卷軸，確定嗎？書架與未竟之路圖鑑會保留。",begin);
  else begin();
}

document.addEventListener("click",e=>{
  const opener=e.target.closest("[data-open-scroll]");
  if(opener&&!opener.closest("#app"))openScroll();
  const closer=e.target.closest("[data-close-scroll]");
  if(closer)closeScroll();
  const checkerOpener=e.target.closest("[data-open-checker]");
  if(checkerOpener&&!checkerOpener.closest("#app"))openChecker();
  const checkerCloser=e.target.closest("[data-close-checker]");
  if(checkerCloser)closeChecker();
  const codexOpener=e.target.closest("[data-open-codex]");
  if(codexOpener&&!codexOpener.closest("#app"))openCodex();
  const codexCloser=e.target.closest("[data-close-codex]");
  if(codexCloser)closeCodex();
  const saver=e.target.closest("[data-save-now]");
  if(saver&&!saver.closest("#app"))saveState("已存檔，重新整理也能繼續。");
  const shelfOpener=e.target.closest("[data-open-bookshelf]");
  if(shelfOpener&&!shelfOpener.closest("#app"))openBookshelf();
  const shelfCloser=e.target.closest("[data-close-bookshelf]");
  if(shelfCloser)closeBookshelf();
  const titleBtn=e.target.closest("[data-go-title]");
  if(titleBtn&&!titleBtn.closest("#app")){state.node="title";saveState();render();}
});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&$("#confirmBackdrop").classList.contains("open"))closeConfirm(false);
  else if(e.key==="Escape"&&$("#codexBackdrop").classList.contains("open"))closeCodex();
  else if(e.key==="Escape"&&$("#bookshelfBackdrop").classList.contains("open"))closeBookshelf();
  else if(e.key==="Escape"&&$("#checkerBackdrop").classList.contains("open"))closeChecker();
  else if(e.key==="Escape"&&$("#scrollBackdrop").classList.contains("open"))closeScroll();
});
$("#scrollBackdrop").addEventListener("click",e=>{
  if(e.target.id==="scrollBackdrop")closeScroll();
});
$("#checkerBackdrop").addEventListener("click",e=>{
  if(e.target.id==="checkerBackdrop")closeChecker();
});
$("#codexBackdrop").addEventListener("click",e=>{
  if(e.target.id==="codexBackdrop")closeCodex();
});
$("#bookshelfBackdrop").addEventListener("click",e=>{
  if(e.target.id==="bookshelfBackdrop")closeBookshelf();
});
$("#confirmYes").addEventListener("click",()=>closeConfirm(true));
$("#confirmNo").addEventListener("click",()=>closeConfirm(false));
$("#confirmBackdrop").addEventListener("click",e=>{
  if(e.target.id==="confirmBackdrop")closeConfirm(false);
});

// 全路徑檢查：列舉第一章全部選擇組合，逐條拼裝並驗證段落/洩漏/物品知識/時間/POV/字數。
function validateChapter1Paths(){
  const errors=[];let min=Infinity,max=0,count=0;
  const forbidden=["靈獸","修仙","傳送陣","打獵","獵物","樹根的凹處","臉色就變了"];
  // 主幹事實全路徑都在；深度標記只出現在把空檔花在那邊的路徑。
  const spineMarkers=["止血的草葉邊有細齒","傍晚見","阿石的木哨","焦痕上的青紋","乾糧包"];
  const branchMarkers={
    herbs:["葉背帶紫斑"],pattern:["娘繡著好看的"],ashi:["熱騰騰的糕餅等你"]
  };
  for(const village of ["herbs","pattern","ashi"])
  for(const activity of ["chop","gather"])
  for(const spot of activity==="chop"?["pine","slope","herbs"]:["tracks","berries","herbs"])
  for(const clue of ["meal","prints","array"])
  for(const beast of ["bandage","share","warm"])
  for(const equipment of ["blade","bracer"]){
    count++;
    const derived=deriveChapter1State({village,activity,spot,clue,beast,herb:derivedHerb(beast,derived0(village,activity,spot,clue,beast))});
    function derived0(v,a,sp,cl,be){return deriveChapter1State({village:v,activity:a,spot:sp,clue:cl,beast:be});}
    function derivedHerb(be,d){return d.woundHeat?"wash":null;}
    const herb=derived.woundHeat?"wash":null;
    const path=normalizeChapter1Path({village,activity,spot,clue,beast,herb,night:"wait",equipment,battle:"win",battleTurns:6,completed:true,upto:"ending"});
    const ids=segmentIdsForChapter1Path(path);
    for(const id of ids)if(!CHAPTER1_SEGMENTS[id])errors.push(count+": missing "+id);
    const novel=ids.map(id=>segmentText(id,"novel",path)).join("\n");
    const cjk=(novel.match(/[\u3400-\u9fff]/g)||[]).length;
    min=Math.min(min,cjk);max=Math.max(max,cjk);
    for(const word of forbidden)if(novel.includes(word))errors.push(count+": forbidden "+word);
    for(const marker of spineMarkers)
      if(!novel.includes(marker))errors.push(count+": spine fact missing "+marker);
    for(const [v,markers] of Object.entries(branchMarkers)){
      const present=markers.some(m=>novel.includes(m));
      if(v===village&&!present)errors.push(count+": village depth missing "+v);
      if(v!==village&&present)errors.push(count+": village depth leakage "+v);
    }
    if(!novel.includes("護腕")||!novel.includes("一模一樣"))errors.push(count+": bracer pattern spine missing");
    if(activity==="chop"&&novel.includes("巡山採集"))errors.push(count+": gather leakage");
    if(activity==="gather"&&novel.includes("他去砍柴"))errors.push(count+": chop leakage");
    if(!novel.includes("阿石的木哨"))errors.push(count+": whistle spine missing");
    const lingerMarkers={meal:"在桌邊停留最久",prints:"在村口停留最久",array:"在焦痕前停留最久"};
    for(const [c,marker] of Object.entries(lingerMarkers)){
      if(c===clue&&!novel.includes(marker))errors.push(count+": linger missing "+c);
      if(c!==clue&&novel.includes(marker))errors.push(count+": linger leakage "+c);
    }
    if(beast!=="bandage"&&novel.includes("撕下衣角，替小灰包紮"))errors.push(count+": bandage leakage");
    if(beast!=="share"&&novel.includes("把食物分成兩份"))errors.push(count+": share leakage");
    if(beast!=="warm"&&novel.includes("抱著小灰在火邊取暖"))errors.push(count+": warm leakage");
    if(equipment==="blade"&&novel.includes("帶走了青紋護腕"))errors.push(count+": bracer leakage");
    if(equipment==="bracer"&&novel.includes("帶走了舊獵刀"))errors.push(count+": blade leakage");
    const bundleIdx=novel.indexOf("獵人遺留的包袱");
    const equipIdx=novel.indexOf(equipment==="blade"?"帶走了舊獵刀":"帶走了青紋護腕");
    if(!(bundleIdx>=0&&equipIdx>bundleIdx))errors.push(count+": equipment order");
    if(!novel.includes("等了三天")&&!novel.includes("等了你整整三天"))errors.push(count+": timeline");
    if(!novel.includes("沈素心"))errors.push(count+": mother name");
    if(novel.includes("狼屍")||novel.includes("殺死什麼東西"))errors.push(count+": wolves killed");
    const sceneIdx=ids.map(id=>NOVEL_SCENE_ORDER.indexOf(CHAPTER1_SEGMENTS[id].scene));
    for(let i=1;i<sceneIdx.length;i++)if(sceneIdx[i]<sceneIdx[i-1])errors.push(count+": scene order");
  }
  return {paths:count,minBookCjk:min,maxBookCjk:max,errors};
}
window.__LINGXIU_TEST__={CHAPTER2_SEGMENTS,ALL_SEGMENTS,ALL_SCENE_ORDER,STORY_STATE_SCHEMA,STORY_SLOT_BUDGETS,STORY_FORESHADOWING,STORY_RELATIONS,CHAPTER2_STATE_BUDGET,CHAPTER2_KNOWLEDGE_MATRIX,CHAPTER2_CHOICES,CHAPTER1_STATE_BUDGET,CHAPTER1_KNOWLEDGE_MATRIX,CHAPTER1_CHOICES,CHAPTER1_RETIRED_SEGMENTS,CHAPTER2_RETIRED_SEGMENTS,STORY_STATE_BUDGET,STORY_KNOWLEDGE_MATRIX,STORY_CHOICES,simulateStoryPath,segmentIdsForStoryPath,storyPathFromState,storyPathFromLog,enumerateStoryPaths,validateStoryArchitecture,affectedPathCount,makeInnBattle,finishInnBattle,viewCh2Inn,viewCh2Ask,viewCh2Days,viewCh2Street,personalityLabel,PERSONALITY_AXES,endingDirectionLine,viewCh2Night,viewCh2BattleIntro,viewCh2Dawn,viewCh2Ending,CHAPTER1_SEGMENTS,CHAPTER1_FLOW,CHAPTER1_STATE_SCHEMA,CHAPTER1_SLOT_BUDGETS,CHAPTER1_FORESHADOWING,CHAPTER1_RELATIONS,evalCondition,applyEffects,validateCondition,validateEffects,conditionContradictions,simulateChapter1Path,validateChapter1Architecture,chapter1EnumeratePaths,chapter1CheckerData,checkerHtml,normalizeRelations,defaultRelations,relationStageLabel,applySegmentEffectsToState,LEGACY_PAGE_SEGMENTS,segmentIdsForChapter1Path,chapter1PathFromState,chapter1PathFromLog,deriveChapter1State,normalizeChapter1Path,segmentText,validateChapter1Paths,NOVEL_SCENE_ORDER,SCENE_HEADINGS,DEATH_ENDINGS,DEATH_CODEX,loadCodex,unlockDeath,triggerDeath,viewDeath,scriptTextStats,bondLabel,calcDamage,terrainAt,terrainCost,terrainDef,hexDistance,hexNeighbors,offsetToAxial,BOARD_W,BOARD_H,makeBattle,reachableTiles,defaultState,normalizeSave,normalizeStoryLog,VERSION,viewVillage,viewActivity,viewRuins,viewBeast,viewBattleIntro,viewReward,viewTown,viewEnding,render,renderedHtml:()=>$("#app").innerHTML,setState:next=>{state=normalizeSave(next);battle=null;return state;},getState:()=>state,setBattle:b=>{battle=b;},getBattle:()=>battle,viewBattle,onTileClick,selectUnit,hexAtBoardPoint,hexCenterPx,enemyAct,checkBattleEnd,chooseNight,chooseHerb,loadBooks,addBook,deleteBook,renameBook,makeBook,assembleBookBlocks,currentEndingInfo,endingKey,BOOKSHELF_MAX,recordStoryEvent,scrollHtml,scrollRecordEntries};
render();
if(typeof location!=="undefined"&&(new URLSearchParams(location.search).get("dev")==="1"||new URLSearchParams(location.search).get("checker")==="1"))openChecker();
