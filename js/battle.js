// 戰棋引擎：地形、傷害、移動範圍、敵方 AI、勝負判定。改戰鬥數值/規則開這個檔。
// v0.4.4 真六角格（Yujung：格子分開那做六角格要幹嘛）：尖頂六角格共邊相連、
// odd-r offset 座標（x=欄、y=列，奇數列右移半格），移動/攻擊/技能/AI
// 全部用六方向相鄰與六角距離，不再是方格邏輯套六角外皮。
"use strict";
const TERRAIN=[
  ".......",
  ".F..R..",
  "..F..S.",
  ".R..F..",
  "...S...",
  ".F....."
];
const INN_TERRAIN=[
  "X..#...",
  "X.T....",
  "...TT..",
  ".#..T..",
  "...TT..",
  "X..#..."
];
function terrainAt(x,y){
  const map=(typeof battle!=="undefined"&&battle&&battle.terrain)?battle.terrain:TERRAIN;
  return map[y]?.[x]||".";
}
function terrainName(t){return {F:"樹林",R:"岩石",S:"溪流",".":"山路","#":"牆壁/櫃檯",T:"桌椅",X:"巷口"}[t]||"山路";}
function terrainCost(t){return (t==="R"||t==="#")?99:(t==="F"||t==="S"||t==="T")?2:1;}
function terrainDef(t){return (t==="F"||t==="T")?2:0;}
const BOARD_W=7,BOARD_H=6;
// odd-r offset → axial：q=x-(y-(y&1))/2, r=y。六角距離在 axial 上算。
function offsetToAxial(x,y){return {q:x-(y-(y&1))/2,r:y};}
function hexDistance(a,b){
  const A=offsetToAxial(a.x,a.y),B=offsetToAxial(b.x,b.y);
  const dq=A.q-B.q,dr=A.r-B.r;
  return (Math.abs(dq)+Math.abs(dr)+Math.abs(dq+dr))/2;
}
// 六方向相鄰（odd-r）：偶數列與奇數列的斜鄰居欄位不同。
function hexNeighbors(x,y){
  const dirs=(y&1)
    ?[[1,0],[1,-1],[0,-1],[-1,0],[0,1],[1,1]]
    :[[1,0],[0,-1],[-1,-1],[-1,0],[-1,1],[0,1]];
  return dirs.map(([dx,dy])=>({x:x+dx,y:y+dy}))
    .filter(p=>p.x>=0&&p.y>=0&&p.x<BOARD_W&&p.y<BOARD_H);
}
function calcDamage(attacker,defender){
  const tDef=terrainDef(terrainAt(defender.x,defender.y));
  const debuff=attacker.warned?3:0;
  return Math.max(1,attacker.atk-debuff-defender.def-tDef);
}
// 單位身分：名字之外，玩家要知道他是誰、為什麼在這裡、敵人想要什麼。
const UNIT_IDENTITY={
  hero:{who:"沈清河，十五歲，山村少年，來找母親。",intent:"護住身邊的人，活下去找母親。"},
  beast:{who:"小灰，受傷的小獸，清河在溪邊救下的隊友。",intent:"守在清河腳邊，警告逼近的敵人。"},
  liu:{who:"柳娘，客棧老闆娘，母親的舊識，收留清河的人。",intent:"逃到巷口，保住客棧與性命。"},
  guest:{who:"藏起的客人，身份是謎，不報名怕連累人；追他的人袖口有青紋，與帶走母親者同夥。",intent:"跟著清河逃到巷口，活下去。"},
  searcher:{who:"搜查者，袖口青紋，追客人追到客棧。",intent:"先抓護送對象（活口），再滅口搜店。"},
  leader:{who:"領頭的搜查者，說話客氣，眼神銳利，袖口青紋。",intent:"抓活口回去問話，搜店找東西。"},
  wolf:{who:"山狼，被小灰傷口的血腥味引來。",intent:"撲向弱小的小灰。"},
  alpha:{who:"狼王，狼群的首領。",intent:"帶狼群圍住獵物。"}
};
function unitIdentity(unit){
  const key=unit.id.startsWith("wolf")?"wolf":unit.id.startsWith("searcher")?"searcher":unit.id;
  return UNIT_IDENTITY[key]||{who:unit.name,intent:""};
}
// 五維與日常累積進戰棋（可見效果，來源寫在簡報與單位卡）。
function applyPersonalityBuffs(battle){
  const pers=state.personality||{};
  const hero=battle.units.find(u=>u.id==="hero");
  const notes=[];
  if(hero){
    if(state.flags.innTrain){hero.atk+=1;notes.push("練過刀勢：攻擊 +1");}
    if((pers.courage||0)>=3){hero.atk+=1;notes.push("勇氣・勇敢：攻擊 +1");}
    if((pers.wit||0)>=3){hero.move+=1;notes.push("機敏・機警：移動 +1");}
    if((pers.vigor||0)>=3){hero.maxHp+=4;hero.hp+=4;notes.push("體魄・強健：生命上限 +4");}
    if((pers.vigor||0)<=-1){hero.maxHp=Math.max(20,hero.maxHp-3);hero.hp=Math.min(hero.hp,hero.maxHp);notes.push("體魄・單薄：生命上限 -3");}
  }
  if((pers.curiosity||0)>=3){battle.fragmentUses+=1;notes.push("求知・探究：碎塊微光 +1 次");}
  if(state.flags.innHerb){battle.breathHeal=(battle.breathHeal||8)+4;notes.push("備了止血草：回復 +4");}
  for(const u of battle.units)if(u.escort){
    if(state.flags.innHelp){u.move+=1;notes.push(u.name+"：柳娘指後巷近路，移動 +1");}
    if((pers.compassion||0)>=3){u.def+=1;notes.push(u.name+"：仁心・心軟，清河護得緊，防禦 +1");}
  }
  battle.buffNotes=notes;
  return battle;
}
function makeBattle(kind){
  if(kind==="inn"||(kind===undefined&&typeof state!=="undefined"&&state.battleKind==="inn"))return makeInnBattle();
  return applyPersonalityBuffs({
    kind:"wolves",terrain:TERRAIN,
    turn:1,phase:"player",selected:null,mode:"move",reachable:{},targets:[],
    breathCd:0,fragmentUses:2,breathHeal:state.flags.beastCare==="warm"?12:8,log:["狼群從樹影裡逼近。先點選清河或小灰移動，再選擇行動。"],
    units:[
      {id:"hero",side:"ally",name:"沈清河",short:"清河",x:0,y:4,hp:state.stats.maxHp,maxHp:state.stats.maxHp,atk:state.stats.atk,def:state.stats.def,move:4,range:1,acted:false,moved:false},
      {id:"beast",side:"ally",name:"小灰",short:"小灰",x:0,y:5,hp:state.flags.beastCare==="bandage"?26:22,maxHp:state.flags.beastCare==="bandage"?26:22,atk:state.flags.beastCare==="share"?8:6,def:2,move:5,range:1,acted:false,moved:false},
      {id:"wolf1",side:"enemy",name:"山狼",short:"山狼",x:6,y:1,hp:14,maxHp:14,atk:6,def:1,move:4,range:1,acted:false,moved:false,warned:false,stunned:false},
      {id:"wolf2",side:"enemy",name:"山狼",short:"山狼",x:5,y:3,hp:14,maxHp:14,atk:6,def:1,move:4,range:1,acted:false,moved:false,warned:false,stunned:false},
      {id:"alpha",side:"enemy",name:"狼王",short:"狼王",x:6,y:4,hp:20,maxHp:20,atk:8,def:2,move:4,range:1,acted:false,moved:false,warned:false,stunned:false}
    ]
  });
}
// 客棧夜襲：護送柳娘（與藏起的客人）到左側巷口（X），或擊退全部搜查者。
// 護送對象由玩家操作移動、不攻擊；客人被拖走/柳娘受傷是部分失敗結局，清河倒下走向死亡 005。
function makeInnBattle(){
  const hide=Boolean(state.flags.guestHidden);
  const units=[
    {id:"hero",side:"ally",name:"沈清河",short:"清河",x:4,y:3,hp:state.stats.maxHp,maxHp:state.stats.maxHp,atk:state.stats.atk,def:state.stats.def,move:4,range:1,acted:false,moved:false},
    {id:"beast",side:"ally",name:"小灰",short:"小灰",x:4,y:4,hp:state.flags.beastCare==="bandage"?26:22,maxHp:state.flags.beastCare==="bandage"?26:22,atk:state.flags.beastCare==="share"?8:6,def:2,move:5,range:1,acted:false,moved:false},
    {id:"liu",side:"ally",escort:true,name:"柳娘",short:"柳娘",x:5,y:2,hp:18,maxHp:18,atk:0,def:1,move:4,range:0,acted:false,moved:false}
  ];
  if(hide)units.push({id:"guest",side:"ally",escort:true,name:"藏起的客人",short:"客人",x:5,y:4,hp:14,maxHp:14,atk:0,def:1,move:4,range:0,acted:false,moved:false});
  units.push(
    {id:"searcher1",side:"enemy",name:"搜查者",short:"搜查者",x:6,y:0,hp:16,maxHp:16,atk:7,def:1,move:4,range:1,acted:false,moved:false,warned:false,stunned:false},
    {id:"searcher2",side:"enemy",name:"搜查者",short:"搜查者",x:6,y:5,hp:16,maxHp:16,atk:7,def:1,move:4,range:1,acted:false,moved:false,warned:false,stunned:false},
    {id:"leader",side:"enemy",name:"領頭的搜查者",short:"領頭",x:6,y:3,hp:22,maxHp:22,atk:8,def:2,move:4,range:1,acted:false,moved:false,warned:false,stunned:false}
  );
  return applyPersonalityBuffs({
    kind:"inn",terrain:INN_TERRAIN,guestTaken:false,
    turn:1,phase:"player",selected:null,mode:"move",reachable:{},targets:[],
    breathCd:0,fragmentUses:2,breathHeal:state.flags.beastCare==="warm"?12:8,
    log:["搜查者堵住前門，要抓"+(hide?"藏起的客人與柳娘":"柳娘")+"。護送到左側巷口，或擊退全部搜查者。點任何單位可看他是誰、想要什麼。"],
    units
  });
}
function unitById(id){return battle?.units.find(u=>u.id===id);}
function livingUnits(side){return battle.units.filter(u=>u.hp>0&&!u.escaped&&(!side||u.side===side));}
function occupied(x,y,ignoreId){return battle.units.some(u=>u.hp>0&&!u.escaped&&u.id!==ignoreId&&u.x===x&&u.y===y);}
function reachableTiles(unit){
  const result={};const queue=[{x:unit.x,y:unit.y,cost:0}];const seen={[unit.x+","+unit.y]:0};
  while(queue.length){
    const cur=queue.shift();
    if(cur.cost>0)result[cur.x+","+cur.y]=cur.cost;
    for(const {x:nx,y:ny} of hexNeighbors(cur.x,cur.y)){
      const t=terrainAt(nx,ny);if(t==="R"||t==="#"||occupied(nx,ny,unit.id))continue;
      const nc=cur.cost+terrainCost(t);
      if(nc>unit.move)continue;
      const key=nx+","+ny;
      if(seen[key]!==undefined&&seen[key]<=nc)continue;
      seen[key]=nc;queue.push({x:nx,y:ny,cost:nc});
    }
  }
  return result;
}
function doAttack(attacker,defender){
  const dmg=calcDamage(attacker,defender);
  defender.hp=Math.max(0,defender.hp-dmg);
  battleLog(attacker.name+"攻擊"+defender.name+"，造成 "+dmg+" 點傷害。");
  if(defender.hp<=0)battleLog(defender.name+"被擊退了。");
  attacker.warned=false;
}
function finishInnBattle(result){
  state.innBattleResult=result;
  recordStoryEvent({t:"battle",key:"innBattle",result,turns:battle.turn,guestSafe:Boolean(state.flags.guestSafe)});
  const segId={win:state.flags.guestHidden?"v1c02-battle-result-win-hide":"v1c02-battle-result-win-ignore",
    guestTaken:"v1c02-battle-result-guest-taken",
    liuHurt:state.flags.guestHidden?(state.flags.guestSafe?"v1c02-battle-result-liu-hurt-guest-safe":"v1c02-battle-result-liu-hurt-hide"):"v1c02-battle-result-liu-hurt-ignore",
    death005:"v1c02-battle-result-death"}[result];
  if(segId)applySegmentEffectsToState(segId);
  applySegmentEffectsToState("v1c02-battle-after");
  battle=null;
  if(result==="death005"){triggerDeath("005");return true;}
  saveState("夜襲結束，進度已存檔。");
  go("ch2dawn");
  return true;
}
function checkBattleEnd(){
  const hero=unitById("hero"),beast=unitById("beast");
  if(battle.kind==="inn"){
    const liu=unitById("liu"),guest=unitById("guest");
    if(hero.hp<=0){
      battle.phase="lost";
      battleLog("清河擋在柳娘前面，倒了下去。");
      refreshBattle();
      const b=battle;
      setTimeout(()=>{battle=b;finishInnBattle("death005");},650);
      return true;
    }
    if(beast.hp<=0&&!beast.escaped){
      beast.escaped=true;beast.hp=1;
      battleLog("小灰被逼退到後院角落，傷腿拖著，暫時站不起來。");
    }
    if(guest&&guest.hp<=0&&!battle.guestTaken){
      battle.guestTaken=true;guest.escaped=true;guest.hp=1;
      battleLog("藏起的客人被搜查者拖走了。先護住柳娘！");
    }
    if(liu.hp<=0)return finishInnBattle("liuHurt");
    const guestDone=!guest||guest.escaped;
    if((liu.escaped&&guestDone)||livingUnits("enemy").length===0)
      return finishInnBattle(battle.guestTaken?"guestTaken":"win");
    return false;
  }
  if(livingUnits("enemy").length===0){
    state.battleWins+=1;recordStoryEvent({t:"battle",result:"win",turns:battle.turn});unlockStory("battleAfter");saveState("戰鬥勝利，進度已存檔。");
    battle=null;go("reward");return true;
  }
  // 倒下直接走向死亡敘事：事前不警告、不依任何累積門檻。
  if(beast.hp<=0){
    battle.phase="lost";
    recordStoryEvent({t:"battle",result:"death014",turns:battle.turn});battleLog("小灰倒下了。清河撲過去，擋在牠前面。");
    refreshBattle();
    setTimeout(()=>triggerDeath("014"),650);
    return true;
  }
  if(hero.hp<=0){
    battle.phase="lost";
    recordStoryEvent({t:"battle",result:"death001",turns:battle.turn});battleLog("清河倒在山路上，狼嚎越來越近。");
    refreshBattle();
    setTimeout(()=>triggerDeath("001"),650);
    return true;
  }
  return false;
}
function enemyAct(enemy){
  const allies=livingUnits("ally");
  if(!allies.length)return;
  let target=allies.sort((a,b)=>hexDistance(enemy,a)-hexDistance(enemy,b))[0];
  const beast=unitById("beast");
  if(battle.kind==="inn"){
    // 搜查者優先抓護送對象（客人/柳娘），清河擋路時才打清河。
    const escorts=allies.filter(u=>u.escort).sort((a,b)=>hexDistance(enemy,a)-hexDistance(enemy,b));
    if(escorts.length&&hexDistance(enemy,escorts[0])<=hexDistance(enemy,target)+2)target=escorts[0];
  }else if(beast.hp>0&&hexDistance(enemy,beast)<=2&&hexDistance(enemy,unitById("hero"))>hexDistance(enemy,beast)+1)target=beast;
  if(hexDistance(enemy,target)>enemy.range){
    const reach=reachableTiles(enemy);
    let best={x:enemy.x,y:enemy.y,score:hexDistance(enemy,target)*10-terrainDef(terrainAt(enemy.x,enemy.y))};
    Object.keys(reach).forEach(key=>{
      const [x,y]=key.split(",").map(Number);
      const score=hexDistance({x,y},target)*10-terrainDef(terrainAt(x,y));
      if(score<best.score)best={x,y,score};
    });
    enemy.x=best.x;enemy.y=best.y;
    battleLog(enemy.name+"逼近"+target.name+"。");
  }
  const inRange=livingUnits("ally").filter(a=>hexDistance(enemy,a)<=enemy.range);
  if(battle.kind==="inn"&&inRange.length)
    target=inRange.sort((a,b)=>(b.escort?1:0)-(a.escort?1:0)||hexDistance(enemy,a)-hexDistance(enemy,b))[0];
  else target=livingUnits("ally").sort((a,b)=>hexDistance(enemy,a)-hexDistance(enemy,b))[0];
  if(target&&hexDistance(enemy,target)<=enemy.range)doAttack(enemy,target);
}
