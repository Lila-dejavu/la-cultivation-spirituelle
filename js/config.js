// 全域設定與小工具：版本、存檔 key、DOM/字串工具。改版本號開這個檔（另同步 index.html 品牌列與 README）。
"use strict";
const CODEX_KEY="lingxiu-deaths-codex-v1";
const SAVE_KEY="lingxiu-remake-chapter1-v1";
// v0.4.11：戰棋身分一眼可辨（腳下名牌護・/敵・＋陣營底座＋棋盤上方目標列）；模組引用帶 ?v=0.4.11。
const VERSION="Chapter 2 v0.4.11";
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
