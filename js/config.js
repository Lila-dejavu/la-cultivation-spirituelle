// 全域設定與小工具：版本、存檔 key、DOM/字串工具。改版本號開這個檔（另同步 index.html 品牌列與 README）。
"use strict";
const CODEX_KEY="lingxiu-deaths-codex-v1";
const SAVE_KEY="lingxiu-remake-chapter1-v1";
// v0.5.0 示範章預覽（未推送）：五維增減與門檻、銅錢錢包、客棧日常三空檔、夜襲簡報與身分卡；模組引用帶 ?v=0.5.0。
const VERSION="Chapter 2 v0.5.0";
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
