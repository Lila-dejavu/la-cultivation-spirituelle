// 戰棋盤畫面與操作：點選、移動、攻擊、技能、敵方回合流程。
// v0.4.3 棋盤視覺重做（Yujung：不要再拘泥於水墨）：地形與單位用清楚的顏色＋圖示語言，
// 單位各有專屬圖示與陣營色圈（我方青、護送金、敵方紅），不再借用彼此圖示。
// v0.4.4 真六角格（Yujung：格子分開那做六角格要幹嘛）：尖頂六角格共邊相連成一張地圖，
// 奇數列右移半格、列距 3/4 格高；移動/攻擊/AI 全走六方向（見 battle.js hexNeighbors）。
// v0.4.5 棋盤去雜訊（Yujung：角色資訊把角色都擋住了，背景完全看不出來）：
// 棋盤上只留角色＋腳下細血條＋小 HP 數字，名字/狀態改看資訊面板；地形靠畫面辨認不靠標籤。
// v0.4.6 生成美術（Yujung：妳這到底用什麼畫的／用生成的圖重做棋盤美術）：
// 場景底圖、角色 sprite、地形道具全是生成圖片（assets/board-*.webp、unit-*.webp、prop-*.webp），
// CSS 只剩格線、範圍覆蓋、血條與版面，不再用幾何形狀拼美術。
// v0.4.8 範圍顯示照標準戰棋（Yujung：可以走得到就用一個可移動範圍，點敵人看敵人的）：
// 沒選單位不顯示範圍；點我方只顯示該單位綠色可移動範圍，點敵人只顯示該敵人紅色
// 可移動範圍。沒有逐格圓點、驚嘆號、黃色重疊，也沒有全體敵人範圍疊圖。
// v0.4.10 點擊判定改座標制（Yujung：點狼旁邊的清河顯示狼的範圍）：見 hexAtBoardPoint。
// v0.4.11 身分一眼可辨（Yujung：客棧這場根本不知道敵方是誰、要護送的是哪一個）：
// 每個單位腳下小名牌（護・/敵・前綴＋陣營色）＋加強陣營底座，棋盤上方常駐目標列；
// 名牌不蓋角色身體、不攔點擊，名字不再只藏在點選後的資訊面板。
"use strict";
const UNIT_SPRITES={hero:"unit-hero",beast:"unit-beast",wolf:"unit-wolf",alpha:"unit-alpha",
  liu:"unit-liu",guest:"unit-guest",searcher:"unit-searcher",leader:"unit-leader"};
const TERRAIN_PROPS={F:"prop-tree",R:"prop-rock",S:"prop-stream",T:"prop-table","#":"prop-counter",X:"prop-exit"};
function unitSprite(unit){
  const key=unit.id.startsWith("wolf")?"wolf":unit.id.startsWith("searcher")?"searcher":unit.id;
  const file=UNIT_SPRITES[key]||UNIT_SPRITES.hero;
  return `<img class="unit-sprite" src="assets/${file}.webp" alt="" draggable="false" onerror="this.style.display='none'">`;
}
function terrainProp(t){
  const file=TERRAIN_PROPS[t];
  if(!file)return "";
  return `<img class="terrain-prop prop-${file.slice(5)}" src="assets/${file}.webp" alt="" draggable="false" onerror="this.style.display='none'">`;
}
function unitKindClass(unit){
  if(unit.id.startsWith("wolf"))return "u-wolf";
  if(unit.id.startsWith("searcher"))return "u-searcher";
  return "u-"+unit.id;
}
// 名牌文字：護送與敵方加角色前綴，不點任何東西就知道誰是誰、誰要護送。
function unitPillLabel(unit,faction){
  const prefix=faction==="escort"?"護・":faction==="enemy"?"敵・":"";
  return prefix+(unit.short||unit.name);
}
// 上一幀單位快照：只供受傷/回復/移動的視覺動畫，不影響任何規則判定。
let prevBattleSnap=null;
function viewBattle(){
  if(!battle)battle=makeBattle();
  const selected=unitById(battle.selected);
  const inn=battle.kind==="inn";
  const snapKey=battle.kind;
  const prev=(prevBattleSnap&&prevBattleSnap.key===snapKey)?prevBattleSnap.units:{};
  const nextSnap={};
  // 只顯示目前選中單位一個人的可移動範圍：我方綠色、敵方紅色，沒選就不顯示。
  const rangeCls=selected&&selected.side==="enemy"?"range-enemy":"range-ally";
  const terrainCls=t=>({F:"forest",R:"rock",S:"stream","#":"wall",T:"table",X:"exit"})[t]||(inn?"floor":"path");
  const terrainMark=t=>t==="X"?"出口":""; // 地形靠畫面辨認，只留出口小標
  const tiles=[];
  for(let y=0;y<6;y++)for(let x=0;x<7;x++){
    const t=terrainAt(x,y);
    const unit=battle.units.find(u=>u.hp>0&&!u.escaped&&u.x===x&&u.y===y);
    const key=x+","+y;
    const cls=["tile",terrainCls(t),(x+y)%2?"alt":""];
    const reachCost=battle.reachable[key];
    if(reachCost!==undefined)cls.push("move-range",rangeCls);
    const isTarget=battle.targets.includes(key);
    if(isTarget)cls.push(battle.mode==="skill"?(unit&&unit.side==="ally"?"target-heal":"target-skill"):"targetable");
    if(selected&&selected.x===x&&selected.y===y)cls.push("selected");
    let unitHtml="";
    if(unit){
      const p=prev[unit.id];
      const delta=p?unit.hp-p.hp:0;
      const moved=p&&(p.x!==unit.x||p.y!==unit.y);
      nextSnap[unit.id]={hp:unit.hp,x:unit.x,y:unit.y};
      const faction=unit.side==="enemy"?"enemy":unit.escort?"escort":"ally";
      // 棋盤上留狀態小徽章（驚/暈）＋腳下小名牌；已行動靠灰階，數值細節看資訊面板。
      const badges=[
        unit.warned?`<span class="unit-badge status-badge" title="被警告，下次攻擊降低">驚</span>`:"",
        unit.stunned?`<span class="unit-badge status-badge" title="暈眩">暈</span>`:""
      ].join("");
      const float=delta<0?`<span class="dmg-float hurt">${delta}</span>`:delta>0?`<span class="dmg-float heal">+${delta}</span>`:"";
      unitHtml=`<span class="unit ${faction} ${unitKindClass(unit)} ${unit.acted&&unit.side==="ally"?"acted":""} ${delta<0?"hit":delta>0?"healed":""} ${moved?"just-moved":""}">${unitSprite(unit)}${badges}${float}</span><span class="unit-pill ${faction} ${x===0?"edge-left":x===6?"edge-right":""} ${unit.acted&&unit.side==="ally"?"acted":""}">${esc(unitPillLabel(unit,faction))}</span><span class="hpbar"><i class="${unit.hp/unit.maxHp<.35?"low":unit.hp/unit.maxHp<.65?"mid":""}" style="width:${clamp(unit.hp/unit.maxHp*100,0,100)}%"></i></span><span class="unit-hpnum">${unit.hp}</span>`;
    }
    const targetHtml=isTarget?`<span class="target-ring"></span>`:"";
    const hexLeft=((x+(y%2)*0.5)/7.5*100).toFixed(4),hexTop=(y*3/19*100).toFixed(4);
    const reachLabel=reachCost===undefined?"":selected&&selected.side==="enemy"?"，敵人可移動到這裡":"，可移動到這裡";
    tiles.push(`<button type="button" class="${cls.join(" ")}" style="left:${hexLeft}%;top:${hexTop}%" data-tile="${x},${y}" aria-label="${terrainName(t)} ${x+1},${y+1}${unit?"，"+esc(unit.name)+" 生命 "+unit.hp+"/"+unit.maxHp:""}${reachLabel}${isTarget?"，可選擇的目標":""}">${terrainProp(t)}<span class="terrain-mark">${terrainMark(t)}</span>${targetHtml}${unitHtml}</button>`);
  }
  prevBattleSnap={key:snapKey,units:nextSnap};
  const canAct=selected&&selected.side==="ally"&&!selected.acted&&battle.phase==="player";
  const objective=inn?"護送到左側金色「出口」巷口":"擊退狼群，保護小灰";
  const guestInBattle=battle.units.some(u=>u.id==="guest");
  const boardObjective=inn
    ?`護送柳娘${guestInBattle?"與藏起的客人（線索）":""}到左側巷口｜紅色搜查者先抓護送對象`
    :"擊退紅色狼群，保護清河與小灰";
  const legend=inn
    ?`<span><i class="legend-swatch exit"></i>巷口出口</span><span><i class="legend-swatch table"></i>桌椅・防禦+2</span><span><i class="legend-swatch wall"></i>牆壁・不可過</span><span><i class="legend-swatch floor"></i>木地板</span>`
    :`<span><i class="legend-swatch forest"></i>樹林・防禦+2</span><span><i class="legend-swatch stream"></i>溪流・移動2</span><span><i class="legend-swatch rock"></i>岩石・不可過</span><span><i class="legend-swatch path"></i>山路</span>`;
  const selFaction=selected?(selected.side==="enemy"?"敵方":selected.escort?"護送對象":"我方"):"";
  return `<section class="scene battle-scene">
    <article class="card story battle-head"><div class="kicker">${inn?"第二章・客棧夜襲":"第一章・山路戰棋"}</div><h2>${objective}</h2>
    <div class="status-row" aria-label="戰鬥狀態">${battle.units.filter(u=>u.side==="ally"&&!u.escaped).map(u=>`<span class="tag">${u.escort?"護・":""}${esc(u.short)} 生命 <strong>${Math.max(0,u.hp)}/${u.maxHp}</strong></span>`).join("")}<span class="tag">銅錢 <strong>${state.resources.silver||0} 文</strong></span></div>
    <p class="muted"><span class="phase-chip ${battle.phase}">${battle.phase==="player"?"我方行動":"敵方行動"}</span> 第 ${battle.turn} 回合。${inn?"把柳娘"+(state.flags.guestHidden?"與藏起的客人":"")+"護送到左側金色出口，或擊退全部搜查者。點我方看綠色可移動範圍，再點綠格移動；點搜查者看他的紅色可移動範圍。護送對象不攻擊。":"樹林防禦 +2，溪流與樹林移動消耗 2，岩石不可通過。點清河或小灰看綠色可移動範圍，再點綠格移動；點狼看牠的紅色可移動範圍。"}</p></article>
    <div class="battle-layout" style="margin-top:1rem">
      <div class="board-wrap"><div class="board-objective">${boardObjective}</div><div class="board ${inn?"board-inn":"board-wild"}" style="background-image:url('assets/${inn?"board-inn":"board-wild"}.webp')" role="grid" aria-label="戰棋盤">${tiles.join("")}</div>
      <div class="board-legend" aria-label="地形與提示說明">${legend}<span><i class="legend-ring range-ally"></i>綠・可移動範圍</span><span><i class="legend-ring range-enemy"></i>紅・敵人可移動範圍</span><span><i class="legend-ring targetable"></i>可攻擊</span></div></div>
      <aside class="card battle-panel">
        <h3>${selected?esc(selected.name):"選擇我方單位"}${selected?` <span class="faction-tag ${selected.side==="enemy"?"enemy":selected.escort?"escort":"ally"}">${selFaction}</span>`:""}</h3>
        ${selected?`<div class="sel-hpbar"><i class="${selected.hp/selected.maxHp<.35?"low":""}" style="width:${clamp(selected.hp/selected.maxHp*100,0,100)}%"></i></div>`:""}
        ${selected?`<div class="identity-card"><strong>${esc(selected.name)}是誰</strong><p>${esc(unitIdentity(selected).who)}</p><p><strong>${selected.side==="enemy"?"他想要什麼":"他的目標"}</strong>：${esc(unitIdentity(selected).intent)}</p></div>`:`<p class="muted">點任何單位，看他是誰、為什麼在這裡、想要什麼。</p>`}
        <p class="muted">${selected?`生命 ${selected.hp}/${selected.maxHp}・攻擊 ${selected.atk}・防禦 ${selected.def}・移動力 ${selected.move} 格${selected.escort?"・護送對象，移到金色出口即安全":""}${selected.warned?"・被警告，下次攻擊降低":""}${selected.stunned?"・暈眩中":""}${selected.side==="enemy"?"":selected.acted?"・本回合已行動":selected.moved?"・已移動，可行動":"・可移動"}`:inn?"點選清河、小灰或金色名牌的護送對象看可移動範圍；點紅色名牌的搜查者看他的可移動範圍。":"點選青色名牌的清河或小灰看可移動範圍；點紅色名牌的狼看牠的可移動範圍。移動後仍可攻擊或使用技能。"}</p>
        <div class="action-grid">
          <button class="action-btn ${battle.mode==="attack"?"active":""}" type="button" data-battle-action="attack" ${canAct&&selected.atk>0?"":"disabled"}>攻擊</button>
          <button class="action-btn ${battle.mode==="skill"?"active":""}" type="button" data-battle-action="skill" ${canAct&&selected.atk>0?"":"disabled"}>${selected?.id==="beast"?"提醒警告":"呼吸法／碎塊"}</button>
          <button class="action-btn" type="button" data-battle-action="wait" ${canAct?"":"disabled"}>待機</button>
          <button class="action-btn end-turn" type="button" data-battle-action="endTurn" ${battle.phase==="player"?"":"disabled"}>結束回合</button>
        </div>
        ${selected?.id==="hero"?`<p class="muted">技能：點「呼吸法／碎塊」後，綠圈是可回復的自己或相鄰小灰（回復 ${battle.breathHeal||8} 點，冷卻 ${battle.breathCd} 回合），紫圈是 3 格內可用碎塊微光的敵人（6 點傷害並暈眩，剩 ${battle.fragmentUses} 次）。</p>`:""}
        ${selected?.id==="beast"?`<p class="muted">小灰很弱小，但提醒警告能讓紫圈內一個敵人下次攻擊 -3。牠也能咬擊相鄰敵人。</p>`:""}
        ${battle.buffNotes&&battle.buffNotes.length?`<p class="muted"><strong>這一世的累積</strong><br>${battle.buffNotes.map(esc).join("<br>")}</p>`:""}
        <p class="muted">攻擊只打相鄰格，斜角不算相鄰（六角格看共邊）。綠色範圍是可移動格，點綠格移動。</p>
        <h3>戰況</h3><div class="log" aria-live="polite">${battle.log.slice(-8).map(l=>`<p>${esc(l)}</p>`).join("")}</div>
        <div class="menu"><button class="ghost-btn" type="button" data-battle-action="retry">重新開始戰鬥</button></div>
      </aside>
    </div>
  </section>`;
}
// 點擊判定（v0.4.10，Yujung：點狼旁邊的清河，顯示的卻是狼的範圍）：
// 格子按鈕是矩形、上下排重疊四分之一格，角色 sprite 又高出格子，
// 用「點到哪個元素」判定會被隔壁格攔走。改用點擊座標判定：
// 先看點是否落在某個單位身上（以單位視覺中心為準的橢圓，取最近者），
// 否則取最近的六角格中心。點誰就是誰，相鄰也不誤判。
function hexCenterPx(x,y,width,height){
  return {cx:(x+0.5+(y%2)*0.5)/7.5*width,cy:(y*3+2)/19*height};
}
function hexAtBoardPoint(px,py,width,height,units){
  const hexW=width/7.5,hexH=height*4/19;
  let bestUnit=null,bestUnitDist=Infinity;
  for(const u of units||[]){
    if(u.hp<=0||u.escaped)continue;
    const {cx,cy}=hexCenterPx(u.x,u.y,width,height);
    const dx=(px-cx)/(0.60*hexW),dy=(py-(cy-0.16*hexH))/(0.74*hexH);
    const d=dx*dx+dy*dy;
    if(d<=1&&d<bestUnitDist){bestUnitDist=d;bestUnit=u;}
  }
  if(bestUnit)return {x:bestUnit.x,y:bestUnit.y};
  let best=null,bestDist=Infinity;
  for(let y=0;y<6;y++)for(let x=0;x<7;x++){
    const {cx,cy}=hexCenterPx(x,y,width,height);
    const d=(px-cx)*(px-cx)+(py-cy)*(py-cy);
    if(d<bestDist){bestDist=d;best={x,y};}
  }
  // 棋盤四角六角格以外的地方不算任何一格（取消選取）。
  return Math.sqrt(bestDist)<=hexW*0.62?best:null;
}
function bindBattle(){
  const board=$(".board");
  if(board)board.addEventListener("click",e=>{
    if(!battle)return;
    // 鍵盤 Enter/Space 觸發的 click 沒有座標（detail=0），用按鈕本身的格子。
    if(e.detail===0){
      const b=e.target.closest("[data-tile]");
      if(b){const [x,y]=b.dataset.tile.split(",").map(Number);onTileClick(x,y);}
      return;
    }
    const rect=board.getBoundingClientRect();
    const hit=hexAtBoardPoint(e.clientX-rect.left,e.clientY-rect.top,rect.width,rect.height,battle.units);
    if(hit)onTileClick(hit.x,hit.y);
    else{deselectUnit();refreshBattle();}
  });
  $$("[data-battle-action]").forEach(b=>b.addEventListener("click",()=>onBattleAction(b.dataset.battleAction)));
}
function refreshBattle(){render();}
function battleLog(text){battle.log.push(text);$("#liveRegion").textContent=text;}
function attackTargets(unit){
  if(!unit||unit.side!=="ally"||unit.acted||unit.atk<=0)return [];
  return livingUnits("enemy").filter(e=>hexDistance(unit,e)<=unit.range).map(e=>e.x+","+e.y);
}
function selectUnit(unit){
  battle.selected=unit.id;battle.mode="move";
  // 我方與敵方都只顯示這一個單位的可移動範圍（我方綠、敵方紅，見 viewBattle）。
  // 已移動/已行動的我方不再顯示範圍；看敵人範圍不消耗任何人的行動。
  battle.reachable=(!unit.acted&&!unit.moved)?reachableTiles(unit):{};
  // 可攻擊的敵人以紅圈標示，點下去就是攻擊；沒有紅圈的敵人點下去只是看他的範圍。
  battle.targets=attackTargets(unit);
}
function deselectUnit(){
  battle.selected=null;battle.mode="move";battle.reachable={};battle.targets=[];
}
function onTileClick(x,y){
  if(!battle||battle.phase!=="player")return;
  const clicked=battle.units.find(u=>u.hp>0&&!u.escaped&&u.x===x&&u.y===y);
  const selected=unitById(battle.selected);
  if(battle.mode==="skill"&&selected&&selected.side==="ally"){
    if(useSkill(selected,clicked,x,y))return;
  }
  // 紅圈敵人（在選中我方的攻擊範圍內）點下去直接攻擊，攻擊按鈕流程不變。
  if(selected&&clicked&&clicked.side==="enemy"&&battle.targets.includes(x+","+y)
     &&(battle.mode==="attack"||battle.mode==="move")){
    doAttack(selected,clicked);finishUnit(selected);return;
  }
  if(clicked&&clicked.side==="ally"){
    if(clicked.id===battle.selected&&battle.mode==="move")deselectUnit();
    else selectUnit(clicked); // 已行動者也可點看資訊，行動按鈕會停用
    refreshBattle();return;
  }
  if(selected&&selected.side==="ally"&&!selected.acted&&!selected.moved&&battle.reachable[x+","+y]!==undefined){
    selected.x=x;selected.y=y;selected.moved=true;battle.reachable={};
    battle.targets=attackTargets(selected);
    battleLog(selected.name+"移動到"+terrainName(terrainAt(x,y))+"。");
    if(battle.kind==="inn"&&selected.escort&&terrainAt(x,y)==="X"){
      selected.escaped=true;
      if(selected.id==="guest")state.flags.guestSafe=true;
      battleLog(selected.name+"到了巷口，街上人多，安全了。");
      finishUnit(selected);return;
    }
    refreshBattle();return;
  }
  if(clicked&&clicked.side==="enemy"){selectUnit(clicked);refreshBattle();return;} // 點敵人看他的可移動範圍與資訊
  deselectUnit();refreshBattle(); // 點空地取消選取，範圍消失
}
function onBattleAction(action){
  if(action==="retry"){
    // 重開一場：上一場的客人安全／碎塊目擊旗標不能殘留到這一場的結果判定。
    state.flags.guestSafe=false;state.flags.fragmentShownSearchers=false;
    battle=makeBattle(battle?battle.kind:undefined);saveState("戰鬥重新開始，存檔進度保留。");refreshBattle();return;}
  if(!battle||battle.phase!=="player")return;
  const selected=unitById(battle.selected);
  if(action==="endTurn"){enemyPhase();return;}
  if(!selected||selected.side!=="ally"||selected.acted)return;
  if(action==="attack"){
    battle.mode="attack";
    battle.targets=attackTargets(selected);
    if(!battle.targets.length)showToast("相鄰格沒有敵人。斜角不算相鄰，要走到共邊的格子旁邊。");
    refreshBattle();return;
  }
  if(action==="skill"){
    battle.mode="skill";
    if(selected.id==="beast")battle.targets=livingUnits("enemy").filter(e=>hexDistance(selected,e)<=3).map(e=>e.x+","+e.y);
    else battle.targets=[...livingUnits("ally").filter(a=>hexDistance(selected,a)<=1),...livingUnits("enemy").filter(e=>hexDistance(selected,e)<=3)].map(u=>u.x+","+u.y);
    refreshBattle();return;
  }
  if(action==="wait"){battleLog(selected.name+"待機，守在原地。");finishUnit(selected);}
}
function useSkill(selected,clicked,x,y){
  if(selected.id==="beast"){
    if(clicked&&clicked.side==="enemy"&&hexDistance(selected,clicked)<=3){
      clicked.warned=true;
      battleLog("小灰發出細細的警告聲，"+clicked.name+"被驚住，下次攻擊降低。");
      finishUnit(selected);return true;
    }
    showToast("點選 3 格內的敵人，讓小灰提醒警告。");return true;
  }
  if(clicked&&clicked.side==="ally"&&hexDistance(selected,clicked)<=1){
    if(battle.breathCd>0){showToast("呼吸法還在冷卻，剩 "+battle.breathCd+" 回合。");return true;}
    const healed=Math.min(battle.breathHeal||8,clicked.maxHp-clicked.hp);
    clicked.hp+=healed;battle.breathCd=3;
    battleLog("清河照母親教的呼吸法吐氣，"+clicked.name+"回復 "+healed+" 點生命。");
    finishUnit(selected);return true;
  }
  if(clicked&&clicked.side==="enemy"&&hexDistance(selected,clicked)<=3){
    if(battle.fragmentUses<=0){showToast("碎塊微光已經用完了。");return true;}
    battle.fragmentUses-=1;clicked.hp=Math.max(0,clicked.hp-6);clicked.stunned=true;
    if(battle.kind==="inn")state.flags.fragmentShownSearchers=true;
    battleLog("碎塊亮起金色微光，"+clicked.name+"受到 6 點傷害並被暈眩。");
    if(clicked.hp<=0)battleLog(clicked.name+"被擊退了。");
    finishUnit(selected);return true;
  }
  showToast("點自己或相鄰小灰回復，或點 3 格內敵人使用碎塊微光。");
  return true;
}
function finishUnit(unit){
  unit.acted=true;battle.selected=null;battle.mode="move";battle.reachable={};battle.targets=[];
  if(checkBattleEnd())return;
  if(livingUnits("ally").every(u=>u.acted)){enemyPhase();return;}
  refreshBattle();
}
function enemyPhase(){
  if(!battle||battle.phase!=="player")return;
  battle.phase="enemy";battle.selected=null;battle.reachable={};battle.targets=[];
  battleLog(battle.kind==="inn"?"搜查者行動。":"狼群行動。");refreshBattle();
  const enemies=livingUnits("enemy");
  let i=0;
  const step=()=>{
    if(!battle)return;
    if(i>=enemies.length){
      battle.turn+=1;battle.phase="player";
      livingUnits("ally").forEach(u=>{u.acted=false;u.moved=false;});
      if(battle.breathCd>0)battle.breathCd-=1;
      battleLog("第 "+battle.turn+" 回合，我方行動。");
      refreshBattle();return;
    }
    const enemy=enemies[i++];
    if(enemy.hp<=0){step();return;}
    if(enemy.stunned){enemy.stunned=false;battleLog(enemy.name+"被碎塊微光暈住，無法行動。");refreshBattle();setTimeout(step,420);return;}
    enemyAct(enemy);
    if(checkBattleEnd())return;
    refreshBattle();setTimeout(step,520);
  };
  setTimeout(step,520);
}
