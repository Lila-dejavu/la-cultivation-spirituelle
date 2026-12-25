// 型別化故事引擎（v0.3.3）：條件與效果都是可列舉的資料，禁止任意程式碼字串。
// 段落選取、存檔遷移、作者路線檢查器共用同一套求值/套用邏輯。
// 條件樹：{all:[...]} / {any:[...]} / {not:cond} / {key,op,value}
//   op: eq / ne / in / nin / gte / lte / gt / lt / truthy / falsy
// 效果：{type:'set'|'add'|'rel'|'memory'|'foreshadow'|'when', ...}
//   when 效果是型別化條件分支（then/else 效果陣列），不是任意函數。
"use strict";
const CONDITION_OPS=["eq","ne","in","nin","gte","lte","gt","lt","truthy","falsy"];
const EFFECT_TYPES=["set","add","rel","memory","foreshadow","when"];
function isPlainObject(v){return v!==null&&typeof v==="object"&&!Array.isArray(v);}
function cloneData(v){return v===undefined?undefined:JSON.parse(JSON.stringify(v));}

// ---------- 條件求值 ----------
function evalLeaf(cond,state){
  const actual=state?state[cond.key]:undefined;
  switch(cond.op){
    case "eq":return actual===cond.value;
    case "ne":return actual!==cond.value;
    case "in":return Array.isArray(cond.value)&&cond.value.includes(actual);
    case "nin":return Array.isArray(cond.value)&&!cond.value.includes(actual);
    case "gte":return typeof actual==="number"&&actual>=cond.value;
    case "lte":return typeof actual==="number"&&actual<=cond.value;
    case "gt":return typeof actual==="number"&&actual>cond.value;
    case "lt":return typeof actual==="number"&&actual<cond.value;
    case "truthy":return Boolean(actual);
    case "falsy":return !actual;
    default:return false;
  }
}
function evalCondition(cond,state){
  if(!cond)return true;
  if(Array.isArray(cond.all))return cond.all.every(c=>evalCondition(c,state));
  if(Array.isArray(cond.any))return cond.any.some(c=>evalCondition(c,state));
  if(cond.not)return !evalCondition(cond.not,state);
  return evalLeaf(cond,state);
}
// 找出未滿足的葉條件（檢查器顯示「還差什麼」）。
function missingConditions(cond,state){
  if(!cond||evalCondition(cond,state))return [];
  if(Array.isArray(cond.all))return cond.all.flatMap(c=>missingConditions(c,state));
  if(Array.isArray(cond.any))return [{anyOf:cond.any}];
  if(cond.not)return [{not:cond.not}];
  return [cond];
}
function conditionLeaves(cond,out){
  out=out||[];
  if(!cond)return out;
  if(Array.isArray(cond.all)){cond.all.forEach(c=>conditionLeaves(c,out));return out;}
  if(Array.isArray(cond.any)){cond.any.forEach(c=>conditionLeaves(c,out));return out;}
  if(cond.not){conditionLeaves(cond.not,out);return out;}
  out.push(cond);return out;
}
function describeCondition(cond,schema){
  if(!cond)return "（無條件）";
  if(Array.isArray(cond.all))return cond.all.length?cond.all.map(c=>describeCondition(c,schema)).join(" 且 "):"（無條件）";
  if(Array.isArray(cond.any))return "("+cond.any.map(c=>describeCondition(c,schema)).join(" 或 ")+")";
  if(cond.not)return "非（"+describeCondition(cond.not,schema)+"）";
  const label=schema&&schema.keys&&schema.keys[cond.key]?schema.keys[cond.key].label:cond.key;
  const val=v=>v===null?"無":v===true?"是":v===false?"否":Array.isArray(v)?v.join("/") :String(v);
  const ops={eq:"＝",ne:"≠",in:"∈",nin:"∉",gte:"≥",lte:"≤",gt:">",lt:"<",truthy:"為真",falsy:"為假/無"};
  return label+" "+(ops[cond.op]||cond.op)+(cond.op==="truthy"||cond.op==="falsy"?"":" "+val(cond.value));
}

// ---------- 效果套用（typed flat state） ----------
function applyEffects(state,effects,schema){
  for(const effect of effects||[])applyEffect(state,effect,schema);
  return state;
}
function applyEffect(state,effect,schema){
  if(!isPlainObject(effect))return state;
  if(effect.type==="when"){
    return applyEffects(state,evalCondition(effect.when,state)?(effect.then||[]):(effect.else||[]),schema);
  }
  if(effect.type==="set"){state[effect.key]=cloneData(effect.value);return state;}
  if(effect.type==="add"){
    const def=schema&&schema.keys?schema.keys[effect.key]:null;
    let next=(typeof state[effect.key]==="number"?state[effect.key]:0)+(effect.by||0);
    if(def&&typeof def.min==="number")next=Math.max(def.min,next);
    if(def&&typeof def.max==="number")next=Math.min(def.max,next);
    state[effect.key]=next;return state;
  }
  if(effect.type==="rel"){
    const key="rel."+effect.char+"."+effect.axis;
    const def=schema&&schema.keys?schema.keys[key]:null;
    const max=def&&typeof def.max==="number"?def.max:3;
    const current=typeof state[key]==="number"?state[key]:(def?def.initial||0:0);
    state[key]=Math.max(0,Math.min(max,current+(effect.delta||0)));
    return state;
  }
  if(effect.type==="memory"){
    const key="memory."+effect.char;
    const tags=Array.isArray(state[key])?state[key]:[];
    if(!tags.includes(effect.tag))tags.push(effect.tag);
    state[key]=tags;return state;
  }
  if(effect.type==="foreshadow"){
    state["foreshadow."+effect.id]=effect.action==="plant"?"planted":effect.action==="payoff"?"paid":effect.action==="missed"?"missed":effect.action;
    return state;
  }
  return state;
}
function effectKeys(effects,out){
  out=out||{sets:new Set(),checks:new Set()};
  for(const e of effects||[]){
    if(!isPlainObject(e))continue;
    if(e.type==="when"){
      conditionLeaves(e.when).forEach(c=>out.checks.add(c.key));
      effectKeys(e.then,out);effectKeys(e.else,out);
    }
    else if(e.type==="set"||e.type==="add")out.sets.add(e.key);
    else if(e.type==="rel")out.sets.add("rel."+e.char+"."+e.axis);
    else if(e.type==="memory")out.sets.add("memory."+e.char);
    else if(e.type==="foreshadow")out.sets.add("foreshadow."+e.id);
  }
  return out;
}
function describeEffect(effect,schema){
  if(!isPlainObject(effect))return String(effect);
  const label=key=>schema&&schema.keys&&schema.keys[key]?schema.keys[key].label:key;
  if(effect.type==="when"){
    const then=(effect.then||[]).map(e=>describeEffect(e,schema)).join("；");
    const els=(effect.else||[]).map(e=>describeEffect(e,schema)).join("；");
    return "若 "+describeCondition(effect.when,schema)+" → "+then+(els?"；否則 → "+els:"");
  }
  if(effect.type==="set")return label(effect.key)+" := "+(effect.value===null?"無":String(effect.value));
  if(effect.type==="add")return label(effect.key)+" "+(effect.by>=0?"+":"")+effect.by;
  if(effect.type==="rel"){
    const rel=schema&&schema.relations?schema.relations[effect.char]:null;
    const axis=rel&&rel.axes[effect.axis]?rel.axes[effect.axis].label:effect.axis;
    return (rel?rel.label:effect.char)+"・"+axis+" "+(effect.delta>=0?"+":"")+effect.delta+" 階（定性，上限封頂）";
  }
  if(effect.type==="memory"){
    const rel=schema&&schema.relations?schema.relations[effect.char]:null;
    const tag=schema&&schema.memoryTags&&schema.memoryTags[effect.tag]?schema.memoryTags[effect.tag]:effect.tag;
    return (rel?rel.label:effect.char)+" 記住："+tag;
  }
  if(effect.type==="foreshadow")return "伏筆 "+effect.id+" → "+effect.action;
  return JSON.stringify(effect);
}

// ---------- 結構驗證 ----------
function validateCondition(cond,schema,path,errors){
  path=path||"when";errors=errors||[];
  if(cond===undefined||cond===null)return errors;
  if(!isPlainObject(cond)){errors.push(path+": 條件必須是型別化物件，不可為程式碼字串");return errors;}
  const forms=["all","any","not","key"].filter(k=>k in cond);
  if(forms.length!==1){errors.push(path+": 條件必須恰有一種形式（all/any/not/key）");return errors;}
  if(Array.isArray(cond.all)||Array.isArray(cond.any)){
    const list=cond.all||cond.any;
    if(!Array.isArray(list))errors.push(path+": all/any 必須是陣列");
    else list.forEach((c,i)=>validateCondition(c,schema,path+"["+i+"]",errors));
    return errors;
  }
  if(cond.not)return validateCondition(cond.not,schema,path+".not",errors);
  if(typeof cond.key!=="string"||!cond.key)errors.push(path+": 葉條件缺 key");
  else if(schema&&schema.keys&&!schema.keys[cond.key])errors.push(path+": 未宣告的狀態鍵 "+cond.key);
  if(!CONDITION_OPS.includes(cond.op))errors.push(path+": 未知運算子 "+cond.op);
  if((cond.op==="in"||cond.op==="nin")&&!Array.isArray(cond.value))errors.push(path+": in/nin 的 value 必須是陣列");
  if(schema&&schema.keys&&schema.keys[cond.key]){
    const def=schema.keys[cond.key];
    const values=cond.op==="in"||cond.op==="nin"?cond.value:[cond.value];
    if(def.values&&["eq","ne","in","nin"].includes(cond.op)){
      for(const v of values)if(!def.values.includes(v))errors.push(path+": "+cond.key+" 不允許的值 "+JSON.stringify(v));
    }
    if(["gte","lte","gt","lt"].includes(cond.op)&&def.type!=="int"&&def.type!=="stage")
      errors.push(path+": "+cond.key+" 不是數值型別，不可比較大小");
  }
  return errors;
}
function validateEffects(effects,schema,path,errors){
  path=path||"effects";errors=errors||[];
  if(!Array.isArray(effects)){errors.push(path+": effects 必須是陣列");return errors;}
  effects.forEach((e,i)=>{
    const p=path+"["+i+"]";
    if(!isPlainObject(e)){errors.push(p+": 效果必須是型別化物件");return;}
    if(!EFFECT_TYPES.includes(e.type)){errors.push(p+": 未知效果型別 "+e.type);return;}
    if(e.type==="when"){
      validateCondition(e.when,schema,p+".when",errors);
      validateEffects(e.then||[],schema,p+".then",errors);
      validateEffects(e.else||[],schema,p+".else",errors);
    }else if(e.type==="set"||e.type==="add"){
      if(schema&&schema.keys&&!schema.keys[e.key])errors.push(p+": 未宣告的狀態鍵 "+e.key);
      if(e.type==="add"&&typeof e.by!=="number")errors.push(p+": add 缺數值 by");
      if(e.type==="set"&&schema&&schema.keys&&schema.keys[e.key]&&schema.keys[e.key].values
         &&!schema.keys[e.key].values.includes(e.value))
        errors.push(p+": "+e.key+" 不允許的值 "+JSON.stringify(e.value));
    }else if(e.type==="rel"){
      const rel=schema&&schema.relations?schema.relations[e.char]:null;
      if(!rel)errors.push(p+": 未宣告的角色 "+e.char);
      else if(!rel.axes[e.axis])errors.push(p+": 角色 "+e.char+" 未宣告關係軸 "+e.axis);
      if(typeof e.delta!=="number")errors.push(p+": rel 缺數值 delta");
    }else if(e.type==="memory"){
      if(schema&&schema.relations&&!schema.relations[e.char])errors.push(p+": 未宣告的角色 "+e.char);
      if(schema&&schema.memoryTags&&!schema.memoryTags[e.tag])errors.push(p+": 未宣告的記憶標籤 "+e.tag);
    }else if(e.type==="foreshadow"){
      if(!["plant","payoff","missed"].includes(e.action))errors.push(p+": 伏筆動作不合法 "+e.action);
    }
  });
  return errors;
}
// 矛盾偵測：同一 all 樹內對同一鍵的要求互相排斥（eq 兩值、eq+ne 同值、truthy+falsy、數值上下界衝突）。
function conditionContradictions(cond){
  const out=[];
  const leaves=[];
  (function walk(c,negated){
    if(!c)return;
    if(Array.isArray(c.all)){c.all.forEach(x=>walk(x,negated));return;}
    if(c.not){walk(c.not,!negated);return;}
    if(Array.isArray(c.any))return; // any 內部不構成必然矛盾
    leaves.push(negated?{key:c.key,op:c.op==="eq"?"ne":c.op==="truthy"?"falsy":c.op,value:c.value}:c);
  })(cond,false);
  const byKey={};
  for(const leaf of leaves)(byKey[leaf.key]=byKey[leaf.key]||[]).push(leaf);
  for(const [key,list] of Object.entries(byKey)){
    const eqs=list.filter(l=>l.op==="eq").map(l=>JSON.stringify(l.value));
    if(new Set(eqs).size>1)out.push(key+" 同時要求等於多個不同值");
    for(const l of list)if(l.op==="ne"&&eqs.includes(JSON.stringify(l.value)))out.push(key+" 同時要求等於與不等於 "+JSON.stringify(l.value));
    if(list.some(l=>l.op==="truthy")&&list.some(l=>l.op==="falsy"))out.push(key+" 同時要求為真與為假");
    const lower=Math.max(...list.filter(l=>l.op==="gte"||l.op==="gt").map(l=>l.op==="gt"?l.value+1:l.value),-Infinity);
    const upper=Math.min(...list.filter(l=>l.op==="lte"||l.op==="lt").map(l=>l.op==="lt"?l.value-1:l.value),Infinity);
    if(lower>upper)out.push(key+" 數值上下界衝突（≥"+lower+" 且 ≤"+upper+"）");
    const eqNum=list.find(l=>l.op==="eq"&&typeof l.value==="number");
    if(eqNum&&(eqNum.value<lower||eqNum.value>upper))out.push(key+" 等於值落在上下界之外");
  }
  return out;
}
