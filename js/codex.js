// 死法圖鑑邏輯與畫面：跨存檔收集、觸發死亡、死亡結尾、回節點。
"use strict";
function loadCodex(){
  try{
    const raw=localStorage.getItem(CODEX_KEY);
    const parsed=raw?JSON.parse(raw):null;
    if(parsed&&Array.isArray(parsed.unlocked))return {unlocked:parsed.unlocked.filter(id=>DEATH_CODEX.some(d=>d.id===id))};
  }catch(e){}
  return {unlocked:[]};
}
function saveCodex(codex){
  try{localStorage.setItem(CODEX_KEY,JSON.stringify(codex));}catch(e){}
}
function unlockDeath(id){
  const codex=loadCodex();
  if(!codex.unlocked.includes(id)){codex.unlocked.push(id);saveCodex(codex);}
  return codex;
}
function triggerDeath(id){
  unlockDeath(id);
  state.deathId=id;state.node="death";battle=null;
  recordJournal("這一世在這裡結束了。");
  saveState();render();
  window.scrollTo({top:0,behavior:"smooth"});
}
function retryFromCheckpoint(){
  const cp=state.checkpoint;
  if(cp){
    const keepCodexNote=true;
    state=normalizeSave(JSON.parse(JSON.stringify(cp)));
    state.deathId=null;
    if(state.node==="death")state.node="battleIntro";
    battle=null;saveState("回到章節節點。圖鑑裡的那一頁，已經留下了。");render();
    window.scrollTo({top:0,behavior:"smooth"});
  }else{
    state=defaultState();state.started=true;state.node="village";battle=null;unlockStory("village");saveState();render();
  }
}
function viewDeath(){
  const id=state.deathId||"001";
  const entry=DEATH_CODEX.find(d=>d.id===id)||DEATH_CODEX[0];
  const ending=DEATH_ENDINGS[id]||DEATH_ENDINGS["001"];
  const codex=loadCodex();
  return `<section class="scene">${art("ruins","未竟之路","第 "+entry.id+" 種死法")}
  <article class="card story"><div class="kicker">這一世的結尾</div><h2>${esc(ending.title)}</h2>
  ${ending.body.map(par=>`<p>${esc(par)}</p>`).join("")}
  <div class="epitaph">${esc(ending.epitaph)}</div>
  <p>${esc(ending.survivors)}</p>
  <p class="muted">《未竟之路》圖鑑已解鎖 ${codex.unlocked.length} / 100。這一頁會跨存檔保留。</p>
  <div class="menu">
    <button class="primary-btn" type="button" data-death-retry>回到章節節點</button>
    <button class="ghost-btn" type="button" data-open-codex>打開未竟之路圖鑑</button>
    <button class="primary-btn" type="button" data-save-book ${state.bookSavedKey===endingKey()?"disabled":""}>${state.bookSavedKey===endingKey()?"已存入書架":"把這一世存成一本書"}</button>
    <button class="ghost-btn" type="button" data-open-bookshelf>書架</button>
    <button class="ghost-btn" type="button" data-death-new>新開一局</button>
  </div></article></section>`;
}
let selectedCodexId=null;
function openCodex(){
  const codex=loadCodex();
  const unlocked=new Set(codex.unlocked);
  const detail=selectedCodexId&&unlocked.has(selectedCodexId)?DEATH_ENDINGS[selectedCodexId]:null;
  const detailEntry=selectedCodexId?DEATH_CODEX.find(d=>d.id===selectedCodexId):null;
  const keyChoices=["village","activity","beast","equipment","ask","guest","depart"].filter(k=>state.choices[k]).length
    +(state.innDays||[]).length+(state.streetBuy?1:0);
  const endings=[state.completed?"第一章完":"",state.completedChapter2?"第二章完":""].filter(Boolean);
  $("#codexContent").innerHTML=
    `<div class="codex-detail"><h3>未竟結局與關鍵選擇</h3>
     <p class="muted">正常遊玩也會累積：已完成 ${endings.length?endings.join("、"):"尚無章末"}・關鍵選擇 ${keyChoices} 個・故事卷軸 ${state.unlocked.length} 頁。</p>
     <p>${esc(endingDirectionLine())}</p>
     <p class="muted">下面的「一百種死法」是另一種收集：走過死亡才解鎖。是否保留這個收集方式，等作者決定；它不影響正常通關進度。</p></div>
     <p class="muted">死法已解鎖 ${codex.unlocked.length} / 100。未解鎖的只留墨影與線索，不劇透。</p>`+
    (detail?`<div class="codex-detail"><div class="meta">第 ${detailEntry.id} 種・${esc(detailEntry.category)}・${esc(detailEntry.rarity)}</div><h3>${esc(detail.title)}</h3>${detail.body.map(par=>`<p>${esc(par)}</p>`).join("")}<div class="epitaph">${esc(detail.epitaph)}</div><p>${esc(detail.survivors)}</p></div>`:"")+
    `<div class="codex-grid">`+DEATH_CODEX.map(d=>{
      const open=unlocked.has(d.id);
      return `<button type="button" class="codex-cell ${open?"unlocked":"locked"}" data-codex-id="${d.id}" ${open?"":"disabled"}><span class="num">No.${d.id}</span><br><strong>${open?esc(d.title):"墨影"}</strong><br><span class="hint">${open?esc(d.category)+"・"+esc(d.rarity):esc(d.hint)}</span></button>`;
    }).join("")+`</div>`;
  $$("[data-codex-id]").forEach(b=>b.addEventListener("click",()=>{selectedCodexId=b.dataset.codexId;openCodex();}));
  $("#codexBackdrop").classList.add("open");
  const closer=$("[data-close-codex]");if(closer)closer.focus();
}
function closeCodex(){
  $("#codexBackdrop").classList.remove("open");
  $("#app").focus({preventScroll:true});
}
