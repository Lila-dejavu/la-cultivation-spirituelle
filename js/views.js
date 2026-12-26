// 場景畫面渲染：標題、村莊、上山、廢墟、小灰、戰前、戰後換裝、小鎮、結尾。
"use strict";
function art(kind,label,sub){
  const images={village:"assets/village.webp",ruins:"assets/ruins.webp",beast:"assets/beast.webp",wolves:"assets/wolves.webp",town:"assets/inn.webp",mountain:"assets/village.webp",title:"assets/village.webp"};
  const src=images[kind]||images.title;
  return `<div class="scene-art"><img src="${src}" alt="" loading="lazy" decoding="async">
    <div class="scene-label"><strong>${esc(label)}</strong><span>${esc(sub)}</span></div>
  </div>`;
}
// 小灰親近程度只以定性描述呈現（多軸關係的親近/信任階），不顯示數字。
function bondLabel(bond,met){
  const relation=bond===undefined?(state.relations&&state.relations.xiaohui):bond;
  const hasMet=met===undefined?Boolean(state.choices&&state.choices.beast):met;
  if(!hasMet)return "尚未相遇";
  const closeness=typeof relation==="number"?relation:Math.max(relation&&relation.closeness||0,relation&&relation.trust||0);
  if(closeness>=2)return "緊緊跟著你";
  if(closeness>=1)return "願意靠近你";
  return "還很怕生";
}
function detailBlock(title,text){
  return `<div class="choice-detail"><strong>${esc(title)}</strong><p>${esc(text)}</p></div>`;
}
function statusTags(){
  const eq=state.equipment?state.equipment.name:"尚未換裝";
  return `<div class="status-row" aria-label="目前狀態">
    <span class="tag">主角 <strong>沈清河</strong></span>
    <span class="tag">生命 <strong>${state.stats.maxHp}</strong></span>
    <span class="tag">攻擊 <strong>${state.stats.atk}</strong></span>
    <span class="tag">防禦 <strong>${state.stats.def}</strong></span>
    <span class="tag">裝備 <strong>${esc(eq)}</strong></span>
    <span class="tag">小灰 <strong>${bondLabel(state.relations.xiaohui,Boolean(state.choices.beast||state.unlocked.includes("beast")))}</strong></span>
    <span class="tag">銅錢 <strong>${state.resources.silver||0} 文</strong></span>
    <span class="tag">藥草 <strong>${state.resources.herb||0}</strong></span>
    <span class="tag">乾糧 <strong>${state.resources.ration||0}</strong></span>
    <span class="tag">柴火 <strong>${state.resources.wood||0}</strong></span>
    <span class="tag">故事卷軸 <strong>${state.unlocked.length} 頁</strong></span>
  </div>`;
}
// 遊玩畫面只渲染段落的遊玩版長度；小說版全文只進結局書，不在此分頁、不鎖選擇。
function segPlay(id){const t=ALL_SEGMENTS[id]?.play;return Array.isArray(t)?t.map(b=>Array.isArray(b)?b[b.length-1]:b).join("\n"):String(t||"");}
function segPlayHtml(id){const t=ALL_SEGMENTS[id]?.play;if(Array.isArray(t))return playBlocks(t);return `<p>${esc(String(t||""))}</p>`;}
function playBlock(block){
  if(!block)return "";
  if(block[0]==="dialogue")return `<div class="dialogue"><b>${esc(block[1])}：</b>${esc(block[2])}</div>`;
  if(block[0]==="note")return `<div class="note">${esc(block[1]).replace(/\n/g,"<br>")}</div>`;
  return `<p>${esc(block[1])}</p>`;
}
function playBlocks(blocks){return (blocks||[]).map(playBlock).join("");}
function viewTitle(){
  const resumeNode=state.resumeNode||(state.node!=="title"?state.node:null);
  const canContinue=state.started&&Boolean(resumeNode);
  const continueLabel=state.completedChapter2?"繼續查看第二章結尾":state.completed&&resumeNode==="ending"?"繼續第二章":"繼續旅程";
  return `<section class="hero">
    <img class="hero-art" src="assets/village.webp" alt="青溪村清晨，母親與少年整理藥草" decoding="async">
    <div class="hero-copy">
      <div class="kicker">水墨・第一、二章</div>
      <h1>未竟之路</h1>
      <p class="subtitle">山村少年回家時，村莊已成廢墟，村民不知去向。只剩一塊不知名的碎塊，和一隻受傷弱小的小獸，陪他走出大山，尋找母親與真相。</p>
      <div class="menu">
        <button class="primary-btn" id="newGameBtn" type="button">開始新遊戲</button>
        ${canContinue?`<button class="ghost-btn" type="button" data-go="${esc(resumeNode)}">${continueLabel}</button>`:""}
        <button class="ghost-btn" type="button" data-open-scroll>故事卷軸</button>
        <button class="ghost-btn" type="button" data-open-codex>未竟之路圖鑑</button>
        <button class="ghost-btn" type="button" data-open-bookshelf>書架</button>
      </div>
      <div class="seal" aria-hidden="true">未竟</div>
      <p class="muted">${VERSION}</p>
    </div>
  </section>
  <section class="grid" aria-label="遊戲特色">
    <article class="card"><h2>同一個人生，不同的路</h2><p class="muted">每天把時間花在哪、錢花在哪、危險時護不護人，都會改變清河成為什麼樣的人，也改變故事往哪裡走。</p></article>
    <article class="card"><h2>戰棋盤</h2><p class="muted">護送誰、敵人為什麼來、輸了失去什麼，開打前都說清楚。善良不是口號，是戰場上的選擇。</p></article>
    <article class="card"><h2>故事卷軸</h2><p class="muted">整理這一世走過的場景、選擇與結果。還沒走到的路，不會先劇透。</p></article>
  </section>
  ${state.started?`<section class="card"><h2>目前存檔</h2>${statusTags()}<p class="muted">進度會保存在這台裝置的瀏覽器裡，重新整理後可繼續。</p></section>`:""}`;
}
function villageDeepSegmentId(village){
  return village==="herbs"?"v1c01-village-herbs-deep":"v1c01-village-"+(village||"herbs");
}
function viewVillage(){
  unlockStory("village");
  applySegmentEffectsToState("v1c01-village-spine-basics");
  return `<section class="scene">${art("village","青溪村的清晨","母親的伏筆・出發之前")}
  <article class="card story">
    <div class="kicker">第一章・山村日常</div><h2>出門之前</h2>${statusTags()}
    ${segPlayHtml("v1c01-village-open-01")}${segPlayHtml("v1c01-village-open-02")}${segPlayHtml("v1c01-village-spine-basics")}
    <p>出門前只剩一點空檔。你把空檔花在哪裡？</p>
    ${state.choices.village?`${detailBlock(state.choices.village,segPlay(villageDeepSegmentId(chapter1PathFromState(state).village)))}
    <p class="muted">卷軸記：清河把這個清晨記在了心裡。他成為什麼樣的人，正在一點點定下來。</p>
    <div class="menu"><button class="primary-btn" type="button" data-go="activity">背起柴刀，上山</button></div>`:`<div class="choices">
      <button class="choice-btn" type="button" data-effect="herbs" data-village-choice="陪母親練辨藥"><strong>陪母親練辨藥</strong></button>
      <button class="choice-btn" type="button" data-effect="ashi" data-village-choice="去籬笆邊找阿石"><strong>去籬笆邊找阿石</strong></button>
      <button class="choice-btn" type="button" data-effect="pattern" data-village-choice="追問衣領紋路"><strong>追問衣領紋路</strong></button>
    </div>`}
  </article></section>`;
}
function viewActivity(){
  if(!state.activity){
    return `<section class="scene">${art("mountain","上山","砍柴或採集・互動教學")}
    <article class="card story"><div class="kicker">第一章・上山</div><h2>今天做什麼？</h2>${statusTags()}
    ${segPlayHtml("v1c01-activity-open")}
    <div class="choices">
      <button class="choice-btn" type="button" data-activity="chop"><strong>砍柴</strong></button>
      <button class="choice-btn" type="button" data-activity="gather"><strong>採集山貨</strong></button>
    </div></article></section>`;
  }
  const spots=state.activity==="chop"?[
    ["pine","松樹枯枝"],["slope","向陽山坡"],["herbs","溪邊藥草"]
  ]:[
    ["tracks","草坡獸跡"],["berries","灌木叢"],["herbs","溪邊藥草"]
  ];
  const done=state.activityDone.length;
  const ready=done>=1;
  return `<section class="scene">${art("mountain",state.activity==="chop"?"砍柴":"採集山貨","天色有限・只能去一個地方")}
  <article class="card story"><div class="kicker">上山取捨</div><h2>${state.activity==="chop"?"收集柴火":"採集山貨"}</h2>${statusTags()}
  ${segPlayHtml("v1c01-activity-"+state.activity)}${applySegmentEffectsToState("v1c01-activity-spine-signs")?segPlayHtml("v1c01-activity-spine-signs"):segPlayHtml("v1c01-activity-spine-signs")}
  <p>日頭偏西之前，你只來得及去一個地方。選了這裡，另外兩處的收穫這一世就錯過了。</p>
  <div class="progress" aria-label="上山進度"><i style="width:${Math.min(done,1)*100}%"></i></div>
  <div class="choices">${spots.map(([id,name])=>{
    const isDone=state.activityDone.includes(id);
    const missed=ready&&!isDone;
    return `<button class="choice-btn" type="button" data-activity-spot="${id}" ${isDone||ready?"disabled":""}><strong>${isDone?"✓ ":missed?"這一世錯過了・":""}${name}</strong></button>`;
  }).join("")}</div>
  ${state.spotDetails.map(item=>detailBlock(item.name,item.text)).join("")}
  ${ready?segPlayHtml("v1c01-activity-close")+`<div class="menu"><button class="primary-btn" type="button" data-go="ruins">傍晚回家</button></div>`:""}
  </article></section>`;
}
function viewRuins(){
  unlockStory("ruins");
  const clues=[
    ["meal","在灶房停留最久"],["prints","在村口停留最久"],["array","在焦痕前停留最久"]
  ];
  const ready=state.clues.length>=1;
  for(const id of ["v1c01-ruins-spine-meal","v1c01-ruins-spine-prints","v1c01-ruins-spine-array"])
    applySegmentEffectsToState(id);
  const depth=(state.flags.patternDeep||state.flags.arrayDeep)?segPlayHtml("v1c01-ruins-fragment-depth"):"";
  return `<section class="scene">${art("ruins","回家的路斷了","廢墟調查・不明碎塊")}
  <article class="card story"><div class="kicker">第一章・廢墟</div><h2>村莊不見了</h2>${statusTags()}
  ${segPlayHtml("v1c01-ruins-open")}
  ${chapter1PathFromState(state).village==="ashi"?segPlayHtml("v1c01-ruins-echo-ashi"):""}
  ${segPlayHtml("v1c01-ruins-spine-meal")}${segPlayHtml("v1c01-ruins-spine-prints")}${segPlayHtml("v1c01-ruins-spine-array")}
  <p>三處都看過了。餘火還在悶燒，天也快黑了。你在哪一處停留最久？</p>
  <div class="choices">${clues.map(([id,name])=>{
    const found=state.clues.includes(id);
    return `<button class="choice-btn" type="button" data-clue="${id}" ${found||ready?"disabled":""}><strong>${found?"✓ ":""}${name}</strong></button>`;
  }).join("")}</div>
  ${state.clueDetails.map(item=>detailBlock(item.name,item.text)).join("")}
  ${ready?segPlayHtml("v1c01-ruins-search-doll")+segPlayHtml("v1c01-ruins-fragment-spine")+depth+segPlayHtml("v1c01-ruins-resolve")+`
  <div class="menu"><button class="primary-btn" type="button" data-go="beast">收好碎塊，離開廢墟</button></div>`:""}
  </article></section>`;
}
function viewBeast(){
  unlockStory("beast");
  const helped=Boolean(state.choices.beast);
  return `<section class="scene">${art("beast","小灰","受傷弱小・彼此扶持")}
  <article class="card story"><div class="kicker">第一章・第一名隊友</div><h2>溪邊的小獸</h2>${statusTags()}
  ${segPlayHtml("v1c01-beast-open")}
  ${!helped?`<p>你只能先做一件事。</p><div class="choices">
    <button class="choice-btn" type="button" data-beast-choice="bandage"><strong>先替牠包紮</strong></button>
    <button class="choice-btn" type="button" data-beast-choice="share"><strong>分食物給牠</strong></button>
    <button class="choice-btn" type="button" data-beast-choice="warm"><strong>抱著牠在火邊取暖</strong></button>
  </div>`:`${detailBlock(state.choices.beast,segPlay("v1c01-beast-"+state.flags.beastCare))}
  ${segPlayHtml(state.flags.beastCare==="bandage"?(state.flags.bandageHerbs?"v1c01-beast-bandage-herbs":"v1c01-beast-bandage-dark"):state.flags.beastCare==="share"?"v1c01-beast-share-"+(state.flags.shareSource||"ration"):"v1c01-beast-warm-"+(state.flags.warmSource||"twigs"))}
  ${segPlayHtml("v1c01-beast-name")}
  <p class="muted">卷軸記：危險時先護住弱小的——清河這一世的方向，往這裡偏了一點。</p>
  ${state.flags.woundHeat&&!state.flags.woundCareDone?segPlayHtml("v1c01-beast-wound-heat")+segPlayHtml("v1c01-beast-wound-herbs")+`
  <div class="choices">
    <button class="choice-btn" type="button" data-herb-choice="leaves"><strong>摘溪邊草葉敷上</strong></button>
    <button class="choice-btn" type="button" data-herb-choice="wash"><strong>抱牠到溪邊清洗</strong></button>
  </div>`:!state.flags.nightDone?`${state.flags.woundCareDone?detailBlock("抱牠到溪邊清洗",segPlay("v1c01-beast-wash")):""}${segPlayHtml("v1c01-beast-night")}
  <div class="choices">
    <button class="choice-btn" type="button" data-night-choice="wait"><strong>等天亮再走</strong></button>
    <button class="choice-btn" type="button" data-night-choice="walk"><strong>連夜往山外走</strong></button>
  </div>`:`<div class="menu"><button class="primary-btn" type="button" data-go="battleIntro">帶著小灰，往山外走</button></div>`}`}
  </article></section>`;
}
function viewBattleIntro(){
  unlockStory("battleBefore");
  return `<section class="scene">${art("wolves","山路上的狼群","戰棋教學・保護小灰")}
  <article class="card story"><div class="kicker">第一章・戰棋戰鬥</div><h2>不能讓牠再受傷</h2>${statusTags()}
  ${segPlayHtml("v1c01-battle-open")}
  <p class="muted">${esc(state.flags.beastCare?segPlay("v1c01-battle-echo-"+state.flags.beastCare):"")}</p>
  <div class="grid">
    <article class="card"><h3>怎麼移動</h3><p class="muted">點選清河或小灰，墨色暈開的格子就是可移動範圍。樹林和溪流移動消耗較高，岩石不能通過。</p></article>
    <article class="card"><h3>地形</h3><p class="muted">站在樹林裡防禦 +2；溪流會拖慢腳步；岩石擋路，也能擋住狼群路線。</p></article>
    <article class="card"><h3>勝利條件</h3><p class="muted">擊退全部山狼，帶小灰走出這段山路。</p></article>
  </div>
  <div class="menu"><button class="primary-btn" type="button" data-go="battle">進入戰棋盤</button></div>
  </article></section>`;
}
const EQUIPMENT={
  blade:{id:"blade",name:"舊獵刀",desc:"獵人遺留的短刀，刀口還利。攻擊 +3。",delta:{atk:3}},
  bracer:{id:"bracer",name:"青紋護腕",desc:"內側繡著和衣物相近的青色紋路。防禦 +2，生命上限 +6。",delta:{def:2,maxHp:6}}
};
function viewReward(){
  unlockStory("battleAfter");
  if(state.equipment){
    return `<section class="scene">${art("beast","走出大山","裝備已換上")}
    <article class="card story"><div class="kicker">第一章・戰後</div><h2>換上${esc(state.equipment.name)}</h2>${statusTags()}
    ${segPlayHtml(state.equipment.id==="bracer"?"v1c01-reward-bracer-worn":"v1c01-reward-blade")}${state.equipment.id==="bracer"&&state.flags.patternDeep?segPlayHtml("v1c01-reward-bracer-depth"):""}${segPlayHtml("v1c01-reward-travel")}
    <div class="menu"><button class="primary-btn" type="button" data-go="town">前往小鎮客棧</button></div></article></section>`;
  }
  return `<section class="scene">${art("wolves","走出大山","取得第一件裝備")}
  <article class="card story"><div class="kicker">第一章・戰後</div><h2>選擇一件裝備換上</h2>${statusTags()}
  ${segPlayHtml("v1c01-battle-win")}${segPlayHtml("v1c01-reward-open")}${applySegmentEffectsToState("v1c01-reward-spine-pattern")?segPlayHtml("v1c01-reward-spine-pattern"):segPlayHtml("v1c01-reward-spine-pattern")}
  <div class="equip-grid">
    ${Object.values(EQUIPMENT).map(item=>`<article class="card">
      <h3>${item.name}</h3><p class="muted">${item.desc}</p>
      <div class="statline"><span>攻擊</span><span>${state.stats.atk} → <strong>${state.stats.atk+(item.delta.atk||0)}</strong> ${item.delta.atk?`<span class="delta">+${item.delta.atk}</span>`:""}</span></div>
      <div class="statline"><span>防禦</span><span>${state.stats.def} → <strong>${state.stats.def+(item.delta.def||0)}</strong> ${item.delta.def?`<span class="delta">+${item.delta.def}</span>`:""}</span></div>
      <div class="statline"><span>生命上限</span><span>${state.stats.maxHp} → <strong>${state.stats.maxHp+(item.delta.maxHp||0)}</strong> ${item.delta.maxHp?`<span class="delta">+${item.delta.maxHp}</span>`:""}</span></div>
      <div class="menu"><button class="primary-btn" type="button" data-equip="${item.id}">換上${item.name}</button></div>
    </article>`).join("")}
  </div></article></section>`;
}
function equipItem(id){
  const item=EQUIPMENT[id];if(!item||state.equipment)return;
  applySegmentEffectsToState("v1c01-reward-spine-pattern");
  state.equipment={id:item.id,name:item.name};
  state.stats.atk+=item.delta.atk||0;
  state.stats.def+=item.delta.def||0;
  state.stats.maxHp+=item.delta.maxHp||0;
  recordChoice("equipment","換上第一件裝備："+item.name,item.id);
  applySegmentEffectsToState(item.id==="bracer"?"v1c01-reward-bracer-worn":"v1c01-reward-blade");
  saveState("已換上"+item.name+"，數值已更新。");
  render();
}
function viewTown(){
  unlockStory("town");
  return `<section class="scene">${art("town","母親留下的布包","小鎮客棧・第一章結尾")}
  <article class="card story"><div class="kicker">第一章・小鎮客棧</div><h2>她等了你三天</h2>${statusTags()}
  ${segPlayHtml("v1c01-town-open")}${segPlayHtml("v1c01-town-timeline")}${segmentIdsForChapter1Path(chapter1PathFromState(state)).filter(id=>id.startsWith("v1c01-town-echo-")||id==="v1c01-town-ask-ashi").map(id=>segPlayHtml(id)).join("")}${segPlayHtml("v1c01-town-bundle")}
  <div class="menu"><button class="primary-btn" type="button" data-go="ending">完成第一章</button><button class="ghost-btn" type="button" data-open-scroll>打開故事卷軸</button></div>
  </article></section>`;
}
function viewEnding(){
  state.completed=true;unlockStory("town");saveState();
  return `<section class="scene">${art("town","第一章完","山村少年・旅程開始")}
  <article class="card story"><div class="kicker">第一章完結</div><h2>活下去，來找我</h2>${statusTags()}
  ${segPlayHtml("v1c01-ending-inn")}
  <div class="grid">
    <article class="card"><h3>你的選擇</h3><p class="muted">${state.journal.length?state.journal.map(esc).join("<br>"):"尚未記錄選擇。"}</p></article>
    <article class="card"><h3>隊友</h3><p class="muted">小灰・${bondLabel()}<br>弱小，受傷，但陪你走出大山。</p></article>
    <article class="card"><h3>裝備</h3><p class="muted">${state.equipment?esc(state.equipment.name):"尚未換裝"}<br>攻擊 ${state.stats.atk}・防禦 ${state.stats.def}・生命 ${state.stats.maxHp}</p></article>
    ${dimsSummaryHtml()}
    ${collectionSummaryHtml()}
  </div>
  <div class="menu">
    <button class="primary-btn" type="button" data-go="ch2inn">繼續第二章・柳娘的客棧</button>
    <button class="ghost-btn" type="button" data-open-scroll>重讀故事卷軸</button>
    <button class="ghost-btn" type="button" data-open-codex>未竟之路圖鑑</button>
    <button class="primary-btn" type="button" data-save-book ${state.bookSavedKey===endingKey()?"disabled":""}>${state.bookSavedKey===endingKey()?"已存入書架":"把這一世存成一本書"}</button>
    <button class="ghost-btn" type="button" data-open-bookshelf>書架</button>
    <button class="ghost-btn" type="button" data-go-title>回到主選單</button>
    <button class="ghost-btn" id="newGameBtn" type="button">重新開始第一章</button>
  </div>
  <p class="muted">${VERSION}・第二章「柳娘的客棧」已開放。</p>
  </article></section>`;
}

// 結局方向定性句：依五維與關鍵選擇生成，不顯示百分比。
function endingDirectionLine(){
  const pers=state.personality||{};
  const parts=[];
  if((pers.courage||0)>=3)parts.push("越來越不肯退");
  else if((pers.courage||0)<=-2)parts.push("學會了先保住自己");
  if((pers.compassion||0)>=3)parts.push("心軟成了他的本能");
  else if((pers.compassion||0)<=-1)parts.push("心腸一點點硬了起來");
  if((pers.curiosity||0)>=3)parts.push("真相不查清，他睡不著");
  if((pers.wit||0)>=3)parts.push("山外的規矩，他學得很快");
  if((pers.vigor||0)>=3)parts.push("身子也練得結實了");
  if(state.flags.woodenToken)parts.push("還欠著一份要還的人情");
  if(!parts.length)parts.push("還在學著怎麼在山外活下去");
  return "這一世的清河，"+parts.join("，")+"。";
}
function personalitySummaryHtml(){
  const pers=state.personality||{};
  return Object.keys(PERSONALITY_AXES).map(axis=>{
    const info=personalityLabel(axis,pers[axis]||0);
    return `<div class="pers-row"><strong>${info.label}・${info.stageLabel}</strong><span>${esc(info.line)}</span></div>`;
  }).join("");
}
// 章末五維小結算：稱號＋方向句，不顯示數字；第一章先讓玩家懂「選擇在塑造清河」。
function dimsSummaryHtml(){
  return `<article class="card"><h3>這一世的清河</h3>${personalitySummaryHtml()}<p>${esc(endingDirectionLine())}</p></article>`;
}
function collectionSummaryHtml(){
  const codex=typeof loadCodex==="function"?loadCodex():{unlocked:[]};
  const keyChoices=["village","activity","beast","equipment","ask","guest","depart"].filter(k=>state.choices[k]).length
    +(state.innDays||[]).length+(state.streetBuy?1:0);
  return `<article class="card"><h3>本章收集</h3><p class="muted">關鍵選擇 ${keyChoices} 個・故事卷軸 ${state.unlocked.length} 頁・未竟之路圖鑑 ${codex.unlocked.length} / 100（死法）・銅錢 ${state.resources.silver||0} 文</p></article>`;
}
// ---------- 第二章畫面：段落依型別化條件選出，顯示即套用效果（每段一次） ----------
function selectedSceneIds(scene){
  const path=storyPathFromState(state);
  return simulateStoryPath({...path,upto:scene}).segmentIds
    .filter(id=>ALL_SEGMENTS[id]&&ALL_SEGMENTS[id].scene===scene);
}
function showSegs(ids){
  return ids.map(id=>{applySegmentEffectsToState(id);return segPlayHtml(id);}).join("");
}
function ch2Scene(kicker,title,body){
  return `<section class="scene">${art("town","柳娘的客棧","第二章")}
  <article class="card story"><div class="kicker">${kicker}</div><h2>${title}</h2>${statusTags()}${body}</article></section>`;
}
function viewCh2Inn(){
  unlockStory("c2inn");
  const ids=selectedSceneIds("c2inn");
  return ch2Scene("第二章・柳娘的客棧","客棧的清晨",
    showSegs(ids)+`<div class="menu"><button class="primary-btn" type="button" data-go="ch2ask">去後堂找柳娘</button></div>`);
}
function viewCh2Ask(){
  unlockStory("c2ask");
  const ids=selectedSceneIds("c2ask");
  // 兩件主線事實主幹全給，選擇前就顯示；選擇只決定追問哪一邊。
  const head=ids.filter(id=>id==="v1c02-ask-spine-open"||id.startsWith("v1c02-ask-look-")
    ||id==="v1c02-ask-spine-mother"||id.startsWith("v1c02-ask-spine-strangers-"));
  if(!state.choices.ask){
    return ch2Scene("第二章・後堂的兩件事","兩件都告訴你",
      showSegs(head)+`<div class="choices">
      <button class="choice-btn" type="button" data-ch2-choice="ask:mother"><strong>追問母親留下的話</strong></button>
      <button class="choice-btn" type="button" data-ch2-choice="ask:strangers"><strong>追問袖口青紋的來歷</strong></button>
      </div>`);
  }
  const press=ids.find(id=>id.startsWith("v1c02-ask-press-"));
  const close=ids.filter(id=>id==="v1c02-ask-close");
  return ch2Scene("第二章・後堂的兩件事","兩件都告訴你",
    showSegs(head)+detailBlock(state.choices.ask,press?segPlay(press):"")
    +showSegs(close)+`<div class="menu"><button class="primary-btn" type="button" data-go="ch2days">安排下午的空檔</button></div>`);
}
const INN_ACTIVITIES={
  help:{name:"幫柳娘做事",desc:"挑水劈柴、擦桌送水。關係變好，身子也練著；第二次有三十文工錢。"},
  gossip:{name:"街市打聽消息",desc:"花八十文請行商喝茶，買鎮上的消息。第二次四十文。錢不夠就只能聽壁腳。"},
  train:{name:"陪小灰練功",desc:"練呼吸與刀勢，陪小灰。勇氣與體魄累積，夜裡用得上。"},
  herb:{name:"後山採藥",desc:"採止血草與山貨，賣三十文，自己留一份藥草。第二次賣二十文。"}
};
function viewCh2Days(){
  unlockStory("c2days");
  const done=(state.innDays||[]).length;
  const ids=selectedSceneIds("c2days");
  const shown=ids.filter(id=>id==="v1c02-days-open"
    ||/^v1c02-day[123]-/.test(id)&&Number(id.charAt(9))<=done
    ||(done>=3&&(id==="v1c02-days-close"||id.startsWith("v1c02-days-close-heart")||id.startsWith("v1c02-days-vigor")||id==="v1c02-days-curiosity-low")));
  const body=showSegs(shown);
  if(done>=3){
    return ch2Scene("第二章・客棧的空檔","日子怎麼過，人就怎麼長",
      body+`<div class="menu"><button class="primary-btn" type="button" data-go="ch2street">去街市買鹽和油</button></div>`);
  }
  const slot=done+1;
  const choices=Object.entries(INN_ACTIVITIES).map(([id,act])=>{
    const repeat=(state.innDays||[]).includes(id);
    const cost=id==="gossip"?(repeat?40:80):0;
    const afford=!cost||(state.resources.silver||0)>=cost;
    return `<button class="choice-btn" type="button" data-inn-day="${id}"><strong>${act.name}${repeat?"（再去一次）":""}${cost?`・${cost} 文`:""}</strong><span class="muted">${act.desc}${afford?"":"（銅錢不夠，只能聽壁腳，消息不全）"}</span></button>`;
  }).join("");
  return ch2Scene("第二章・客棧的空檔","下午的空檔（"+slot+" / 3）",
    body+`<p>這一個空檔，你把時間花在哪裡？銅錢 <strong>${state.resources.silver||0} 文</strong>，花掉就沒了，掙回來也不容易。</p><div class="choices">${choices}</div>`);
}
function viewCh2Street(){
  unlockStory("c2street");
  const ids=selectedSceneIds("c2street");
  const head=ids.filter(id=>!id.startsWith("v1c02-street-buy-")&&id!=="v1c02-street-return-home"&&id!=="v1c02-street-ambient"&&id!=="v1c02-street-wit-low");
  if(!state.streetBuy){
    const silver=state.resources.silver||0;
    const buyBtn=(id,name,price,desc)=>`<button class="choice-btn" type="button" data-street-buy="${id}" ${silver<price?"disabled":""}><strong>${name}${price?`・${price} 文`:""}</strong><span class="muted">${desc}${silver<price?"（銅錢不夠）":""}</span></button>`;
    return ch2Scene("第二章・小鎮街市","山外的規矩",
      showSegs(head)+`<p>買完鹽和油，布包裡還剩 <strong>${silver} 文</strong>。往東三天的路，要不要再備點什麼？</p><div class="choices">
      ${buyBtn("ration","買兩份乾糧",50,"路上不餓肚子，身子有力氣。")}
      ${buyBtn("medicine","買一包傷藥",60,"小灰的傷腿還沒好全，夜裡若有事，藥不能缺。")}
      ${buyBtn("save","什麼都不買，省下來",0,"錢留著上路，集市買消息也要錢。")}
      </div>`);
  }
  return ch2Scene("第二章・小鎮街市","山外的規矩",
    showSegs(ids)+`<div class="menu"><button class="primary-btn" type="button" data-go="ch2night">回客棧休息</button></div>`);
}
function viewCh2Night(){
  unlockStory("c2night");
  const ids=selectedSceneIds("c2night");
  if(!state.choices.guest){
    return ch2Scene("第二章・後門的敲門聲","敲門聲",
      showSegs(["v1c02-night-knock"])+`<div class="choices">
      <button class="choice-btn" type="button" data-ch2-choice="guest:hide"><strong>拉開門閂，把人藏進柴房</strong></button>
      ${(state.personality&&state.personality.courage>=2)
        ?`<button class="choice-btn" type="button" data-ch2-choice="guest:hide"><strong>出聲喝退追兵，再把人藏進柴房</strong><span class="muted">清河現在有勇氣喊出口。</span></button>`
        :`<button class="choice-btn" type="button" disabled><strong>出聲喝退追兵</strong><span class="muted">清河還沒有勇氣喊出口。</span></button>`}
      <button class="choice-btn" type="button" data-ch2-choice="guest:ignore"><strong>把手收回來，裝作沒聽見</strong></button>
      </div>`);
  }
  return ch2Scene("第二章・後門的敲門聲","搜查者上門",
    showSegs(ids)+`<div class="menu"><button class="primary-btn" type="button" data-go="ch2battleIntro">護著柳娘，往後院退</button></div>`);
}
function viewCh2BattleIntro(){
  unlockStory("c2battle");
  const ids=selectedSceneIds("c2battle").filter(id=>id==="v1c02-battle-open"||id.startsWith("v1c02-battle-brief-")||id.startsWith("v1c02-battle-echo-")||id==="v1c02-battle-wit-high");
  const hide=Boolean(state.flags.guestHidden);
  const pers=state.personality||{};
  const buffs=[];
  if(state.flags.innTrain)buffs.push("下午練過刀勢：清河攻擊 +1");
  if((pers.courage||0)>=3)buffs.push("勇氣・勇敢：士氣正盛，清河攻擊 +1");
  if((pers.wit||0)>=3)buffs.push("機敏・機警：看清格局，清河移動 +1");
  if((pers.vigor||0)>=3)buffs.push("體魄・強健：清河生命上限 +4");
  if((pers.compassion||0)>=3)buffs.push("仁心・心軟：護送對象防禦 +1");
  if((pers.curiosity||0)>=3)buffs.push("求知・探究：碎塊微光多 1 次");
  if(state.flags.innHerb)buffs.push("備了止血草：呼吸法回復 +4");
  if(state.flags.innHelp)buffs.push("幫過柳娘：她指了後巷近路，護送對象移動 +1");
  if(state.flags.searcherIntel)buffs.push("買來的消息：搜查者意圖全標示，先抓護送對象");
  return ch2Scene("第二章・客棧夜襲","護送到巷口",
    showSegs(ids)+`<div class="grid">
    <article class="card"><h3>要護送誰</h3><p class="muted"><strong>柳娘</strong>——客棧老闆娘，母親的舊識，收留清河的人。${hide?"<br><strong>藏起的客人</strong>——身份是謎，不報名怕連累人；追他的人袖口有青紋，和帶走母親的人同夥，護住他就是護住線索。":""}</p></article>
    <article class="card"><h3>敵人是誰</h3><p class="muted"><strong>搜查者 ×2＋領頭</strong>——袖口青紋，${hide?"要抓客人活口回去問話，再抓柳娘滅口":"要搜店滅口，找客人藏下的東西"}。他們先抓護送對象，不當街殺人。</p></article>
    <article class="card"><h3>贏與輸</h3><p class="muted">把${hide?"柳娘與客人":"柳娘"}護送到左側金色「出口」巷口，或擊退全部搜查者。${hide?"客人被拖走，線索就斷；":""}柳娘倒下，客棧就完了；清河倒下，這一世就結束。</p></article>
    <article class="card"><h3>地形與規則</h3><p class="muted">桌椅防禦 +2、移動消耗 2；牆壁與櫃檯不可通過；巷口是安全的地方。攻擊只打相鄰格，斜角不算相鄰（六角格看共邊）。點任何單位可看身分與意圖。</p></article>
    ${buffs.length?`<article class="card"><h3>這一世的累積</h3><p class="muted">${buffs.map(esc).join("<br>")}</p></article>`:""}
    </div><div class="menu"><button class="primary-btn" type="button" data-go="battle">進入戰棋盤</button></div>`);
}
function viewCh2Dawn(){
  unlockStory("c2dawn");
  const ids=selectedSceneIds("c2dawn");
  if(!state.choices.depart){
    const head=ids.filter(id=>["v1c02-dawn-token","v1c02-dawn-aftermath-taken","v1c02-dawn-aftermath-liu","v1c02-dawn-open","v1c02-dawn-choice"].includes(id));
    return ch2Scene("第二章・天亮以後","留，還是走",
      showSegs(head)+`<div class="choices">
      <button class="choice-btn" type="button" data-ch2-choice="depart:stay"><strong>留下來，幫柳娘修屋頂</strong></button>
      <button class="choice-btn" type="button" data-ch2-choice="depart:leave"><strong>天亮就走，跟商隊往東</strong></button>
      </div>`);
  }
  return ch2Scene("第二章・天亮以後","往東走",
    showSegs(ids)+`<div class="menu"><button class="primary-btn" type="button" data-go="ch2ending">完成第二章</button><button class="ghost-btn" type="button" data-open-scroll>打開故事卷軸</button></div>`);
}
function viewCh2Ending(){
  state.completedChapter2=true;unlockStory("c2dawn");saveState();
  return `<section class="scene">${art("town","第二章完","柳娘的客棧・往東三天")}
  <article class="card story"><div class="kicker">第二章完結</div><h2>往東三天，散修集市</h2>${statusTags()}
  <p>有人專收山裡來的消息，也許有人見過青溪村的人。路還很長，而你已經上路了。</p>
  <div class="grid">
    <article class="card"><h3>你的選擇</h3><p class="muted">${state.journal.length?state.journal.map(esc).join("<br>"):"尚未記錄選擇。"}</p></article>
    <article class="card"><h3>隊友</h3><p class="muted">小灰・${bondLabel()}<br>柳娘留在客棧，是你在鎮上的依靠。</p></article>
    ${dimsSummaryHtml()}
    ${collectionSummaryHtml()}
    <article class="card"><h3>裝備與盤纏</h3><p class="muted">${state.equipment?esc(state.equipment.name):"尚未換裝"}${state.flags.oldCloak?"・舊斗篷（補丁裡縫著舊路引）":""}${state.flags.woodenToken?"・無字木牌":""}<br>銅錢約 ${state.resources.silver||0} 文・攻擊 ${state.stats.atk}・防禦 ${state.stats.def}・生命 ${state.stats.maxHp}</p></article>
  </div>
  <div class="menu">
    <button class="primary-btn" type="button" data-open-scroll>重讀故事卷軸</button>
    <button class="ghost-btn" type="button" data-open-codex>未竟之路圖鑑</button>
    <button class="primary-btn" type="button" data-save-book ${state.bookSavedKey===endingKey()?"disabled":""}>${state.bookSavedKey===endingKey()?"已存入書架":"把這一世存成一本書"}</button>
    <button class="ghost-btn" type="button" data-open-bookshelf>書架</button>
    <button class="ghost-btn" type="button" data-go-title>回到主選單</button>
    <button class="ghost-btn" id="newGameBtn" type="button">重新開始</button>
  </div>
  <p class="muted">${VERSION}・第三章尚未開放。</p>
  </article></section>`;
}
