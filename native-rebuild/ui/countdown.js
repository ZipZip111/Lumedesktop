import {escapeHTML as h,toggle} from './dom.js';
import {settingsFrame,settingsSelect,syncSettingsSelect,settingsReset,settingsColor,syncSettingsColor,settingsGroup} from './settings-frame.js';
import {settingsWidgetSize,syncWidgetSize} from './settings-range.js';
import {glassSettingsSection} from './glass-settings.js';
import {t} from './localization.js';

const materials=()=>[['liquid-glass',t('液态玻璃',"Жидкое стекло")],['frosted-glass',t('磨砂玻璃',"Матовое стекло")],['acrylic',t('亚克力材质',"Акрил")],['none',t('无材质',"Без материала")]];
// 样式一 is a 400×190 strip by default; the other two are 190×190 squares by default.
export const countdownStyles=()=>[['1',t('样式一',"Стиль 1")],['2',t('样式二',"Стиль 2")],['3',t('样式三',"Стиль 3")]];
const countdownDefaultWidth=style=>style==='1'?400:190;
export const countdownPresets=()=>[['springFestival',t('春节',"Весенний фестиваль")],['newYear',t('元旦',"Новый год")],['labourDay',t('劳动节',"День труда")],
  ['dragonBoat',t('端午节',"Праздник драконьих лодок")],['midAutumn',t('中秋节',"Фестиваль середины осени")],['nationalDay',t('国庆节',"Национальный день")],
  ['christmas',t('圣诞节',"Рождество")],['custom',t('自定义',"Пользовательский")]];
const modes=()=>[['down',t('倒数（距离这一天还有多久）',"Отсчитывайте (как долго до дня)")],['up',t('正数（从这一天起过了多久）',"Подсчитайте (сколько времени прошло с этого дня)")]];
// Days since 1970-01-01 <-> the value of a date input, in UTC so no zone shifts it.
export const countdownDateValue=days=>Number.isInteger(days)&&days>0?new Date(days*86400000).toISOString().slice(0,10):'';
export function countdownDays(value){
  const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value||'');if(!match)return null;
  const time=Date.UTC(Number(match[1]),Number(match[2])-1,Number(match[3]));
  const days=Math.round(time/86400000);
  return Number.isInteger(days)&&days>0&&days<=2932896&&new Date(time).getUTCDate()===Number(match[3])?days:null;
}
export function countdownSummary(p){
  if(!p.set)return t('还没有设置日期',"Дата еще не установлена");
  const date=countdownDateValue(p.date).replaceAll('-','.');
  const count=p.days>0?t(`还有 ${p.days} 天`,`${p.days} Дни, чтобы пойти`):p.days<0?t(`已过去 ${-p.days} 天`,`${-p.days} дней с тех пор`):p.mode==='up'?t('第一天',"День один"):t('就是今天',"Сегодня");
  return `${p.title} · ${date} · ${count}`;
}
export function countdownStatus(state){
  if(state.countdownStatus==='saving')return '';
  if(state.countdownStatus==='loading')return t('正在读取设置...',"Загрузка настроек…");
  if(state.countdownStatus==='unavailable')return t('桌面宿主未连接，倒数日设置未保存',"Настольный хост отключен. Настройки обратного отсчета не были сохранены.");
  if(state.countdownStatus==='error')return {
    runtime:t('倒数日启动失败，请检查安装文件',"Не удалось начать обратный отсчет. Проверить файлы установки."),
    layer:t('无法把倒数日放到桌面层，可能有更高权限的覆盖窗口；请关闭后重试',"Не удалось разместить обратный отсчет на настольном слое. Наложение с более высокой привилегией может заблокировать его; закрыть и попробовать еще раз."),
    save:t('倒数日设置保存失败，已恢复此前设置，请重试',"Не удалось сохранить настройки обратного отсчета. Предыдущие настройки восстановлены. Пожалуйста, попробуйте еще раз."),
    rollback:t('倒数日恢复失败，请重新启用组件',"Не удалось восстановить обратный отсчет, включить его снова."),
  }[state.countdownError]||t('倒数日配置读取失败，当前使用默认设置；尚未保存',"Не удалось загрузить настройки обратного отсчета. Используя дефолты; еще не сохранены.");
  if(state.countdownLoadStatus==='recovered')return t('已从备份恢复倒数日配置，尚未保存到主配置',"Настройки обратного отсчета восстановлены из резервного копирования; еще не сохранены в основной конфигурации.");
  if(state.countdownMaterialStatus==='transparent-fallback')return t('当前使用兼容材质',"Используется совместимый материал.");
  return '';
}
export function countdownNotice(state,{previousStatus,hasInlineStatus=false}={}){
  if(hasInlineStatus)return null;
  if(['error','unavailable','recovered'].includes(state.countdownStatus))return countdownStatus(state);
  if(state.countdownStatus==='saved'&&previousStatus==='saving')return t('倒数日设置已应用并保存',"Настройки обратного отсчета применены и сохранены");
  return null;
}
const custom=p=>p.preset==='custom';
export function countdownPage(state,tab='settings'){
  const description=t('在桌面倒数到一个日子，或者从一个日子起正数：节日、生日、纪念日、截止日。',"Отсчитайте до дня на рабочем столе или до одного: праздник, день рождения, годовщина, крайний срок.");
  const disabled=state.countdownStatus==='saving',p=state.countdown;
  const defaultWidth=countdownDefaultWidth(p.style||'1');
  const body=tab==='settings'?
    settingsGroup(
      `<div class="setting-row"><label data-countdown-summary>${h(countdownSummary(p))}</label><div class="clock-position"><button type="button" class="settings-reset-button clock-position-button" data-action="countdown-edit" ${disabled?'disabled':''}><span class="settings-reset-button__label">${t('编辑标题和日期',"Редактировать название и дату")}</span></button></div></div>`+
      `<div class="setting-row"><label for="countdown-preset">${t('日子',"День")}</label>${settingsSelect('countdown-preset',t('日子',"День"),p.preset,countdownPresets(),disabled)}</div>`+
      `<div class="setting-row"><label for="countdown-mode">${t('计数方式',"считать")}</label>${settingsSelect('countdown-mode',t('计数方式',"считать"),p.mode,modes(),disabled)}</div>`+
      `<div class="setting-row" data-countdown-custom${custom(p)?'':' hidden'}><label for="countdown-date">${t('日期',"Дата")}</label><input id="countdown-date" class="settings-date" type="date" data-countdown-date min="1970-01-02" max="9999-12-31" value="${h(countdownDateValue(p.date))}" ${disabled?'disabled':''}></div>`+
      `<div class="setting-row" data-countdown-yearly${custom(p)&&p.mode==='down'?'':' hidden'}><label>${t('每年重复',"Повторять каждый год")}</label>${toggle(p.yearly,t('每年重复',"Повторять каждый год"),'countdown-yearly',disabled)}</div>`,
      t('事件',"Событие"))+
    settingsGroup(
      `<div class="setting-row"><label for="countdown-style">${t('倒数日样式',"Стиль")}</label>${settingsSelect('countdown-style',t('倒数日样式',"Стиль"),p.style||'1',countdownStyles(),disabled)}</div>`+
      `<div class="setting-row">${settingsWidgetSize('countdown-size',p.width??defaultWidth,defaultWidth,disabled,'countdown')}</div>`+
      settingsColor('countdown-color',t('文字颜色',"Цвет текста"),p.color,disabled)+
      settingsColor('countdown-accent',t('强调色',"Акцентный цвет"),p.accent,disabled)+
      `<div class="setting-row"><label for="countdown-material">${t('材质设置',"Материал")}</label>${settingsSelect('countdown-material',t('材质设置',"Материал"),p.material,materials(),disabled)}</div>`,
      t('外观',"Внешний вид"))+
    glassSettingsSection('countdown')+
    settingsReset('countdown-reset',disabled):
    `<div class="settings-details"><h3>${t('功能说明',"О виджете")}</h3><p>${h(description)}</p>
      <p>${t('默认倒数到下一个春节。「日子」里可以换成元旦、劳动节、端午、中秋、国庆、圣诞，这些节日每年自动换到下一次；选「自定义」后用自己的标题和日期。',"День предлагает Новый год, День труда, Лодку Дракона и Фестивали середины осени, Национальный день и Рождество, которые переходят к своей следующей дате сами по себе; Пользователь использует название и дату.")}</p>
      <p>${t('「计数方式」选正数时从所选日期起累计天数，适合纪念日，显示为「已过去 N 天」。倒数时打开「每年重复」，生日、纪念日每年自动续上。',"С отсчетом дней с выбранной даты складываются, что подходит к годовщине; показаны как дни с тех пор. С отсчетом каждый год повторяет день рождения или годовщину, приближающуюся.")}</p>
      <p>${t('样式一是长条，样式二、三是方形。文字默认白色，可调；样式三的天数用强调色，默认也是白色，可以单独改。想同时看几个日子，在组件上右键「新建倒数日」，每个都能单独设置。',"Стиль 1 — полоса, стили 2 и 3 квадрата. Текст белый по умолчанию и может быть изменен; стиль 3 показывает дни в цвете акцента, также белый по умолчанию, который можно установить самостоятельно. В течение нескольких дней сразу щелкните правой кнопкой мыши виджет и выберите Новый обратный отсчет; каждый имеет свои настройки.")}</p>
    </div>`;
  return settingsFrame({title:t('倒数日',"Обратный отсчёт"),description,tab,body,status:countdownStatus(state),error:state.countdownStatus==='error',scope:'countdown'});
}
export function syncCountdownControls(root,state){
  const disabled=state.countdownStatus==='saving',p=state.countdown;
  root.querySelectorAll('[data-action="countdown-toggle"]').forEach(button=>{
    button.classList.toggle('checked',p.enabled);button.setAttribute('aria-checked',String(p.enabled));button.disabled=disabled;
  });
  root.querySelectorAll('[data-action="countdown-yearly"]').forEach(button=>{
    button.classList.toggle('checked',p.yearly);button.setAttribute('aria-checked',String(p.yearly));button.disabled=disabled;
  });
  const summary=root.querySelector('[data-countdown-summary]');if(summary)summary.textContent=countdownSummary(p);
  const edit=root.querySelector('[data-action="countdown-edit"]');if(edit)edit.disabled=disabled;
  const customRow=root.querySelector('[data-countdown-custom]');if(customRow)customRow.hidden=!custom(p);
  const yearlyRow=root.querySelector('[data-countdown-yearly]');if(yearlyRow)yearlyRow.hidden=!(custom(p)&&p.mode==='down');
  const date=root.querySelector('[data-countdown-date]');
  if(date){date.disabled=disabled;if(date.ownerDocument.activeElement!==date)date.value=countdownDateValue(p.date);}
  syncSettingsSelect(root,'countdown-preset',p.preset,countdownPresets(),disabled);
  syncSettingsSelect(root,'countdown-mode',p.mode,modes(),disabled);
  syncSettingsSelect(root,'countdown-style',p.style||'1',countdownStyles(),disabled);
  const defaultWidth=countdownDefaultWidth(p.style||'1');
  syncWidgetSize(root,'countdown-size',p.width??defaultWidth,defaultWidth,disabled);
  syncSettingsSelect(root,'countdown-material',p.material,materials(),disabled);
  syncSettingsColor(root,'countdown-color',p.color,disabled);
  syncSettingsColor(root,'countdown-accent',p.accent,disabled);
  const reset=root.querySelector('[data-action="countdown-reset"]');if(reset)reset.disabled=disabled;
  const status=root.querySelector('[data-settings-scope="countdown"] .status');
  if(status){status.textContent=countdownStatus(state);status.hidden=!status.textContent;
    status.setAttribute('role',state.countdownStatus==='error'?'alert':'status');status.classList.toggle('error',state.countdownStatus==='error');}
}
