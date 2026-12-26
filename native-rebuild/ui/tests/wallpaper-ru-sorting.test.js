import test from "node:test";
import assert from "node:assert/strict";
import {initialState,reduce} from "../state.js";
import {wallpaperCollection} from "../wallpapers.js";
import {library,wallpaperDetail} from "../pages.js";
import {createBridge} from "../bridge.js";
const item=(id,title,width,height,bytes,kind="video")=>({id,title,width,height,bytes,kind,thumbnail:"",url:"",libraryId:""});
const records=[item("c","Обои 10",1920,1080,100),item("a","Обои 2",3840,2160,300),item("b","Арктика",1280,720,200),item("d","Без размера",0,0,0)];
function state(view="wallpaperOfficial"){const s=initialState();s.view=view;s.wallpaper.catalog=records;s.wallpaper.library=records;s.wallpaper.playerAvailable=true;s.wallpaperStatus="ready";s.wallpaper.catalogStatus="ready";return s;}
function sorted(s,sort){return reduce(s,{type:"wallpaper-filter",sort});}
test("sort before pagination, unknown numeric values last",()=>{
 const s=state();const ids=x=>wallpaperCollection(x).items.map(x=>x.id);
 assert.deepEqual(ids(sorted(s,"name-asc")),["b","d","a","c"]);
 assert.deepEqual(ids(sorted(s,"size-desc")),["a","b","c","d"]);
 assert.deepEqual(ids(sorted(s,"size-asc")),["c","b","a","d"]);
 assert.deepEqual(ids(sorted(s,"resolution-desc")),["a","c","b","d"]);
 assert.deepEqual(ids(sorted(s,"resolution-asc")),["b","c","a","d"]);
 assert.deepEqual(ids(s),["c","a","b","d"]); // input unchanged
});
test("sort applies to both galleries and resets page",()=>{
 let s=state("wallpaperLocal");s.wallpaperBrowse.local.page=2;s=sorted(s,"name-desc");
 assert.equal(s.wallpaperBrowse.local.page,1);assert.equal(s.wallpaperBrowse.local.sort,"name-desc");
 assert.equal(s.wallpaperBrowse.official.sort,"catalog");assert.match(library(s),/id="wallpaper-sort"/);
 s=reduce(s,{type:"wallpaper-filter",query:"Обои"});assert.equal(s.wallpaperBrowse.local.sort,"name-desc");
 assert.deepEqual(wallpaperCollection(s).items.map(i=>i.id),["c","a"]);
});
test("multi-monitor menu shows all-screen action, switches to stop when all applied",()=>{
 let s=state("wallpaperDetail");s.wallpaperSelection={source:"local",id:"a"};
 const display=(id,wallpaperId="",primary=false)=>({id,name:"Monitor",primary,width:1920,height:1080,wallpaperId,state:wallpaperId?"playing":"stopped",error:""});
 s.wallpaper.displays=[display("1","a",true),display("2")];
 let html=wallpaperDetail(s);assert.match(html,/data-wallpaper-action="applyAll" data-wallpaper-id="a"/);
 assert.match(html,/На все экраны/);assert.match(html,/data-wallpaper-action="apply" data-wallpaper-id="a" data-wallpaper-display="2"/);
 s.wallpaper.displays=[display("1","a",true),display("2","a")];html=wallpaperDetail(s);
 assert.match(html,/data-wallpaper-action="stopAll"/);assert.match(html,/Убрать со всех экранов/);
 s.wallpaper.displays=[display("1","",true)];assert.doesNotMatch(wallpaperDetail(s),/data-wallpaper-action="applyAll"/);
});
