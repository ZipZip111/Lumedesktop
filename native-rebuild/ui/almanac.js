import {escapeHTML as h} from './dom.js';
import {settingsFrame,settingsGroup,settingsSelect,syncSettingsSelect,settingsReset} from './settings-frame.js';
import {settingsWidgetSize,syncWidgetSize} from './settings-range.js';
import {glassSettingsSection} from './glass-settings.js';
import {t} from './localization.js';

const materials=()=>[['liquid-glass',t('液态玻璃',"Жидкое стекло")],['frosted-glass',t('磨砂玻璃',"Матовое стекло")],['acrylic',t('亚克力材质',"Акрил")],['none',t('无材质',"Без материала")]];
export function almanacStatus(state) {
  if(state.almanacStatus==='saving')return '';
  if(state.almanacStatus==='loading')return t('正在读取设置...',"Загрузка настроек…");
  if(state.almanacStatus==='unavailable')return t('桌面宿主未连接，黄历设置未保存',"Связь с приложением потеряна. Настройки календаря не сохранены.");
  if(state.almanacStatus==='error')return {
    runtime:t('黄历组件启动失败，请检查安装文件',"Не удалось запустить виджет лунного календаря. Проверьте файлы приложения."),
    layer:t('无法把黄历组件放到桌面层，可能有更高权限的覆盖窗口；请关闭后重试',"Не удалось разместить виджет на рабочем столе. Возможно, мешает окно с повышенными правами; закройте его и повторите попытку."),
    save:t('黄历设置保存失败，已恢复此前设置，请重试',"Не удалось сохранить настройки календаря. Предыдущие настройки восстановлены. Повторите попытку."),
    rollback:t('黄历组件恢复失败，请重新启用组件',"Не удалось восстановить виджет календаря. Включите его снова."),
  }[state.almanacError] || t('黄历配置读取失败，当前使用默认设置；尚未保存',"Не удалось загрузить настройки календаря. Используются настройки по умолчанию, пока не сохранённые.");
  if(state.almanacLoadStatus==='recovered')return t('已从备份恢复黄历配置，尚未保存到主配置',"Настройки календаря восстановлены из резервной копии и ещё не сохранены в основной конфигурации.");
  if(state.almanacMaterialStatus==='transparent-fallback')return t('当前使用兼容材质',"Используется совместимый материал.");
  return '';
}
export function almanacNotice(state,{previousStatus,hasInlineStatus=false}={}) {
  if(hasInlineStatus)return null;
  if(['error','unavailable','recovered'].includes(state.almanacStatus))return almanacStatus(state);
  if(state.almanacStatus==='saved'&&previousStatus==='saving')return t('黄历设置已应用并保存',"Настройки календаря применены и сохранены");
  return null;
}
export function almanacPage(state,tab='settings') {
  const description=t('在桌面查看农历、干支与每日宜忌。',"Лунный календарь, небесные стволы и земные ветви, благоприятные и неблагоприятные занятия на каждый день.");
  const disabled=state.almanacStatus==='saving',p=state.almanac;
  const body=tab==='settings'?
    settingsGroup(
      `<div class="setting-row">${settingsWidgetSize('almanac-size',p.width??400,400,disabled,'almanac')}</div>`+
      `<div class="setting-row"><label for="almanac-material">${t('材质设置',"Материал")}</label>${settingsSelect('almanac-material',t('材质设置',"Материал"),p.material,materials(),disabled)}</div>`,t('外观',"Внешний вид"))+
    glassSettingsSection('almanac')+
    `${settingsReset('almanac-reset',disabled)}`:
    `<div class="settings-details"><h3>${t('功能说明',"О виджете")}</h3><p>${h(description)}</p><p>${t('日期随本地时间跨日更新。宜忌内容可横向滚动，组件可拖动、调整大小或锁定。支持 1900—2100 年。',"Дата обновляется в местную полночь. Прокручивайте занятия по горизонтали. Перемещайте виджет, меняйте размер или закрепляйте. Поддерживаются 1900–2100 годы.")}</p></div>`;
  return settingsFrame({title:t('黄历',"Лунный календарь"),description,tab,body,status:almanacStatus(state),error:state.almanacStatus==='error',scope:'almanac'});
}
export function syncAlmanacControls(root,state) {
  const disabled=state.almanacStatus==='saving';
  root.querySelectorAll('[data-action="almanac-toggle"]').forEach(button=>{
    button.classList.toggle('checked',state.almanac.enabled);
    button.setAttribute('aria-checked',String(state.almanac.enabled));button.disabled=disabled;
  });
  syncSettingsSelect(root,'almanac-material',state.almanac.material,materials(),disabled);
  syncWidgetSize(root,'almanac-size',state.almanac.width??400,400,disabled);
  const reset=root.querySelector('[data-action="almanac-reset"]');if(reset)reset.disabled=disabled;
  const status=root.querySelector('[data-settings-scope="almanac"] .status');
  if(status) {
    status.textContent=almanacStatus(state);status.hidden=!status.textContent;
    status.setAttribute('role',state.almanacStatus==='error'?'alert':'status');
    status.classList.toggle('error',state.almanacStatus==='error');
  }
}
