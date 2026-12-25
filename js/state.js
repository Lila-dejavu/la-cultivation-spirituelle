// 狀態與存檔：預設狀態、舊存檔遷移、localStorage 讀寫、卷軸解鎖與選擇記錄。
// 段落拼裝：存檔保留選擇/旗標/資源/關係狀態，書只存段落 ID＋狀態快照。
"use strict";
function defaultState(){
  return {
    version:VERSION,node:"title",resumeNode:null,started:false,completed:false,completedChapter2:false,innBattleResult:null,battleKind:"wolves",
    activity:null,activityDone:[],clues:[],spotDetails:[],clueDetails:[],bond:0,
    choices:{},flags:{},relations:defaultRelations(),memoryTags:{},timeState:{phase:null,halfDays:0,spentActivity:null},foreshadowState:{},appliedSegments:[],journal:[],unlocked:[],
    personality:{courage:0,compassion:0,wit:0,curiosity:0,vigor:0},innDays:[],streetBuy:null,
    resources:{wood:0,forage:0,herb:0,ration:1,silver:0},
    equipment:null,stats:{maxHp:34,atk:12,def:3},
    battleWins:0,wounds:0,battleLosses:0,deathId:null,checkpoint:null,updatedAt:null,storyLog:[],bookSavedKey:null
  };
}
let state=loadState();
let battle=null;
function normalizeDetails(saved,selectedIds,names,detailFor){
  const byId=new Map();
  if(Array.isArray(saved)){
    for(const item of saved){
      if(item&&typeof item==="object"&&selectedIds.includes(item.id)&&typeof item.text==="string"){
        byId.set(item.id,{id:item.id,name:String(item.name||names[item.id]||item.id),text:item.text});
      }
    }
  }
  return selectedIds.map(id=>byId.get(id)||{id,name:names[id]||id,text:detailFor(id)}).filter(item=>item.text);
}
function migrateChoiceEvent(event){
  const e={...event};
  // v0.4.2：第一章選擇改為注意力深度，detailId 不變，文字更新為新版標籤。
  if(e.key==="village"&&e.detailId==="herbs")e.text="陪母親練辨藥";
  if(e.key==="village"&&e.detailId==="pattern")e.text="追問衣領紋路";
  if(e.key==="village"&&e.detailId==="ashi")e.text="去籬笆邊找阿石";
  if(String(e.key||"").startsWith("clue:")){
    const linger={meal:"在灶房停留最久",prints:"在村口停留最久",array:"在焦痕前停留最久"};
    if(linger[e.detailId])e.text=linger[e.detailId];
  }
  // v0.4.1：舊「只答一件」選擇遷移為「後堂追問哪一邊」，detailId 不變。
  if(e.key==="ask"&&e.detailId==="mother")e.text="追問母親留下的話";
  if(e.key==="ask"&&e.detailId==="strangers")e.text="追問袖口青紋的來歷";
  if(e.key==="activity"&&(e.detailId==="hunt"||String(e.text||"").includes("打獵"))){e.detailId="gather";e.text="上山採集山貨";}
  if(String(e.key||"").startsWith("spot:")&&String(e.detailId||"").startsWith("hunt:"))e.detailId="gather:"+String(e.detailId).split(":")[1];
  if(e.key==="beast"&&String(e.text||"").includes("獵物"))e.text="把山貨分一半給小灰";
  return e;
}
function normalizeStoryLog(log){
  if(!Array.isArray(log))return [];
  const out=[];const scenes=new Set();const choiceKeys=new Set();
  const insertScene=scene=>{
    if(scene&&ALL_SCENE_ORDER.includes(scene)&&!scenes.has(scene)){scenes.add(scene);out.push({t:"scene",scene});}
  };
  for(const raw of log){
    if(!raw||typeof raw!=="object"||typeof raw.t!=="string")continue;
    const event=migrateChoiceEvent(raw);
    if(event.t==="page"){
      const segId=LEGACY_PAGE_SEGMENTS[event.id];
      insertScene(segId?CHAPTER1_SEGMENTS[segId].scene:null);continue;
    }
    if(event.t==="scene"){insertScene(event.scene);continue;}
    if(event.t==="choice"){
      insertScene(chapter1ChoiceScene(event.key)||({ask:"c2ask",guest:"c2night",depart:"c2dawn",innDay1:"c2days",innDay2:"c2days",innDay3:"c2days",streetBuy:"c2street"})[event.key]||null);
      if(choiceKeys.has(event.key))continue;
      choiceKeys.add(event.key);out.push(event);continue;
    }
    if(event.t==="battle")insertScene(event.key==="innBattle"?"c2battle":"battleIntro");
    out.push(event);
  }
  return out;
}
function normalizeSave(parsed){
  const base=defaultState();
  if(!parsed||typeof parsed!=="object")return base;
  const activity=parsed.activity==="hunt"?"gather":parsed.activity;
  const activityDone=Array.isArray(parsed.activityDone)?[...new Set(parsed.activityDone.filter(id=>SPOT_NAMES[id]))]:[];
  const clues=Array.isArray(parsed.clues)?[...new Set(parsed.clues.filter(id=>CLUE_NAMES[id]))]:[];
  const choices={...(parsed.choices||{})};
  if(choices.activity&&String(choices.activity).includes("打獵"))choices.activity="上山採集山貨";
  if(choices.beast&&String(choices.beast).includes("獵物"))choices.beast="把山貨分一半給小灰";
  const flags={...(parsed.flags||{})};
  if(!flags.beastCare&&choices.beast){
    if(choices.beast.includes("包紮"))flags.beastCare="bandage";
    else if(choices.beast.includes("食物")||choices.beast.includes("山貨")||choices.beast.includes("乾糧")||choices.beast.includes("糕餅"))flags.beastCare="share";
    else if(choices.beast.includes("取暖"))flags.beastCare="warm";
  }
  if(flags.nightCold&&!flags.nightDone)delete flags.nightCold;
  if(flags.poisonRisk&&!flags.poisonDone&&!flags.woundCareDone)flags.woundHeat=true;
  if(flags.poisonDone)flags.woundCareDone=true;
  delete flags.poisonRisk;delete flags.poisonDone;delete flags.shieldedOnce;
  const journal=(Array.isArray(parsed.journal)?parsed.journal:[]).map(line=>{
    if(typeof line!=="string")return line;
    if(line.includes("嚼到毒草")||line.includes("吐掉毒草"))return "那一夜，清河在溪邊照顧小灰的傷口，守到牠睡穩。";
    if(line.includes("寒夜裡，清河停下來生火"))return "那一夜，清河在溪邊停下來生火，守著小灰等天亮。";
    return line.replaceAll("打獵","採集山貨").replaceAll("獵物","山貨").replaceAll("草坡足跡","草坡獸跡");
  });
  const oldResources=parsed.resources||{};
  const resources={...base.resources,...oldResources,forage:(oldResources.forage||0)+(oldResources.meat||0)};
  delete resources.meat;
  const relations=normalizeRelations(parsed.relations);
  // v0.4.1 遷移：已走過後堂的舊存檔，兩件主線事實補齊（主幹送達），
  // 不重複套用關係/資源效果；新主幹/追問段標記已套用，避免重演。
  const migratedLog=normalizeStoryLog(parsed.storyLog);
  const askEvent=migratedLog.find(e=>e.t==="choice"&&e.key==="ask");
  const askDetail=(askEvent&&askEvent.detailId)||(choices.ask?(String(choices.ask).includes("來歷")?"strangers":"mother"):null);
  const pastAsk=Boolean(askDetail)||["ch2street","ch2night","ch2battleIntro","ch2dawn","ch2ending"].includes(parsed.node)
    ||Boolean(parsed.completedChapter2)||parsed.deathId==="005"
    ||(Array.isArray(parsed.appliedSegments)&&parsed.appliedSegments.some(id=>["v1c02-ask-mother","v1c02-ask-strangers-pattern","v1c02-ask-strangers-bracer","v1c02-ask-strangers-plain"].includes(id)));
  const memoryTags=(parsed.memoryTags&&typeof parsed.memoryTags==="object")?JSON.parse(JSON.stringify(parsed.memoryTags)):{};
  const foreshadowState=(parsed.foreshadowState&&typeof parsed.foreshadowState==="object")?{...parsed.foreshadowState}:{};
  const appliedSegments=Array.isArray(parsed.appliedSegments)?parsed.appliedSegments.filter(id=>ALL_SEGMENTS[id]):[];
  if(pastAsk){
    flags.motherWords=true;flags.strangerPattern=true;
    if(askDetail)choices.ask=askDetail==="strangers"?"追問袖口青紋的來歷":"追問母親留下的話";
    for(let i=0;i<journal.length;i++){
      if(journal[i]==="你的選擇：問母親走前說了什麼")journal[i]="你的選擇：追問母親留下的話";
      if(journal[i]==="你的選擇：問帶走母親的人是什麼來歷")journal[i]="你的選擇：追問袖口青紋的來歷";
    }
    memoryTags.liuniang=(memoryTags.liuniang||[]).filter(t=>t!=="answered-one-question");
    if(!memoryTags.liuniang.includes("told-both"))memoryTags.liuniang.push("told-both");
    const pressTag=askDetail==="strangers"?"pressed-sleeve-pattern":askDetail==="mother"?"pressed-mother-words":null;
    if(pressTag&&!memoryTags.liuniang.includes(pressTag))memoryTags.liuniang.push(pressTag);
    memoryTags.mother=memoryTags.mother||[];
    if(!memoryTags.mother.includes("mother-last-words"))memoryTags.mother.push("mother-last-words");
    for(const thread of ["mother-last-words","stranger-sleeve"])
      if(foreshadowState[thread]==="missed"||!foreshadowState[thread])foreshadowState[thread]="planted";
    const strangersVariant="v1c02-ask-spine-strangers-pattern";
    for(const id of ["v1c02-ask-spine-open","v1c02-ask-spine-mother",strangersVariant,
      askDetail==="strangers"?"v1c02-ask-press-strangers":"v1c02-ask-press-mother","v1c02-ask-close"])
      if(!appliedSegments.includes(id))appliedSegments.push(id);
  }
  // v0.4.2 遷移：進行中舊存檔補齊主幹事實（基本辨認/紋路/三線索/木哨/獸跡/護腕紋路），
  // 不重複給資源或關係；新主幹段標記已套用，避免重演效果。選擇文字更新為深度版。
  const villageTextMap={"幫母親整理藥草":"陪母親練辨藥","問母親衣物內襯的紋路":"追問衣領紋路",
    "問母親內襯紋路":"追問衣領紋路","到籬笆邊和阿石說話":"去籬笆邊找阿石"};
  if(choices.village&&villageTextMap[choices.village])choices.village=villageTextMap[choices.village];
  for(let i=0;i<journal.length;i++){
    if(typeof journal[i]!=="string")continue;
    for(const [oldText,newText] of Object.entries(villageTextMap))
      journal[i]=journal[i].replace("你的選擇："+oldText,"你的選擇："+newText);
    journal[i]=journal[i]
      .replace("你的選擇：查看了桌上的飯菜","你的選擇：在灶房停留最久")
      .replace("你的選擇：查看了村口的腳印","你的選擇：在村口停留最久")
      .replace("你的選擇：查看了地面的焦痕","你的選擇：在焦痕前停留最久");
  }
  const nodeOrder=["title","village","activity","ruins","beast","battleIntro","battle","reward","town","ending",
    "ch2inn","ch2ask","ch2days","ch2street","ch2night","ch2battleIntro","ch2dawn","ch2ending"];
  const nodeIdx=nodeOrder.indexOf(parsed.node);
  const villageEvent=migratedLog.find(e=>e.t==="choice"&&e.key==="village");
  const villageDetail=(villageEvent&&villageEvent.detailId)
    ||(choices.village?(choices.village.includes("辨藥")||choices.village.includes("藥草")?"herbs"
      :choices.village.includes("紋路")?"pattern":"ashi"):null);
  const pastVillageChoice=Boolean(villageDetail)||nodeIdx>nodeOrder.indexOf("village");
  const pastSpot=activityDone.length>0||nodeIdx>nodeOrder.indexOf("activity");
  const pastClue=clues.length>0||nodeIdx>nodeOrder.indexOf("ruins");
  const markApplied=id=>{if(ALL_SEGMENTS[id]&&!appliedSegments.includes(id))appliedSegments.push(id);};
  if(pastVillageChoice){
    flags.herbKnowledge=true;flags.pattern=true;
    if(villageDetail==="herbs"){flags.herbDeep=true;flags.motherHerbs=true;}
    if(villageDetail==="pattern")flags.patternDeep=true;
    markApplied("v1c01-village-spine-basics");
  }
  if(pastSpot){
    flags.beastSignKnowledge=true;
    if(activityDone.includes("tracks"))flags.beastSignDeep=true;
    if(activityDone.includes("herbs"))flags.herbDeep=true;
    markApplied("v1c01-activity-spine-signs");
  }
  if(pastClue){
    flags.ashiWhistle=true;flags.motherDryFood=true;flags.arrayInsight=true;
    if(clues.includes("array"))flags.arrayDeep=true;
    for(const id of ["v1c01-ruins-spine-meal","v1c01-ruins-spine-prints","v1c01-ruins-spine-array",
      "v1c01-ruins-search-doll","v1c01-ruins-fragment-spine"])markApplied(id);
  }
  if(parsed.equipment||nodeIdx>nodeOrder.indexOf("reward")){
    flags.bracerPattern=true;markApplied("v1c01-reward-spine-pattern");
  }
  if(nodeIdx>nodeOrder.indexOf("ch2inn")||parsed.completedChapter2||parsed.deathId==="005"){
    markApplied("v1c02-inn-keepsakes-whistle");
    markApplied(flags.herbDeep?"v1c02-inn-herb":"v1c02-inn-herb-basic");
  }
  // 回主選單不覆寫進度：resumeNode 保存離開前的節點；舊存檔若已停在 title，
  // 依完成狀態推回可繼續的節點，不讓進度變成死路。
  const innDays=(Array.isArray(parsed.innDays)?parsed.innDays:[]).filter(a=>["help","gossip","train","herb"].includes(a)).slice(0,3);
  let personality=(parsed.personality&&typeof parsed.personality==="object")?{...base.personality,...parsed.personality}:null;
  if(!personality){
    personality={...base.personality};
    if(parsed.started){
      try{
        const simPath=storyPathFromLog(migratedLog,choices,parsed.completed,parsed.completedChapter2);
        simPath.innDays=[innDays[0]||null,innDays[1]||null,innDays[2]||null];
        simPath.streetBuy=parsed.streetBuy||null;
        const sim=simulateStoryPath(simPath);
        for(const axis of Object.keys(personality))personality[axis]=sim.state["pers."+axis]||0;
      }catch(e){}
    }
  }
  const resumeNode=(parsed.resumeNode&&parsed.resumeNode!=="title")?parsed.resumeNode:
    (parsed.node&&parsed.node!=="title")?parsed.node:
    parsed.completedChapter2?"ch2ending":parsed.completed?"ending":parsed.deathId?"death":parsed.started?"village":null;
  return {...base,...parsed,version:VERSION,activity,resumeNode,personality,innDays,streetBuy:parsed.streetBuy||null,
    resources,relations,memoryTags,
    timeState:{...base.timeState,...(parsed.timeState||{})},foreshadowState,
    appliedSegments,
    stats:{...base.stats,...(parsed.stats||{})},
    choices,flags,journal,
    unlocked:Array.isArray(parsed.unlocked)?parsed.unlocked:[],
    activityDone,clues,storyLog:migratedLog,bookSavedKey:parsed.bookSavedKey||null,pages:undefined,wounds:0,battleLosses:0,deathId:parsed.deathId||null,checkpoint:parsed.checkpoint?{...normalizeSave({...parsed.checkpoint,checkpoint:null}),checkpoint:null}:null,
    spotDetails:normalizeDetails(null,activityDone,SPOT_NAMES,id=>segmentText("v1c01-spot-"+(activity||"chop")+"-"+id,"play")),
    clueDetails:normalizeDetails(null,clues,{meal:"在灶房停留最久",prints:"在村口停留最久",array:"在焦痕前停留最久"},id=>segmentText("v1c01-ruins-linger-"+id,"play"))
  };
}
function loadState(){
  try{
    const raw=localStorage.getItem(SAVE_KEY);
    if(!raw)return defaultState();
    return normalizeSave(JSON.parse(raw));
  }catch(e){return defaultState();}
}
function saveState(message){
  state.updatedAt=new Date().toISOString();
  try{localStorage.setItem(SAVE_KEY,JSON.stringify(state));}catch(e){}
  if(message)showToast(message);
}
function unlockStory(id){
  const valid=["village","activity","ruins","beast","battleBefore","battleAfter","town","c2inn","c2ask","c2days","c2street","c2night","c2battle","c2dawn"];
  if(valid.includes(id)&&!state.unlocked.includes(id)){
    state.unlocked.push(id);saveState();
  }
}
function recordStoryEvent(event){
  if(!Array.isArray(state.storyLog))state.storyLog=[];
  if(event.t==="scene"&&state.storyLog.some(e=>e.t==="scene"&&e.scene===event.scene))return;
  if(event.t==="choice"&&state.storyLog.some(e=>e.t==="choice"&&e.key===event.key))return;
  state.storyLog.push(event);
}
function recordChoice(key,text,detailId){
  state.choices[key]=text;
  const line="你的選擇："+text;
  if(!state.journal.includes(line))state.journal.push(line);
  recordStoryEvent({t:"choice",key,text,detailId:detailId||null});
  saveState();
}
function recordJournal(text){
  if(!state.journal.includes(text))state.journal.push(text);
  saveState();
}

// 把段落的型別化效果套用到遊玩中的存檔（與結局書拼裝共用同一份 effects 宣告）。
// 每段只套用一次（appliedSegments 防重複渲染/連點造成資源重複增減）。
function applySegmentEffectsToState(segmentId){
  const segment=ALL_SEGMENTS[segmentId];
  if(!segment||!Array.isArray(segment.effects))return false;
  if(!Array.isArray(state.appliedSegments))state.appliedSegments=[];
  if(state.appliedSegments.includes(segmentId))return false;
  const path=storyPathFromState(state);
  const typed=chapter1InitialTypedState({...path,relations:state.relations});
  for(const [key,def] of Object.entries(STORY_STATE_SCHEMA.keys))
    if(!(key in typed))typed[key]=cloneData(def.initial);
  typed["choice.ask"]=path.ask;typed["choice.guest"]=path.guest;
  typed["choice.innDay1"]=(path.innDays||[])[0]||null;typed["choice.innDay2"]=(path.innDays||[])[1]||null;
  typed["choice.innDay3"]=(path.innDays||[])[2]||null;typed["choice.streetBuy"]=path.streetBuy||null;
  for(const axis of ["courage","compassion","wit","curiosity","vigor"])
    typed["pers."+axis]=(state.personality&&state.personality[axis])||0;
  typed["choice.depart"]=path.depart;typed["choice.innBattle"]=path.innBattle;
  typed["progress.completedChapter2"]=Boolean(state.completedChapter2);
  typed["resource.wood"]=state.resources.wood||0;
  typed["resource.forage"]=state.resources.forage||0;
  typed["resource.herb"]=state.resources.herb||0;
  typed["resource.ration"]=state.resources.ration||0;
  typed["resource.silver"]=state.resources.silver||0;
  for(const [char,axes] of Object.entries(state.relations||{}))
    for(const [axis,stage] of Object.entries(axes||{}))typed["rel."+char+"."+axis]=stage;
  for(const [thread,value] of Object.entries(state.foreshadowState||{}))typed["foreshadow."+thread]=value;
  if(state.timeState){typed["time.phase"]=state.timeState.phase;typed["time.halfDays"]=state.timeState.halfDays||0;}
  const flagSeed={"knowledge.sanxiu":"sanxiu","knowledge.lingshi":"lingshi","knowledge.innRule":"innRule",
    "knowledge.motherWords":"motherWords","knowledge.strangerPattern":"strangerPattern",
    "item.woodenToken":"woodenToken","item.oldCloak":"oldCloak","item.routePass":"routePass",
    "item.motherMedicine":"motherMedicine"};
  for(const [key,flag] of Object.entries(flagSeed))if(state.flags[flag])typed[key]=true;
  for(const key of Object.keys(STORY_STATE_SCHEMA.keys))
    if(key.startsWith("flag.")&&state.flags[key.slice(5)]!==undefined)typed[key]=state.flags[key.slice(5)];
  if(state.flags.shareSource)typed["flag.shareSource"]=state.flags.shareSource;
  if(state.flags.warmSource)typed["flag.warmSource"]=state.flags.warmSource;
  if(state.flags.bandageHerbs)typed["flag.bandageHerbs"]=true;
  if(state.flags.woundHeat)typed["flag.woundHeat"]=true;
  for(const [char,tags] of Object.entries(state.memoryTags||{}))typed["memory."+char]=[...tags];
  applyEffects(typed,segment.effects,STORY_STATE_SCHEMA);
  for(const thread of segment.plants||[])applyEffect(typed,{type:"foreshadow",id:thread,action:"plant"},STORY_STATE_SCHEMA);
  for(const thread of segment.paysOff||[])applyEffect(typed,{type:"foreshadow",id:thread,action:"payoff"},STORY_STATE_SCHEMA);
  state.resources={wood:typed["resource.wood"],forage:typed["resource.forage"],herb:typed["resource.herb"],ration:typed["resource.ration"],silver:typed["resource.silver"]||0};
  const flagMap={"knowledge.herb":"herbKnowledge","knowledge.herbDeep":"herbDeep","knowledge.pattern":"pattern",
    "knowledge.patternDeep":"patternDeep","knowledge.array":"arrayInsight","knowledge.arrayDeep":"arrayDeep",
    "knowledge.beastSign":"beastSignKnowledge","knowledge.beastSignDeep":"beastSignDeep",
    "knowledge.patternFragment":"patternFragment","knowledge.bracerPattern":"bracerPattern",
    "item.motherHerbs":"motherHerbs","item.ashiCake":"ashiCake","item.ashiWhistle":"ashiWhistle",
    "item.motherDryFood":"motherDryFood","item.fragment":"fragment","item.ataoDoll":"ataoDoll",
    "item.motherBundle":"motherBundle","item.motherNote":"motherNote",
    "knowledge.sanxiu":"sanxiu","knowledge.lingshi":"lingshi","knowledge.innRule":"innRule",
    "knowledge.motherWords":"motherWords","knowledge.strangerPattern":"strangerPattern",
    "item.woodenToken":"woodenToken","item.oldCloak":"oldCloak","item.routePass":"routePass",
    "item.motherMedicine":"motherMedicine"};
  for(const [key,flag] of Object.entries(flagMap))if(typed[key])state.flags[flag]=true;
  for(const key of Object.keys(typed))if(key.startsWith("flag."))state.flags[key.slice(5)]=typed[key];
  state.personality=state.personality||{courage:0,compassion:0,wit:0,curiosity:0,vigor:0};
  for(const axis of Object.keys(state.personality))state.personality[axis]=typed["pers."+axis]||0;
  state.relations=relationsFromTypedState(typed);
  state.memoryTags={};
  for(const char of Object.keys(STORY_RELATIONS))state.memoryTags[char]=typed["memory."+char]||[];
  state.timeState={phase:typed["time.phase"],halfDays:typed["time.halfDays"],spentActivity:typed["time.spentActivity"]};
  state.foreshadowState={};
  for(const thread of Object.keys(STORY_FORESHADOWING))state.foreshadowState[thread]=typed["foreshadow."+thread];
  state.appliedSegments.push(segmentId);
  return true;
}
