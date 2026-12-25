// 文本字數統計：段落庫兩層作者文本（遊玩/小說）不重複總量、死亡結局、圖鑑提示、單本書字數範圍。
// 故事卷軸是依狀態自動整理的路徑紀錄，不是第三層作者文本，不計入語料。
"use strict";
function countCjk(text){return (String(text||"").match(/[\u3400-\u9fff]/g)||[]).length;}
function segmentLayerText(segment,layer){
  const t=segment[layer];
  if(Array.isArray(t))return t.map(b=>Array.isArray(b)?b[b.length-1]:b).join("\n");
  return String(t||"");
}
function scriptTextStats(){
  const segments=Object.values(CHAPTER1_SEGMENTS).filter(s=>!s.retired);
  const play=segments.reduce((n,s)=>n+countCjk(segmentLayerText(s,"play")),0);
  const novel=segments.reduce((n,s)=>n+countCjk(segmentLayerText(s,"novel")),0);
  const deaths1=["001","002","003","014"].reduce((n,id)=>n+countCjk(DEATH_ENDINGS[id].title+DEATH_ENDINGS[id].body.join("")+DEATH_ENDINGS[id].epitaph+DEATH_ENDINGS[id].survivors),0);
  const codex=DEATH_CODEX.reduce((n,d)=>n+countCjk(d.title+d.hint),0);
  const validation=typeof validateChapter1Paths==="function"?validateChapter1Paths():{paths:0,minBookCjk:0,maxBookCjk:0,errors:[]};
  const seg2=Object.values(CHAPTER2_SEGMENTS).filter(s=>!s.retired);
  const play2=seg2.reduce((n,s)=>n+countCjk(segmentLayerText(s,"play")),0);
  const novel2=seg2.reduce((n,s)=>n+countCjk(segmentLayerText(s,"novel")),0);
  const death005=countCjk(DEATH_ENDINGS["005"].title+DEATH_ENDINGS["005"].body.join("")+DEATH_ENDINGS["005"].epitaph+DEATH_ENDINGS["005"].survivors);
  // 第二章單路增量與合併書範圍：抽樣第一章村莊×裝備×照顧（18）×第二章三選擇（8）=144 條。
  let incMin=Infinity,incMax=0,bookMin=Infinity,bookMax=0;
  for(const village of ["herbs","pattern","ashi"])
  for(const equipment of ["blade","bracer"])
  for(const beast of ["bandage","share","warm"])
  for(const ask of ["mother","strangers"])
  for(const guest of ["hide","ignore"])
  for(const depart of ["stay","leave"]){
    const path={village,activity:"gather",spot:"tracks",clue:"prints",beast,herb:"wash",night:"wait",
      equipment,battle:"win",completed:true,ask,guest,depart,innBattle:"win",completedChapter2:true,upto:"c2dawn"};
    const ids=segmentIdsForStoryPath(path);
    const inc=ids.filter(id=>id.startsWith("v1c02")).reduce((n,id)=>n+countCjk(segmentText(id,"novel",path)),0);
    const book=ids.reduce((n,id)=>n+countCjk(segmentText(id,"novel",path)),0);
    incMin=Math.min(incMin,inc);incMax=Math.max(incMax,inc);
    bookMin=Math.min(bookMin,book);bookMax=Math.max(bookMax,book);
  }
  return {
    segmentCount:segments.length,play,novel,deaths:deaths1,codex,
    corpus:play+novel+deaths1,
    paths:validation.paths,minBookCjk:validation.minBookCjk,maxBookCjk:validation.maxBookCjk,
    validationErrors:validation.errors.length,
    chapter2:{segmentCount:seg2.length,play:play2,novel:novel2,death005,
      corpus:play2+novel2+death005,incrementMin:incMin,incrementMax:incMax,
      combinedBookMin:bookMin,combinedBookMax:bookMax,sampledPaths:144},
    totalCorpus:play+novel+deaths1+play2+novel2+death005
  };
}
