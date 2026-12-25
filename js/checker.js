// 作者路線檢查器（開發用，非玩家功能）：條件/效果、目前狀態還差什麼、反查、
// 可達性、槽位預算、伏筆台帳與一致性警告。玩家卷軸仍只有模糊定性紀錄。
// 入口：網址加 ?dev=1（玩家首頁不出現，避免劇透）。
"use strict";
function chapter1CheckerData(currentState){
  const schema=CHAPTER1_STATE_SCHEMA;
  const validation=validateChapter1Architecture();
  const path=chapter1PathFromState(currentState||{});
  const sim=simulateChapter1Path(path);
  const typed=sim.state;
  const selectedIds=new Set(sim.ids);
  // 反查：每個狀態鍵由哪些段落設定、被哪些段落判定；選擇鍵由玩家選擇點設定。
  const reverse={};
  const entry=key=>reverse[key]||(reverse[key]={key,label:schema.keys[key]?schema.keys[key].label:key,setBy:[],checkedBy:[]});
  for(const key of Object.keys(schema.keys))entry(key);
  const choiceSetters={
    "choice.village":"玩家選擇・出門前空檔花在哪","choice.activity":"玩家選擇・上山做什麼",
    "choice.spot":"玩家選擇・上山地點","choice.clue":"玩家選擇・廢墟停留最久處",
    "choice.beast":"玩家選擇・照顧小灰","choice.herb":"玩家選擇・傷口發熱",
    "choice.night":"玩家選擇・夜裡","choice.equipment":"玩家選擇・裝備",
    "choice.battle":"戰棋戰鬥結果","progress.scene":"流程推進","progress.completed":"流程推進","death.id":"死亡觸發"
  };
  for(const [key,who] of Object.entries(choiceSetters))entry(key).setBy.push(who);
  for(const segment of Object.values(CHAPTER1_SEGMENTS)){
    const keys=effectKeys(segment.effects);
    for(const key of keys.sets)entry(key).setBy.push(segment.id);
    for(const thread of segment.plants||[])entry("foreshadow."+thread).setBy.push(segment.id+"（埋）");
    for(const thread of segment.paysOff||[])entry("foreshadow."+thread).setBy.push(segment.id+"（收）");
    for(const thread of segment.missed||[])entry("foreshadow."+thread).setBy.push(segment.id+"（錯過版）");
    const checked=new Set(conditionLeaves(segment.when).map(c=>c.key));
    for(const key of keys.checks)checked.add(key);
    for(const req of segment.requires||[])for(const leaf of conditionLeaves(req))checked.add(leaf.key);
    for(const key of checked)entry(key).checkedBy.push(segment.id);
  }
  const segments=Object.values(CHAPTER1_SEGMENTS).map(segment=>{
    const met=evalCondition(segment.when,typed);
    return {
      id:segment.id,scene:segment.scene,kind:segment.kind,slotType:segment.slotType,retired:Boolean(segment.retired),
      when:segment.when,effects:segment.effects,
      whenText:describeCondition(segment.when,schema),
      effectsText:(segment.effects||[]).map(e=>describeEffect(e,schema)),
      plants:segment.plants||[],paysOff:segment.paysOff||[],missed:segment.missed||[],
      requiresText:(segment.requires||[]).map(r=>describeCondition(r,schema)),
      met,selected:selectedIds.has(segment.id),
      missing:missingConditions(segment.when,typed).map(c=>describeCondition(c,schema)),
      reachCount:validation.reachCount[segment.id]||0,
      reachable:Boolean(segment.retired)||(validation.reachCount[segment.id]||0)>0
    };
  });
  const relations={};
  for(const [char,rel] of Object.entries(CHAPTER1_RELATIONS)){
    relations[char]={label:rel.label,axes:{}};
    for(const [axis,def] of Object.entries(rel.axes)){
      const stage=typed["rel."+char+"."+axis]||0;
      relations[char].axes[axis]={label:def.label,stage,stageLabel:def.stages[stage]};
    }
    relations[char].memory=(typed["memory."+char]||[]).map(tag=>CHAPTER1_MEMORY_TAGS[tag]||tag);
  }
  return {
    version:VERSION,path,typedState:typed,selectedIds:sim.ids,segments,
    reverseLookup:Object.values(reverse),relations,
    slotBudgets:CHAPTER1_SLOT_BUDGETS,foreshadowing:CHAPTER1_FORESHADOWING,
    errors:validation.errors,warnings:validation.warnings,openThreads:validation.openThreads,
    unreachable:validation.unreachable,pathsChecked:validation.pathsChecked,
    completePaths:validation.completePaths,deathPaths:validation.deathPaths,
    slotViolations:validation.slotViolations,
    prerequisiteViolations:validation.prerequisiteViolations,
    foreshadowViolations:validation.foreshadowViolations
  };
}
function checkerValueText(value){
  if(value===null||value===undefined)return "無";
  if(Array.isArray(value))return value.length?value.join("、"):"（空）";
  return String(value);
}
let _storyValidationCache=null;
function storyCheckerViewData(){
  if(!_storyValidationCache)_storyValidationCache=validateStoryArchitecture();
  const validation=_storyValidationCache;
  const schema=STORY_STATE_SCHEMA;
  const path=storyPathFromState(state);
  const sim=simulateStoryPath(path);
  const typed=sim.state;
  const selectedIds=new Set(sim.segmentIds);
  const reverse={};
  const entry=key=>reverse[key]||(reverse[key]={key,label:schema.keys[key]?schema.keys[key].label:key,setBy:[],checkedBy:[]});
  for(const key of Object.keys(schema.keys))entry(key);
  const choiceSetters={
    "choice.village":"玩家選擇・出門前空檔花在哪","choice.activity":"玩家選擇・上山做什麼",
    "choice.spot":"玩家選擇・上山地點","choice.clue":"玩家選擇・廢墟停留最久處",
    "choice.beast":"玩家選擇・照顧小灰","choice.herb":"玩家選擇・傷口發熱",
    "choice.night":"玩家選擇・夜裡","choice.equipment":"玩家選擇・裝備",
    "choice.battle":"戰棋戰鬥結果","progress.scene":"流程推進","progress.completed":"流程推進","death.id":"死亡觸發",
    "choice.ask":"玩家選擇・後堂追問哪一邊","choice.guest":"玩家選擇・後門敲門",
    "choice.depart":"玩家選擇・天亮留或走","choice.innBattle":"客棧夜襲戰棋結果",
    "choice.innDay1":"玩家選擇・客棧空檔一","choice.innDay2":"玩家選擇・客棧空檔二","choice.innDay3":"玩家選擇・客棧空檔三","choice.streetBuy":"玩家選擇・街市花費",
    "progress.completedChapter2":"流程推進","flag.fragmentShownSearchers":"夜襲戰棋使用碎塊"
  };
  for(const [key,who] of Object.entries(choiceSetters))entry(key).setBy.push(who);
  for(const segment of Object.values(ALL_SEGMENTS)){
    const keys=effectKeys(segment.effects);
    for(const key of keys.sets)entry(key).setBy.push(segment.id);
    for(const thread of segment.plants||[])entry("foreshadow."+thread).setBy.push(segment.id+"（埋）");
    for(const thread of segment.paysOff||[])entry("foreshadow."+thread).setBy.push(segment.id+"（收）");
    for(const thread of segment.missed||[])entry("foreshadow."+thread).setBy.push(segment.id+"（錯過版）");
    const checked=new Set(conditionLeaves(segment.when).map(c=>c.key));
    for(const key of keys.checks)checked.add(key);
    for(const req of segment.requires||[])for(const leaf of conditionLeaves(req))checked.add(leaf.key);
    for(const m of (segment.card&&segment.card.mentions)||[])
      for(const leaf of conditionLeaves(m.requires))checked.add(leaf.key);
    for(const key of checked)entry(key).checkedBy.push(segment.id);
  }
  const segments=Object.values(ALL_SEGMENTS).map(segment=>{
    const met=evalCondition(segment.when,typed);
    return {
      id:segment.id,scene:segment.scene,kind:segment.kind,slotType:segment.slotType,retired:Boolean(segment.retired),
      whenText:describeCondition(segment.when,schema),
      effectsText:(segment.effects||[]).map(e=>describeEffect(e,schema)),
      plants:segment.plants||[],paysOff:segment.paysOff||[],missed:segment.missed||[],
      requiresText:(segment.requires||[]).map(r=>describeCondition(r,schema)),
      card:segment.card||null,
      met,selected:selectedIds.has(segment.id),
      missing:missingConditions(segment.when,typed).map(c=>describeCondition(c,schema)),
      reachable:Boolean(segment.retired)||!validation.unreachable.includes(segment.id)
    };
  });
  const relations={};
  for(const [char,rel] of Object.entries(STORY_RELATIONS)){
    relations[char]={label:rel.label,axes:{}};
    for(const [axis,def] of Object.entries(rel.axes)){
      const stage=typed["rel."+char+"."+axis]||0;
      relations[char].axes[axis]={label:def.label,stage,stageLabel:def.stages[stage]};
    }
    relations[char].memory=(typed["memory."+char]||[]).map(tag=>STORY_MEMORY_TAGS[tag]||tag);
  }
  return {validation,path,typedState:typed,selectedIds:sim.segmentIds,segments,
    reverseLookup:Object.values(reverse),relations,
    slotBudgets:STORY_SLOT_BUDGETS,foreshadowing:STORY_FORESHADOWING,
    errors:validation.errors,warnings:validation.warnings,openThreads:validation.openThreads,
    unreachable:validation.unreachable,pathsChecked:validation.pathCount,
    slotViolations:validation.slotViolations,
    prerequisiteViolations:validation.mentionViolations,
    foreshadowViolations:validation.foreshadowViolations,
    clockViolations:validation.clockViolations};
}
function checkerHtml(){
  const data=storyCheckerViewData();
  const sceneGroups=ALL_SCENE_ORDER.map(scene=>{
    const segs=data.segments.filter(s=>s.scene===scene);
    if(!segs.length)return "";
    const budget=data.slotBudgets[scene]||{};
    return `<section class="checker-group"><h3>${esc(SCENE_CHAPTER[scene])}・${esc(SCENE_HEADINGS[scene]||scene)}（${esc(scene)}）</h3>
    <p class="muted">槽位預算：branch ≤ ${budget.branch}・reaction ≤ ${budget.reaction}・callback ≤ ${budget.callback}・ambient ≤ ${budget.ambient}</p>
    ${segs.map(s=>`<details class="checker-seg">
      <summary><code>${esc(s.id)}</code> <span class="checker-badge">${esc(s.slotType)}</span>
      <span class="checker-badge ${s.selected?"ok":s.met?"met":"missing"}">${s.selected?"本世已選":s.met?"條件已滿足":"還差條件"}</span>
      <span class="checker-badge ${s.reachable?"ok":"bad"}">${s.retired?"退役（舊書保留）":s.reachable?"可達":"不可達"}</span></summary>
      ${s.card?`<p><strong>段落卡：</strong>${esc(s.card.purpose)}<br><span class="muted">時鐘 ${esc(s.card.clock.when)}・${esc(s.card.clock.place)}・在場 ${esc(s.card.clock.present.join("、"))}${s.card.knowledge.length?"・知識變化 "+esc(s.card.knowledge.join("；")):""}<br>因果：${esc(s.card.causalPrev)} → ${esc(s.card.causalNext)}</span></p>`:""}
      <p><strong>條件 when：</strong>${esc(s.whenText)}</p>
      ${s.missing.length?`<p><strong>還差：</strong>${esc(s.missing.join("；"))}</p>`:""}
      <p><strong>效果 effects：</strong>${s.effectsText.length?esc(s.effectsText.join("；")):"（無）"}</p>
      ${s.requiresText.length?`<p><strong>使用前須已取得：</strong>${esc(s.requiresText.join("；"))}</p>`:""}
      ${(s.plants.length||s.paysOff.length||s.missed.length)?`<p><strong>伏筆：</strong>${esc([
        ...s.plants.map(t=>"埋 "+t),...s.paysOff.map(t=>"收 "+t),...s.missed.map(t=>"錯過版 "+t)].join("；"))}</p>`:""}
    </details>`).join("")}</section>`;
  }).join("");
  const reverseRows=data.reverseLookup.map(r=>{
    const budget=STORY_STATE_BUDGET[r.key];
    return `<details class="checker-seg">
    <summary><code>${esc(r.key)}</code> ${esc(r.label)}<span class="muted">・目前值 ${esc(checkerValueText(data.typedState[r.key]))}</span></summary>
    <p><strong>由誰設定：</strong>${r.setBy.length?esc([...new Set(r.setBy)].join("、")):"（無）"}</p>
    <p><strong>被誰判定：</strong>${r.checkedBy.length?esc([...new Set(r.checkedBy)].join("、")):"（無）"}</p>
    ${budget?`<p><strong>狀態預算：</strong>設定 ${esc(budget.setter)}；判定 ${esc(budget.checker)}；回收 ${esc(budget.payoff)}；失效 ${esc(budget.expiry)}</p>`:""}
  </details>`;}).join("");
  const relationRows=Object.values(data.relations).map(rel=>`<li><strong>${esc(rel.label)}</strong>：${
    Object.values(rel.axes).map(a=>esc(a.label)+"「"+esc(a.stageLabel)+"」").join("・")
  }${rel.memory.length?"<br><span class=\"muted\">記住："+esc(rel.memory.join("；"))+"</span>":""}</li>`).join("");
  const threadRows=Object.entries(data.foreshadowing).map(([id,t])=>`<li><strong>${esc(t.label)}</strong>（${esc(id)}）${
    t.openAfterChapter?"・<span class=\"checker-badge\">開放到後續章節</span>":"・本章回收"
  }<br><span class="muted">埋：${esc(t.plantSegments.join("、")||"無")}；收：${esc(t.payoffSegments.join("、")||"無")}${
    t.missedSegments.length?"；錯過版："+esc(t.missedSegments.join("、")):""}。${esc(t.note)}</span></li>`).join("");
  const knowledgeRows=Object.entries(STORY_KNOWLEDGE_MATRIX).map(([id,row])=>
    `<li><strong>${esc(row.fact)}</strong>（${esc(id)}）<br><span class="muted">清河：${esc(row.qinghe)}；配角：${esc(row.others)}；玩家：${esc(row.player)}；來源：${esc(row.source)}</span></li>`).join("");
  const choiceRows=Object.entries(STORY_CHOICES).map(([id,def])=>
    `<li><strong>${esc(def.label)}</strong>（${esc(id)}）${Object.entries(def.options).map(([opt,o])=>
      `<br><span class="muted">${esc(opt)}：即時 ${esc(o.immediate)}；回響 ${esc(o.echo)}；錯過 ${esc(o.missed)}</span>`).join("")}</li>`).join("");
  return `
  <section class="checker-summary">
    <p class="muted">開發用工具，玩家不會在遊戲流程中看到條件門檻。資料與選段引擎共用同一份型別化宣告；第二章依最低錯誤率規程登記段落卡、場景時鐘、狀態預算與知識矩陣。</p>
    <div class="status-row">
      <span class="tag">段落 <strong>${data.segments.length}</strong></span>
      <span class="tag">列舉路徑 <strong>${data.pathsChecked}</strong>（第一章 324 × 第二章選擇/結果 ＋ 死亡）</span>
      <span class="tag">錯誤 <strong>${data.errors.length}</strong></span>
      <span class="tag">警告 <strong>${data.warnings.length}</strong></span>
      <span class="tag">不可達 <strong>${data.unreachable.length}</strong></span>
      <span class="tag">槽位違規 <strong>${data.slotViolations}</strong></span>
      <span class="tag">提及先用後取 <strong>${data.prerequisiteViolations}</strong></span>
      <span class="tag">伏筆未埋先收 <strong>${data.foreshadowViolations}</strong></span>
      <span class="tag">時鐘倒退 <strong>${data.clockViolations}</strong></span>
    </div>
    <p><strong>目前這一世：</strong>${esc(JSON.stringify({
      village:data.path.village,activity:data.path.activity,spot:data.path.spot,clue:data.path.clue,
      beast:data.path.beast,equipment:data.path.equipment,ask:data.path.ask,guest:data.path.guest,
      depart:data.path.depart,innBattle:data.path.innBattle,upto:data.path.upto,deathId:data.path.deathId}))}</p>
    <p><strong>本世已選段落（${data.selectedIds.length}）：</strong><span class="muted">${esc(data.selectedIds.join("、")||"尚未開始")}</span></p>
    ${data.errors.length?`<div class="checker-alert bad"><strong>錯誤</strong><ul>${data.errors.map(e=>`<li>${esc(e)}</li>`).join("")}</ul></div>`
      :`<div class="checker-alert ok">一致性檢查通過：無未知狀態鍵、無條件矛盾、無槽位超預算、無知識/物品先用後取、無伏筆未埋先收、無場景時鐘倒退。</div>`}
    ${data.warnings.length?`<div class="checker-alert"><strong>警告</strong><ul>${data.warnings.map(w=>`<li>${esc(w)}</li>`).join("")}</ul></div>`:""}
    <h3>關係（多軸定性，玩家只看描述）</h3><ul class="checker-list">${relationRows}</ul>
    <h3>選擇登記（即時後果／回響／錯過版本）</h3><ul class="checker-list">${choiceRows}</ul>
    <h3>知識矩陣（誰知道什麼）</h3><ul class="checker-list">${knowledgeRows}</ul>
    <h3>伏筆台帳</h3><ul class="checker-list">${threadRows}</ul>
    <h3>開放伏筆（預期之後章節回收，不是錯誤）</h3>
    <ul class="checker-list">${data.openThreads.map(id=>`<li><strong>${esc(data.foreshadowing[id].label)}</strong>：${esc(data.foreshadowing[id].note)}</li>`).join("")}</ul>
  </section>
  <h3 class="checker-heading">段落條件與效果</h3>${sceneGroups}
  <h3 class="checker-heading">狀態鍵反查（誰設定／誰判定／狀態預算）</h3>${reverseRows}`;
}
function openChecker(){
  $("#checkerContent").innerHTML=checkerHtml();
  $("#checkerBackdrop").classList.add("open");
  const closer=$("[data-close-checker]");if(closer)closer.focus();
}
function closeChecker(){
  $("#checkerBackdrop").classList.remove("open");
  $("#app").focus({preventScroll:true});
}
