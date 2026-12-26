// Material controls for the component shown on the settings page. Each
// component keeps its own values; the shell stores them and updates the material
// engine (apps/shell/glass_settings_session.cpp).
import {escapeHTML as h,toggle} from './dom.js';
import {t} from './localization.js';
import {acrylicKeys,glassComponents,glassRanges,glassDefaults,glassValue,cornerComponents} from './glass-settings-protocol.js';

// Shared by every page of this window: what the shell last reported.
const store={
  values:Object.fromEntries(glassComponents.map(component=>[component,glassDefaults()])),
  tab:'material',  // The group on show, kept across pages.
  saved:true,
};
const groups=()=>[
  ['material',t('玻璃材质',"Стеклянный материал"),[
    ['refThickness',t('折射厚度',"Толщина")],['refDistance',t('背景距离',"Разрыв в фоновом режиме")],
    ['refFactor',t('折射系数',"Рефракционный индекс")],['refDispersion',t('色散增益',"дисперсия")],
    ['tint',t('色调',"тонкий")],['tintAlpha',t('色调浓度',"Оттенок силы")],
    ['blurRadius',t('模糊半径',"радиус пятнышка")],['blurEdge',t('模糊边缘',"Грязные края")]]],
  ['lighting',t('光照',"Освещение"),[
    ['glareAngle',t('光照角度',"Угол света")],['glareFactor',t('高光强度',"Интенсивность освещения")],
    ['glareRange',t('高光范围',"Диапазон освещенности")],['glareHardness',t('高光硬度',"Выделить твердость")],
    ['glareConvergence',t('高光聚拢度',"Особая концентрация")],
    ['glareOppositeFactor',t('高光对侧强度',"Противоположная сторона выделения")]]],
  ['reflection',t('反射',"Размышления"),[
    ['fresnelFactor',t('菲涅尔强度',"Интенсивность френеля")],['fresnelRange',t('菲涅尔范围',"Диапазон френеля")],
    ['fresnelHardness',t('菲涅尔硬度',"Твердость френеля")]]],
  ['darkEdge',t('暗边',"Темный край"),[
    ['darkEdgeFactor',t('强度 (%)',"Интенсивность (%)")],['darkEdgeWidth',t('宽度 (px)',"Ширина (px)")],
    ['darkEdgeRange',t('截止范围 (%)',"Охват (%)")],['darkEdgeFade',t('渐隐比例 (%)',"Затухание (%)")],
    ['darkEdgeSoftness',t('边宽柔化 (px)',"Мягкость (px)")],['darkEdgeLighting',t('受光权重 (%)',"Световая смесь (%)")]]],
  ['shadow',t('阴影',"Тень"),[
    ['shadowFactor',t('阴影强度',"Интенсивность теней")],['shadowExpand',t('阴影扩散',"Тень распространяется")],
    ['shadowX',t('阴影位置 X',"Тень сменит X")],['shadowY',t('阴影位置 Y',"Тень компенсируется Y")]]],
];
const frostRows=()=>[['frostTint',t('取色强度',"Цветной пикап")],['frostBlur',t('模糊',"Размытие")],['frostBrightness',t('亮度',"Яркость")]];
const acrylicRows=()=>[
  ['acrylicColor',t('色调',"тонкий")],
  ['acrylicOpacity',t('色调浓度 (%)',"Сила оттенка (%)")],
  ['acrylicBlur',t('壁纸模糊 (%)',"Размытые обои (%)")],
  ['acrylicGrain',t('颗粒强度 (%)',"Интенсивность зерна (%)")],
];
const acrylicTitle=()=>t('亚克力材质',"Акрил");
const progress=(key,value)=>{const [min,max]=glassRanges[key];return (value-min)/(max-min)*100;};
const hex=values=>'#'+['tintRed','tintGreen','tintBlue'].map(key=>Math.round(values[key]).toString(16).padStart(2,'0')).join('');
const acrylicHex=values=>'#'+values.acrylicColor.toString(16).padStart(6,'0');

function row(component,key,label,values) {
  const id=`glass-${component}-${key}`;
  if(key==='blurEdge')
    return `<div class="glass-settings__row"><span class="glass-settings__label">${h(label)}</span>${toggle(values.blurEdge,label,'blurEdge',false,true).replace('data-action=','data-glass-toggle=')}</div>`;
  if(key==='tint'||key==='acrylicColor') {
    const color=key==='tint'?hex(values):acrylicHex(values);
    return `<div class="glass-settings__row"><label class="glass-settings__label" for="${id}">${h(label)}</label><input class="glass-settings__color" id="${id}" type="color" data-glass-color="${key}" value="${color}"></div>`;
  }
  const [min,max,step]=glassRanges[key],value=values[key];
  // One cell of the grid: name and value on a line, the slider under them.
  // .setting-range only lends the slider its look; the shared slider
  // controller (whole numbers only) is not attached to these inputs.
  return `<div class="setting-range glass-settings__row"><label class="glass-settings__label" for="${id}">${h(label)}</label><input class="setting-number glass-settings__number" type="number" data-glass-number="${key}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${h(label)}"><input id="${id}" type="range" data-glass-key="${key}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${h(label)}" style="--range-progress:${progress(key,value)}%"></div>`;
}

// The section a page puts below its material choice. sync() hides it while
// the component uses another material.
export function glassSettingsSection(component) {
  const values=store.values[component],reset=t('恢复玻璃默认值',"Восстановление стеклянных по умолчанию");
  // The corner radius applies to every material, so its block is always shown.
  const shape=cornerComponents.includes(component)?`<section class="glass-settings" data-glass-settings="${component}" data-glass-shape><div class="glass-settings__head"><h2>${t('外形',"форма")}</h2></div><div class="glass-settings__panel"><div class="glass-settings__grid">${row(component,'cornerRadius',t('圆角 (px)',"Радиус угла (px)"),values)}</div></div></section>`:'';
  return shape+`<section class="glass-settings" data-glass-settings="${component}" hidden><div class="glass-settings__head"><h2 data-glass-title>${t('液态玻璃',"Жидкое стекло")}</h2><button type="button" class="reset settings-reset-button" data-glass-reset aria-label="${h(reset)}" title="${h(reset)}"><span class="settings-reset-button__text">${t('恢复默认',"Восстановление дефолтов")}</span></button></div>`+
    `<p class="glass-settings__note glass-settings__note--error" data-glass-status role="status"${store.saved?' hidden':''}>${t('未能保存，当前调整只在本次运行期间有效。',"Сберечь не удалось; изменения продолжаются только до закрытия Лум.")}</p>`+
    // One panel: the groups are tabs along its top, and the group on show
    // lays its controls out in two columns.
    `<div class="glass-settings__panel" data-glass-groups><div class="glass-settings__tabs" role="tablist">${groups().map(([id,label])=>
      `<button type="button" role="tab" data-glass-tab="${id}" aria-selected="${store.tab===id}">${h(label)}</button>`).join('')}</div>${groups().map(([id,label,rows])=>
      `<div class="glass-settings__grid" role="tabpanel" aria-label="${h(label)}" data-glass-group="${id}"${store.tab===id?'':' hidden'}>${rows.map(([key,text])=>row(component,key,text,values)).join('')}</div>`).join('')}</div>`+
    `<div class="glass-settings__panel" data-glass-frost hidden><div class="glass-settings__grid">${frostRows().map(([key,text])=>row(component,key,text,values)).join('')}</div></div>`+
    `<div class="glass-settings__panel" data-glass-acrylic hidden><div class="glass-settings__grid">${acrylicRows().map(([key,text])=>row(component,key,text,values)).join('')}</div></div></section>`;
}

// send(action,fields) posts one "glass-settings" command.
export function mountGlassSettings(root,{send,isLiquid=()=>true,isFrosted=()=>false,isAcrylic=()=>false}) {
  const queued=new Map();  // Values still being dragged, newest per control.
  let frame=0,active='',asked=false;
  const sectionOf=target=>target.closest?.('[data-glass-settings]');
  const flush=()=>{
    frame=0;
    for(const [id,value] of queued){const [component,key]=id.split(':');send('set',{component,key,value,final:false});}
    queued.clear();
  };
  const post=(component,key,value,final)=>{
    store.values[component][key]=value;
    if(final){queued.delete(`${component}:${key}`);send('set',{component,key,value,final:true});return;}
    queued.set(`${component}:${key}`,value);
    frame||=requestAnimationFrame(flush);
  };
  const show=(section,key,value,except)=>{
    const slider=section.querySelector(`[data-glass-key="${key}"]`),number=section.querySelector(`[data-glass-number="${key}"]`);
    if(slider&&slider!==except){slider.value=String(value);}
    if(slider)slider.style.setProperty('--range-progress',`${progress(key,value)}%`);
    if(number&&number!==except)number.value=String(value);
  };
  const paint=section=>{
    const component=section.dataset.glassSettings,values=store.values[component];
    const acrylic=!!isAcrylic(component),liquid=!acrylic&&!!isLiquid(component),frosted=!acrylic&&!liquid&&!!isFrosted(component);
    const visible=liquid||frosted||acrylic;
    if(section.hasAttribute('data-glass-shape')){if(active!==`${component}:cornerRadius`)show(section,'cornerRadius',values.cornerRadius);return;}
    // Another material: the whole block, heading included, stays off the page.
    section.hidden=!visible;
    const wrapper=section.closest('[data-glass-wrap]');
    if(wrapper)wrapper.hidden=!visible;
    section.querySelector('[data-glass-groups]').hidden=!liquid;
    section.querySelector('[data-glass-frost]').hidden=!frosted;
    section.querySelector('[data-glass-acrylic]').hidden=!acrylic;
    section.querySelector('[data-glass-title]').textContent=acrylic?acrylicTitle():frosted?t('磨砂玻璃',"Матовое стекло"):t('液态玻璃',"Жидкое стекло");
    const resetLabel=acrylic?t('恢复亚克力材质默认值',"Восстановление акриловых дефолтов"):t('恢复玻璃默认值',"Восстановление стеклянных по умолчанию");
    const resetButton=section.querySelector('[data-glass-reset]');
    resetButton.title=resetLabel;
    resetButton.setAttribute('aria-label',resetLabel);
    section.querySelector('[data-glass-status]').hidden=store.saved||!visible;
    for(const tab of section.querySelectorAll('[data-glass-tab]'))tab.setAttribute('aria-selected',String(tab.dataset.glassTab===store.tab));
    for(const group of section.querySelectorAll('[data-glass-group]'))group.hidden=group.dataset.glassGroup!==store.tab;
    for(const key of Object.keys(glassRanges))if(active!==`${component}:${key}`)show(section,key,values[key]);
    for(const picker of section.querySelectorAll('[data-glass-color]')) {
      const key=picker.dataset.glassColor;
      if(active!==`${component}:${key}`)picker.value=key==='tint'?hex(values):acrylicHex(values);
    }
    const edge=section.querySelector('[data-glass-toggle]');
    if(edge){edge.classList.toggle('checked',values.blurEdge);edge.setAttribute('aria-checked',String(values.blurEdge));}
  };
  const sync=()=>{
    const sections=root.querySelectorAll('[data-glass-settings]');
    for(const section of sections)paint(section);
    // The shell reports the state when the page loads; ask once if a page
    // with these controls is on screen before any report arrived.
    if(sections.length&&!asked){asked=true;send('snapshot',{});}
  };
  const color=(target,final)=>{
    const section=sectionOf(target),match=/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(target.value);
    if(!section||!match)return;
    const component=section.dataset.glassSettings;
    if(target.dataset.glassColor==='acrylicColor'){
      post(component,'acrylicColor',parseInt(target.value.slice(1),16),final);
      return;
    }
    ['tintRed','tintGreen','tintBlue'].forEach((key,index)=>post(component,key,parseInt(match[index+1],16),final&&index===2));
    if(final)flush();
  };
  const input=event=>{
    const target=event.target,section=sectionOf(target);if(!section)return;
    const component=section.dataset.glassSettings;
    if(target.matches('[data-glass-color]')){active=`${component}:${target.dataset.glassColor}`;color(target,false);return;}
    const key=target.dataset.glassKey||target.dataset.glassNumber;if(!key)return;
    const raw=target.valueAsNumber;
    if(!Number.isFinite(raw)||raw<glassRanges[key][0]||raw>glassRanges[key][1])return;  // Still being typed.
    active=`${component}:${key}`;
    const value=glassValue(key,raw);show(section,key,value,target);post(component,key,value,false);
  };
  const change=event=>{
    const target=event.target,section=sectionOf(target);if(!section)return;
    const component=section.dataset.glassSettings;
    if(target.matches('[data-glass-color]')){color(target,true);active='';return;}
    const key=target.dataset.glassKey||target.dataset.glassNumber;if(!key)return;
    active='';
    const raw=target.valueAsNumber;
    if(!Number.isFinite(raw)){show(section,key,store.values[component][key]);return;}
    const value=glassValue(key,raw);show(section,key,value);post(component,key,value,true);
  };
  const reset=(component,target)=>{
    if(!glassComponents.includes(component))return false;
    const applies=key=>!target||(target==='acrylic')===acrylicKeys.includes(key);
    const matches=id=>id.startsWith(`${component}:`)&&applies(id.slice(component.length+1));
    for(const id of [...queued.keys()])if(matches(id))queued.delete(id);
    if(matches(active))active='';
    for(const [key,value] of Object.entries(glassDefaults()))if(applies(key))store.values[component][key]=value;
    sync();
    return send('reset',target?{component,target}:{component});
  };
  const click=event=>{
    const section=sectionOf(event.target);if(!section)return;
    const component=section.dataset.glassSettings;
    if(event.target.closest('[data-glass-reset]')){reset(component,isAcrylic(component)?'acrylic':'glass');return;}
    const tab=event.target.closest('[data-glass-tab]');
    if(tab){store.tab=tab.dataset.glassTab;sync();return;}
    if(event.target.closest('[data-glass-toggle]')){post(component,'blurEdge',!store.values[component].blurEdge,true);paint(section);}
  };
  const key=event=>{
    if(event.key==='Enter'&&event.target.matches?.('[data-glass-number]')){event.preventDefault();event.target.blur();}
  };
  root.addEventListener('input',input);root.addEventListener('change',change);root.addEventListener('click',click);
  root.addEventListener('keydown',key);
  return {
    receive(message) {
      asked=true;store.saved=message.saved;
      for(const component of glassComponents) {
        const next={...message.components[component]};
        // A control still in the hand keeps its newer value.
        for(const id of queued.keys())if(id.startsWith(`${component}:`)){const name=id.slice(component.length+1);next[name]=store.values[component][name];}
        if(active.startsWith(`${component}:`)) {
          const name=active.slice(component.length+1);
          for(const kept of name==='tint'?['tintRed','tintGreen','tintBlue']:[name])next[kept]=store.values[component][kept];
        }
        store.values[component]=next;
      }
      sync();
    },
    sync,reset,
    dispose() {
      if(frame)cancelAnimationFrame(frame);frame=0;queued.clear();
      root.removeEventListener('input',input);root.removeEventListener('change',change);root.removeEventListener('click',click);
      root.removeEventListener('keydown',key);
    },
  };
}
// The values shown for a component; tests and pages read, never write.
export const glassSettingsValues=component=>({...store.values[component]});
