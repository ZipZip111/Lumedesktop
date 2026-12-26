import {escapeHTML as h,toggle} from './dom.js';
import {settingsFrame,settingsSelect,syncSettingsSelect,settingsReset,settingsGroup} from './settings-frame.js';
import {settingsRange,syncSettingsRange,settingsWidgetSize,syncWidgetSize} from './settings-range.js';
import {glassSettingsSection} from './glass-settings.js';
import {t} from './localization.js';

const materials=()=>[['liquid-glass',t('液态玻璃',"Жидкое стекло")],['frosted-glass',t('磨砂玻璃',"Матовое стекло")],['acrylic',t('亚克力材质',"Акрил")],['none',t('无材质',"Без материала")]];
// 样式一 is a 400×190 strip by default, 样式二 a 190×190 square by default; either can be resized.
export const momentsStyles=()=>[['1',t('样式一',"Стиль 1")],['2',t('样式二',"Стиль 2")]];
const momentsDefaultWidth=style=>style==='2'?190:400;
export const momentsLimit=60;
export function momentsSummary(p){
  const count=p.items.length;
  if(!count)return t('还没有添加照片或视频',"Фото и видео пока нет");
  const videos=p.items.filter(item=>item.video).length,photos=count-videos;
  return [photos?t(`${photos} 张照片`,`${photos} фото${photos===1?'':"с"}`):'',videos?t(`${videos} 个视频`,`${videos} видео${videos===1?'':"с"}`):'']
    .filter(Boolean).join(t('，',', '));
}
export function momentsStatus(state){
  if(state.momentsStatus==='saving')return '';
  if(state.momentsStatus==='loading')return t('正在读取设置...',"Загрузка настроек…");
  if(state.momentsStatus==='unavailable')return t('桌面宿主未连接，时光设置未保存',"Настольный хост отключен. Настройки моментов не сохранены.");
  if(state.momentsStatus==='error')return {
    runtime:t('时光组件启动失败，请检查安装文件',"Не удалось запустить виджет «Фотомоменты». Проверьте файлы приложения."),
    layer:t('无法把时光组件放到桌面层，可能有更高权限的覆盖窗口；请关闭后重试',"Не удалось разместить виджет Moments на настольном слое. Наложение более высокой привилегии может заблокировать его; закрыть и попробовать еще раз."),
    save:t('时光设置保存失败，已恢复此前设置，请重试',"Не удалось сохранить настройки Moments. Предыдущие настройки восстановлены. Пожалуйста, попробуйте еще раз."),
    rollback:t('时光组件恢复失败，请重新启用组件',"Не удалось восстановить виджет «Фотомоменты». Включите его снова."),
  }[state.momentsError]||t('时光配置读取失败，当前使用默认设置；尚未保存',"Не удалось загрузить настройки Moments. Используя дефолты; еще не сохранены.");
  if(state.momentsLoadStatus==='recovered')return t('已从备份恢复时光配置，尚未保存到主配置',"Настройки фотомоментов восстановлены из резервной копии и ещё не сохранены.");
  if(state.momentsMaterialStatus==='transparent-fallback')return t('当前使用兼容材质',"Используется совместимый материал.");
  return '';
}
export function momentsNotice(state,{previousStatus,hasInlineStatus=false}={}){
  if(hasInlineStatus)return null;
  if(['error','unavailable','recovered'].includes(state.momentsStatus))return momentsStatus(state);
  if(state.momentsStatus==='saved'&&previousStatus==='saving')return t('时光设置已应用并保存',"Настройки фотомоментов применены и сохранены");
  return null;
}
const button=(action,label,disabled)=>`<button type="button" class="settings-reset-button clock-position-button" data-action="${action}" ${disabled?'disabled':''}><span class="settings-reset-button__label">${h(label)}</span></button>`;
// One row per file: its kind, its name and a button that takes it out.
const list=(p,disabled)=>p.items.map((item,index)=>
  `<div class="setting-row"><label>${h(item.video?t('视频',"Видео"):t('照片',"Фото"))} · ${h(item.name)}</label><div class="clock-position">${button(`moments-remove-${index+1}`,t('移除',"Удалить"),disabled)}</div></div>`).join('');
const listKey=p=>p.items.map(item=>(item.video?'v:':'p:')+item.name).join('\n');
export function momentsPage(state,tab='settings'){
  const description=t('把自己的照片和视频放在桌面上。',"Поместите свои собственные фотографии и видео на рабочий стол.");
  const disabled=state.momentsStatus==='saving',p=state.moments,full=p.items.length>=momentsLimit;
  const defaultWidth=momentsDefaultWidth(p.style||'1');
  const body=tab==='settings'?
    settingsGroup(
      `<div class="setting-row"><label data-moments-summary>${h(momentsSummary(p))}</label><div class="clock-position">${button('moments-add',t('添加照片或视频',"Добавить фотографии или видео"),disabled||full)}${button('moments-clear',t('全部移除',"Удалить все"),disabled||!p.items.length)}</div></div>`+
      `<div data-moments-list data-key="${h(listKey(p))}">${list(p,disabled)}</div>`,
      t('内容',"Контент"))+
    settingsGroup(
      `<div class="setting-row">${settingsRange('moments-interval',t('每张照片停留',"Время на фото"),p.interval,3,600,t(' 秒',' s'),disabled,'moments','interval')}</div>`+
      `<div class="setting-row"><label>${t('随机顺序',"Перетасовка")}</label>${toggle(p.shuffle,t('随机顺序',"Перетасовка"),'moments-shuffle',disabled)}</div>`,
      t('轮播',"Слайд-шоу"))+
    settingsGroup(
      `<div class="setting-row"><label for="moments-style">${t('时光样式',"Стиль")}</label>${settingsSelect('moments-style',t('时光样式',"Стиль"),p.style||'1',momentsStyles(),disabled)}</div>`+
      `<div class="setting-row">${settingsWidgetSize('moments-size',p.width??defaultWidth,defaultWidth,disabled,'moments')}</div>`+
      `<div class="setting-row"><label for="moments-material">${t('材质设置',"Материал")}</label>${settingsSelect('moments-material',t('材质设置',"Материал"),p.material,materials(),disabled)}</div>`,
      t('外观',"Внешний вид"))+
    glassSettingsSection('moments')+
    settingsReset('moments-reset',disabled):
    `<div class="settings-details"><h3>${t('功能说明',"О виджете")}</h3><p>${h(description)}</p>
      <p>${t('在本页点「添加照片或视频」，或者把文件直接拖到组件上；还没有添加时组件显示一张自带的封面，鼠标移上去中间会出现添加按钮。一个组件最多 60 个文件。文件留在原处，这里只记住位置：移动或删除原文件后，它就显示不出来了。',"Выберите Добавить фотографии или видео на этой странице, или опустить файлы на виджет; до тех пор виджет показывает собственное изображение обложки, и кнопка добавления появляется в его середине под указателем. Виджет содержит до 60 файлов. Файлы остаются там, где они находятся, и запоминается только их местоположение: как только оригинал перемещается или удаляется, он больше не может быть показан.")}</p>
      <p>${t('画面铺满整个组件，多出的部分裁掉。视频静音循环播放。有多个文件时轮流显示：照片停留设定的秒数，视频播完一遍再换下一个。动图只显示第一帧。',"Картинка заполняет весь виджет и перелив отключается. Видео воспроизводятся без звука, снова и снова. С несколькими файлами они берут обороты: фото остается на заданное количество секунд, видео проигрывается один раз. Анимированные изображения показывают только свой первый кадр.")}</p>
      <p>${t('样式一是长条，样式二是方形，两种都可以再拖动边缘调整大小。组件关闭或被完全遮住时不解码，不占资源。想同时放几组，在组件上右键「新建时光」。',"Стиль 1 — полоса, а стиль 2 — квадрат; либо может быть изменен по краям. Ничто не декодируется, пока виджет закрыт или полностью покрыт. Для нескольких наборов сразу щелкните правой кнопкой мыши виджет и выберите Новые моменты.")}</p>
    </div>`;
  return settingsFrame({title:t('时光',"Фотомоменты"),description,tab,body,status:momentsStatus(state),error:state.momentsStatus==='error',scope:'moments'});
}
export function syncMomentsControls(root,state){
  const disabled=state.momentsStatus==='saving',p=state.moments;
  root.querySelectorAll('[data-action="moments-toggle"]').forEach(control=>{
    control.classList.toggle('checked',p.enabled);control.setAttribute('aria-checked',String(p.enabled));control.disabled=disabled;
  });
  root.querySelectorAll('[data-action="moments-shuffle"]').forEach(control=>{
    control.classList.toggle('checked',p.shuffle);control.setAttribute('aria-checked',String(p.shuffle));control.disabled=disabled;
  });
  const summary=root.querySelector('[data-moments-summary]');if(summary)summary.textContent=momentsSummary(p);
  const add=root.querySelector('[data-action="moments-add"]');if(add)add.disabled=disabled||p.items.length>=momentsLimit;
  const clear=root.querySelector('[data-action="moments-clear"]');if(clear)clear.disabled=disabled||!p.items.length;
  const rows=root.querySelector('[data-moments-list]');
  if(rows){
    // The rows are rebuilt only when the files changed, so a pointer over a button stays over it.
    const key=listKey(p);
    if(rows.dataset.key!==key){rows.innerHTML=list(p,disabled);rows.dataset.key=key;}
    else rows.querySelectorAll('button').forEach(control=>{control.disabled=disabled;});
  }
  syncSettingsRange(root,'moments-interval',p.interval,3,600,t(' 秒',' s'),disabled);
  syncSettingsSelect(root,'moments-style',p.style||'1',momentsStyles(),disabled);
  const defaultWidth=momentsDefaultWidth(p.style||'1');
  syncWidgetSize(root,'moments-size',p.width??defaultWidth,defaultWidth,disabled);
  syncSettingsSelect(root,'moments-material',p.material,materials(),disabled);
  const reset=root.querySelector('[data-action="moments-reset"]');if(reset)reset.disabled=disabled;
  const status=root.querySelector('[data-settings-scope="moments"] .status');
  if(status){status.textContent=momentsStatus(state);status.hidden=!status.textContent;
    status.setAttribute('role',state.momentsStatus==='error'?'alert':'status');status.classList.toggle('error',state.momentsStatus==='error');}
}
