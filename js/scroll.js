// 故事卷軸：這一世的路徑紀錄，不再獨立寫一份散文。
// 依目前狀態 / storyLog / 選擇結果自動整理：已到達場景、當時選擇與實際結果
// （學到什麼、帶走什麼、答應了誰、救了誰、拿到什麼、到達哪裡），選擇嵌在對應場景裡。
// 里程碑級進度門控：未真正經歷的結果不寫、不洩漏未選分支或未來、不重演微動作或對話、不顯示好感數字。
"use strict";
const SCROLL_SCENE_META={
  village:{title:"青溪村的清晨",place:"第一章・山村日常"},
  activity:{title:"上山",place:"第一章・砍柴與採集"},
  ruins:{title:"回家的路斷了",place:"第一章・廢墟與碎塊"},
  beast:{title:"小灰",place:"第一章・彼此扶持"},
  battleIntro:{title:"山路上的狼群",place:"第一章・戰鬥之前"},
  reward:{title:"走出大山",place:"第一章・戰鬥之後"},
  town:{title:"母親留下的布包",place:"第一章・小鎮客棧"},
  ending:{title:"第一章完",place:"第一章・客棧清晨"},
  c2inn:{title:"客棧的清晨",place:"第二章・柳娘的客棧"},
  c2ask:{title:"後堂的兩件事",place:"第二章・柳娘的客棧"},
  c2days:{title:"客棧的空檔",place:"第二章・日子怎麼過"},
  c2street:{title:"小鎮街市",place:"第二章・山外的規矩"},
  c2night:{title:"後門的敲門聲",place:"第二章・夜裡"},
  c2battle:{title:"客棧夜襲",place:"第二章・護送撤離"},
  c2dawn:{title:"天亮以後",place:"第二章・往東走"}
};
// 少量里程碑/結果模板：以選擇與結果為鍵，不是每段一份 scroll 散文。
const SCROLL_OUTCOMES={
  village:{
    herbs:"出門前母親教了以葉邊細齒辨認止血草，他也注意到衣領紋路、聽見阿石喊傍晚見；空檔留給母親練辨藥，分清止血草與毒草，並帶走一束藥草。",
    pattern:"出門前母親教了以葉邊細齒辨認止血草，他也聽見阿石喊傍晚見；空檔用來追問衣領紋路，母親沒有真正解釋，他把紋路與她的迴避記在心裡。",
    ashi:"出門前母親教了以葉邊細齒辨認止血草，他也注意到衣領紋路；空檔留給阿石，收下清早蒸好的糕餅，並答應傍晚早點回來一起吃熱騰騰的糕餅。"
  },
  activity:{
    chop:"上山砍柴，為還遠的冬天提前準備。",
    gather:"上山採集山貨，尋找能吃、能換鹽與針線的東西。"
  },
  spot:{
    "chop:pine":"去了松樹枯枝，帶回最耐燒的柴火。",
    "chop:slope":"去了向陽山坡，帶回柴火與野果。",
    "chop:herbs":"去了溪邊藥草，帶回藥草與少量枯枝。",
    "gather:tracks":"去了草坡獸跡，記住野獸常經的路，避開後帶回山貨。",
    "gather:berries":"去了灌木叢，帶回熟透的野果。",
    "gather:herbs":"去了溪邊藥草，憑葉邊細齒認出並帶回藥草。"
  },
  clue:{
    meal:"三處都看過了：在灶房停留最久，對著沒吃完的飯菜站了很久。",
    prints:"三處都看過了：在村口停留最久，吹木哨喊阿石，沒有人回應。",
    array:"三處都看過了：在焦痕前停留最久，描記青色紋路的走向。"
  },
  beast:{
    bandage:"先替小獸包紮傷口，牠沒有咬他，之後能勉強跟上。",
    share:"先把食物分給小獸，自己餓著，牠恢復了一點精神。",
    warm:"先守著火陪小獸取暖，並用母親教的呼吸法穩住自己。"
  },
  equipment:{
    blade:"從獵人包袱裡帶走舊獵刀並換上；往鎮子的路還要走兩天。",
    bracer:"從獵人包袱裡帶走青紋護腕並換上；往鎮子的路還要走兩天。"
  }
};
function scrollProgressIndex(path){
  if(!state.started)return -1;
  if(state.completedChapter2||state.node==="ch2ending")return ALL_SCENE_ORDER.indexOf("c2dawn");
  if(state.deathId==="005")return ALL_SCENE_ORDER.indexOf("c2battle");
  if(state.deathId==="002"||state.deathId==="003")return ALL_SCENE_ORDER.indexOf("beast");
  if(state.deathId==="001"||state.deathId==="014")return ALL_SCENE_ORDER.indexOf("battleIntro");
  const candidates=[];
  const bump=scene=>{const i=ALL_SCENE_ORDER.indexOf(scene);if(i>=0)candidates.push(i);};
  const nodeScene={village:"village",activity:"activity",ruins:"ruins",beast:"beast",battleIntro:"battleIntro",battle:"battleIntro",reward:"reward",town:"town",ending:"ending",
    ch2inn:"c2inn",ch2ask:"c2ask",ch2days:"c2days",ch2street:"c2street",ch2night:"c2night",ch2battleIntro:"c2battle",ch2dawn:"c2dawn",ch2ending:"c2dawn"};
  bump(nodeScene[state.node]);
  if(state.node==="battle"&&state.battleKind==="inn")bump("c2battle");
  for(const e of state.storyLog||[])if(e&&e.t==="scene")bump(e.scene);
  const unlockedScene={village:"village",activity:"activity",ruins:"ruins",beast:"beast",battleBefore:"battleIntro",battleAfter:"reward",town:"town",
    c2inn:"c2inn",c2ask:"c2ask",c2days:"c2days",c2street:"c2street",c2night:"c2night",c2battle:"c2battle",c2dawn:"c2dawn"};
  for(const id of state.unlocked||[])bump(unlockedScene[id]);
  if(path.village)bump("village");
  if(path.activity||(state.activityDone||[]).length)bump("activity");
  if((state.clues||[]).length||path.clue)bump("ruins");
  if(path.beast)bump("beast");
  if(state.battleWins>0||path.battle==="win"||path.equipment)bump("reward");
  if(state.completed)bump("ending");
  return candidates.length?Math.max(...candidates):ALL_SCENE_ORDER.indexOf("village");
}
function scrollLegacyLines(rendered){
  // 舊 journal 只保留無法由目前狀態重建的紀錄；遊玩版原文、選擇貼紙與已知摘要不重演。
  const playTexts=Object.values(ALL_SEGMENTS).map(seg=>segmentText(seg.id,"play")).filter(t=>t.length>8);
  const markers=["出門前幫母親","出門前與阿石","出門前問起","決定今天","上山時去了","廢墟裡查看了","撕下衣角","食物分成兩份","生起小火","傷口發熱","等天亮才走","連夜往山外走","這一世在這裡結束了"];
  return (Array.isArray(state.journal)?state.journal:[]).filter(line=>{
    if(typeof line!=="string"||!line.trim())return false;
    if(line.startsWith("你的選擇："))return false;
    if(rendered.includes(line))return false;
    if(markers.some(m=>line.includes(m)))return false;
    if(playTexts.some(t=>line.includes(t)||t.includes(line)))return false;
    return true;
  });
}
function scrollRecordEntries(){
  if(!state.started)return [];
  const path=storyPathFromState(state);
  const progress=scrollProgressIndex(path);
  const reached=scene=>progress>=ALL_SCENE_ORDER.indexOf(scene);
  const surpassed=scene=>progress>ALL_SCENE_ORDER.indexOf(scene);
  const entries=[];
  const add=(scene,lines)=>{const clean=lines.filter(Boolean);if(clean.length)entries.push({scene,...SCROLL_SCENE_META[scene],lines:clean});};

  if(reached("village")){
    add("village",[path.village?SCROLL_OUTCOMES.village[path.village]
      :surpassed("village")?"在青溪村度過出門前的清晨，之後離開村子。"
      :"清晨在青溪村，母親提醒他心浮時慢慢吐氣，教了以葉邊細齒辨認止血草；他注意到衣領紋路，阿石在籬笆外喊傍晚見，出門前只剩一點空檔。"]);
  }
  if(reached("activity")){
    const lines=[];
    if(!path.activity)lines.push(surpassed("activity")?"離開青溪村上山，並在天黑前踏上回村的路。":"離開青溪村上山，尚未決定今天要做什麼。");
    else{
      lines.push("離開青溪村，"+SCROLL_OUTCOMES.activity[path.activity]);
      const spots=[...new Set((state.activityDone||[]).filter(id=>SPOT_NAMES[id]))];
      if(!spots.length&&path.spot)spots.push(path.spot);
      if(spots.length){
        for(const id of spots)lines.push(SCROLL_OUTCOMES.spot[path.activity+":"+id]||("去了"+SPOT_NAMES[id]+"。"));
        lines.push("天色漸暗，帶著收穫踏上回村的路。");
      }else if(!surpassed("activity"))lines.push("尚未決定去哪一處。");
    }
    add("activity",lines);
  }
  if(reached("ruins")){
    const lines=["傍晚回村，發現青溪村已成廢墟，村民不知去向。"];
    if(path.village==="ashi")lines.push("阿石給的糕餅已涼，傍晚一起吃的約定無法兌現。");
    const clues=[...new Set((state.clues||[]).filter(id=>CLUE_NAMES[id]))];
    if(!clues.length&&path.clue)clues.push(path.clue);
    lines.push("看過沒吃完的飯菜並帶走母親的乾糧包，發現腳印在焦黑大圓邊消失並撿到阿石的木哨，也記住焦痕邊緣的青色紋路。");
    if(clues.length||surpassed("ruins")){
      for(const id of clues)lines.push(SCROLL_OUTCOMES.clue[id]);
      lines.push("在灶台旁找到不知名碎塊，認出其紋路與衣領內襯、焦痕青紋相同。");
      lines.push("確認廢墟裡沒有屍體後，決定先往山外小鎮尋找母親與村民的消息。");
    }else{
      lines.push("三處都看過了，尚未決定在哪一處停留最久。");
    }
    add("ruins",lines);
  }
  if(reached("beast")){
    const lines=[];
    if(!path.beast){
      lines.push(surpassed("beast")?"在溪邊救下受傷的小獸，帶牠一起往山外走。":"在溪邊遇見一隻後腿受傷、呼吸急淺的小獸，尚未決定先如何照顧牠。");
    }else{
      lines.push("在溪邊遇見受傷的小獸，"+SCROLL_OUTCOMES.beast[path.beast]);
      if(path.beast==="bandage")lines.push(path.bandageHerbs?"包紮用上了帶著的藥草，憑細齒認出止血草，血慢慢止住。":"手邊沒有藥草，只能以布條止血。");
      if(path.beast==="share")lines.push(path.shareSource==="ashi"?"分出去的是阿石的糕餅；他心裡向阿石借了這一半。"
        :path.shareSource==="forage"?"分出去的是白天採到的山貨。":"分出去的是自己的乾糧。");
      if(path.beast==="warm")lines.push(path.warmSource==="wood"?"火源是白天砍回的枯枝，燒得穩定。":"只能以乾枝生小火，再用體溫補足。");
      lines.push("替小獸取名叫小灰，決定帶牠一起走。");
      const woundResolved=Boolean(state.flags.woundCareDone||path.herb==="wash");
      const woundOccurred=Boolean(path.woundHeat||woundResolved||state.deathId==="003"||path.beast!=="bandage"||!path.bandageHerbs);
      const woundCurrent=woundOccurred&&!woundResolved&&state.deathId!=="003";
      if(woundOccurred)lines.push("入夜後，小灰傷口有些發熱，清河必須判斷溪邊草葉能不能用。");
      if(woundOccurred)
        lines.push("憑母親教的辨認法子判斷溪邊草不是止血草，沒有亂用。");
      if(woundResolved)lines.push("抱小灰到溪邊清洗傷口，牠的呼吸慢慢平穩。");
      if(state.deathId==="003")lines.push("這一世在溪邊結束了。");
      else if(state.deathId==="002")lines.push("他選擇連夜往山外走，這一世在寒夜裡結束了。");
      else if(!woundCurrent){
        if(surpassed("beast"))lines.push("等天亮後帶小灰沿溪流往山外走。");
        else if(state.flags.nightDone||path.night==="wait")lines.push("決定等天亮再走。");
        else lines.push("天全黑後，在連夜趕路與等天亮之間猶豫。");
      }
    }
    add("beast",lines);
  }
  if(reached("battleIntro")){
    const lines=["往山外途中，狼群被小灰傷口的血腥味引來；小灰仍守在清河身邊。"];
    if(path.beast)lines.push("先前的照顧讓小灰能站在他身邊面對狼群。");
    if(state.flags.beastSignDeep||(state.activityDone||[]).includes("tracks"))lines.push("白天在草坡看過的新獸跡，讓他意識到這裡離狼群的路很近。");
    if(state.deathId==="001"||state.deathId==="014")lines.push("這一世在山路上結束了。");
    else if(state.battleWins>0||path.battle==="win"||surpassed("battleIntro"))
      lines.push("擊退狼群，清河與小灰都活了下來。"+(path.battleTurns?"這一戰打了 "+path.battleTurns+" 個回合。":""));
    else lines.push(state.node==="battle"?"戰鬥尚未結束。":"尚未與狼群交手。");
    add("battleIntro",lines);
  }
  if(reached("reward")){
    const lines=[];
    if(path.equipment){
      lines.push(SCROLL_OUTCOMES.equipment[path.equipment]);
      lines.push("在獵人包袱裡看清護腕青紋與衣領紋路相同，成了母親秘密的線索。");
      lines.push("走了兩天山路，第三天傍晚看見鎮子燈火。");
    }else if(surpassed("reward"))lines.push("走出大山，往鎮子去。");
    else lines.push("在獵人遺留的包袱裡找到兩件能用的東西，尚未決定帶走哪一件。");
    add("reward",lines);
  }
  if(reached("town")){
    const lines=[
      "抵達小鎮客棧，向柳娘報名打聽母親沈素心。",
      "得知母親曾在客棧等他三天，第四天清晨跟著陌生人離開；他只晚了半天。"
    ];
    lines.push("向柳娘打聽阿石，未得到消息，柳娘添了半碗麵。");
    if(path.village==="ashi")lines.push("說起傍晚糕餅約定，柳娘讓他好好吃飯，等找到阿石再蒸一籠。");
    lines.push("拿阿石的木哨打聽主人，柳娘提醒他收好作認人憑據。");
    lines.push("得知母親衣袖內側也有青色紋路。");
    if(state.flags.motherHerbs||(state.activityDone||[]).includes("herbs"))lines.push("柳娘認出他學過母親的辨藥本事，並幫小灰換藥。");
    lines.push("母親乾糧包的繩結讓柳娘確認布包來歷。");
    lines.push("得知帶走母親的陌生人袖口也有淡淡青紋。");
    if(path.equipment==="bracer")lines.push("柳娘說護腕上的紋路跟母親衣袖上的一樣，提醒他包好，鎮上生面孔多，別讓人盯上。");
    if(path.equipment==="blade")lines.push("柳娘提醒他帶著舊獵刀路上小心，並找布讓他包好。");
    if(state.flags.woundCareDone||path.herb==="wash")lines.push("柳娘肯定他把小灰照顧得很好。");
    lines.push("收到母親留下的布包與字條：不要回村子、碎塊不要交給任何人、活下去來找我。");
    add("town",lines);
  }
  if(reached("ending")){
    add("ending",["柳娘讓清河暫住客棧，隔天清晨幫忙打水劈柴，再打聽母親下落。","第一章結束，尋找母親與村民的路才剛開始。"]);
  }
  if(reached("c2inn")){
    const lines=["清晨幫柳娘挑水劈柴，換食宿；清點母親布包，盤纏約三百文，不夠僱車走遠路。"];
    if(path.village==="ashi")lines.push("吃到客棧清早蒸的蒸糕，想起阿石傍晚一起吃糕餅的約定仍未兌現。");
    lines.push("把阿石的木哨與阿桃的布娃娃收好，作認人憑據。");
    lines.push(state.flags.herbDeep?"憑練過的辨藥本事幫夥計止血，柳娘看見母親的影子。"
      :"憑母親教的基本辨認幫夥計止血，動作生疏，柳娘在旁指點。");
    add("c2inn",lines);
  }
  if(reached("c2ask")){
    const lines=[];
    lines.push("柳娘把兩件事都告訴了他：母親走前的話——飯要吃、路要慢慢走、別拿命換消息、心軟是好事；帶走母親的人袖口有淡淡的青紋，領頭的對母親很恭敬。");
    if(!path.ask)lines.push("尚未決定先追問哪一邊。");
    else if(path.ask==="mother")lines.push("他追問母親留下的話，聽懂那不是告別，是母親給他留的路。");
    else lines.push("他追問袖口青紋的來歷，聽懂恭敬不等於安全，母親是把危險引開。");
    if(path.ask)lines.push("柳娘教了山外的規矩：不問來歷、不管閒事的人活得久。");
    add("c2ask",lines);
  }
  if(reached("c2days")){
    const names={help:"幫柳娘做事",gossip:"花錢打聽消息",train:"陪小灰練功",herb:"後山採藥"};
    const days=(state.innDays&&state.innDays.length)?state.innDays:(path.innDays||[]).filter(Boolean);
    const lines=days.length?["下午三個空檔，他把時間花在："+days.map(a=>names[a]||a).join("、")+"。"]
      :["柳娘給了下午三個空檔自己安排，尚未決定花在哪裡。"];
    if(state.flags.searcherIntel)lines.push("買來的消息：青紋袖口的人在鎮上，後巷通到收攤的人群。");
    if(state.flags.innHelp)lines.push("幫柳娘做事，柳娘把他當自己人看。");
    add("c2days",lines);
  }
  if(reached("c2street")){
    const lines=["去街市買鹽和油，知道一碗麵十文、住一夜店四十文、僱車往東要一兩銀子。"];
    if(surpassed("c2street")||state.flags.sanxiu)lines.push("在街尾攤子聽見散修與靈石，只懂大概：修行的人用靈石買藥、買符、買消息。");
    if(state.streetBuy==="ration")lines.push("花五十文買了兩份乾糧備路。");
    else if(state.streetBuy==="medicine")lines.push("花六十文買了一包傷藥。");
    else if(state.streetBuy==="save")lines.push("什麼都沒買，把錢留著上路。");
    lines.push("打聽青溪村的人，沒有消息；柳娘也沒見過其他村民。");
    add("c2street",lines);
  }
  if(reached("c2night")){
    const lines=[];
    if(!path.guest)lines.push("夜裡後門有人敲門，求借躲到天亮；尚未決定開不開門。");
    else if(path.guest==="hide")lines.push("拉開門閂，把受傷的人藏進柴房；柳娘端來一碗水，什麼也沒問。");
    else lines.push("沒有開門，聽見敲門的人被帶走；柳娘此後客氣而疏遠。");
    if(path.guest)lines.push(path.guest==="hide"
      ?"搜查者循血跡到後巷，要求搜店。"
      :"搜查者拿住敲門的人後上門，要求搜店。");
    add("c2night",lines);
  }
  if(reached("c2battle")){
    const lines=["搜查者強行搜店，清河擋在柳娘前面，護送她往後院窄巷撤離。"];
    const result=state.innBattleResult||path.innBattle;
    if(state.deathId==="005")lines.push("這一世在客棧裡結束了。");
    else if(result==="win")lines.push(path.guest==="hide"?"柳娘與藏起的客人都平安，搜查者退走。":"柳娘平安，搜查者退走。");
    else if(result==="guestTaken")lines.push("護住了柳娘，但藏起的客人被拖走了。");
    else if(result==="liuHurt")lines.push(path.guest==="hide"?(state.flags.guestSafe||path.guestSafe?"柳娘受傷，藏起的客人已到巷口，趁亂離開了。":"柳娘受傷，藏起的客人也被拖走。"):"柳娘受傷，搜查者搜店無果退走。");
    else lines.push("夜襲尚未結束。");
    add("c2battle",lines);
  }
  if(reached("c2dawn")){
    const lines=[];
    if(state.flags.woodenToken)lines.push("獲救的人留下無字木牌，說欠他一條命，日後有人認得這牌子會幫他。");
    lines.push("天亮後柳娘添了盤纏。");
    if(!path.depart)lines.push("屋頂的瓦被踩壞，商隊正要出發；尚未決定留下來修屋頂，還是天亮就走。");
    else if(path.depart==="stay"){
      lines.push("留下來幫柳娘修好屋頂，得了舊斗篷，補丁裡縫著舊路引。");
      lines.push("聽行商說起往東三天的散修集市有人收山裡來的消息，也許有人見過青溪村的人，只是消息已涼了幾天。");
    }else{
      lines.push("天亮跟商隊往東走，沒有拿斗篷與路引，路上少了些方便。");
      lines.push("聽商隊領隊說起往東三天的散修集市有人收山裡來的消息，昨天還有人打聽青溪村的口音。");
    }
    if(state.completedChapter2)lines.push("第二章結束，往東三天是散修集市。");
    add("c2dawn",lines);
  }
  const rendered=entries.flatMap(e=>e.lines).join("\n");
  const legacy=scrollLegacyLines(rendered);
  if(legacy.length&&entries.length)entries[entries.length-1].lines.push(...legacy);
  return entries;
}
function scrollProfileHtml(){
  if(!state.started)return "";
  const pers=state.personality||{};
  const rows=Object.keys(PERSONALITY_AXES).map(axis=>{
    const info=personalityLabel(axis,pers[axis]||0);
    return `<div class="pers-row"><strong>${info.label}・${info.stageLabel}</strong><span>${esc(info.line)}</span></div>`;
  }).join("");
  const rel=state.relations||{};
  const relLine=(char,label)=>{
    const axes=STORY_RELATIONS[char]?STORY_RELATIONS[char].axes:{};
    const trust=rel[char]&&axes.trust?axes.trust.stages[rel[char].trust||0]:"";
    return trust?`${label}：${trust}`:"";
  };
  const items=[];
  if(state.equipment)items.push(state.equipment.name);
  if(state.flags.woodenToken)items.push("無字木牌");
  if(state.flags.oldCloak)items.push("舊斗篷（縫著舊路引）");
  if(state.flags.ashiWhistle)items.push("阿石的木哨");
  if(state.flags.fragment)items.push("不知名碎塊");
  return `<article class="scroll-entry profile-entry"><div class="meta">這一世的清河</div><h3>他成為什麼樣的人</h3>
    ${rows}
    <p class="muted">${esc(endingDirectionLine())}</p>
    <p class="muted">銅錢 ${state.resources.silver||0} 文・藥草 ${state.resources.herb||0}・乾糧 ${state.resources.ration||0}・柴火 ${state.resources.wood||0}${items.length?"<br>帶著："+items.map(esc).join("、"):""}
    <br>${[relLine("xiaohui","小灰"),relLine("liuniang","柳娘"),relLine("mother","母親"),relLine("ashi","阿石")].filter(Boolean).map(esc).join("・")}</p></article>`;
}
function scrollHtml(){
  const entries=scrollRecordEntries();
  if(!entries.length){
    return `<div class="sealed"><strong>卷軸還是空白的</strong><p>開始旅程後，這一世走過的場景、選擇與結果會整理在這裡。還沒走到的路，不會先攤開。</p></div>`;
  }
  return scrollProfileHtml()+entries.map(entry=>
    `<article class="scroll-entry"><div class="meta">${esc(entry.place)}</div><h3>${esc(entry.title)}</h3><ul class="scroll-record">${entry.lines.map(line=>`<li>${esc(line)}</li>`).join("")}</ul></article>`
  ).join("")+
  `<div class="sealed"><strong>尚未經歷的路</strong><p>後面的頁面仍是空白。等你親自走到那裡，它們才會被寫下來。</p></div>`;
}
function openScroll(){
  $("#scrollContent").innerHTML=scrollHtml();
  $("#scrollBackdrop").classList.add("open");
  $("[data-close-scroll]").focus();
}
function closeScroll(){
  $("#scrollBackdrop").classList.remove("open");
  $("#app").focus({preventScroll:true});
}
