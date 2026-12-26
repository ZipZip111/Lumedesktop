import {MUSIC_ICONS} from './music-icons.js';

export const MUSIC_PROVIDERS = ['qq','netease','kugou','qishui'];
const labels = {netease:"Облачная музыка с поддержкой Web",qq:"QQQ музыка",kugou:"Крутая собачья музыка.",qishui:"Содовая музыка."};
const badges = {netease:"облака",qq:'Q',kugou:'K',qishui:"Газ"};
const exact = (value, keys, optional=[]) => value && typeof value === 'object' && !Array.isArray(value) &&
  keys.every(key => Object.hasOwn(value,key)) && Object.keys(value).every(key=>keys.includes(key)||optional.includes(key));
const count = value => Number.isSafeInteger(value) && value >= 0;
const text = (value,max) => typeof value === 'string' && value.length <= max;
const busy = account => ['loading','authorizing'].includes(account.status);
const empty = provider => ({provider,request:0,status:'signed-out',phase:'',userId:'',displayName:'',qrImage:'',qrText:'',error:''});
const cleanQr = account => ({...account,qrImage:'',qrText:'',phase:''});
const membershipKinds = ['qq-green-vip','qq-super-vip','netease-vip','netease-svip','kugou-vip','qishui-vip'];
// Higher tiers include the lower ones' benefits, so one badge describes the
// account: the highest active tier, or a single dimmed badge when none is.
const membershipRank = {'qq-super-vip':2,'qq-green-vip':1,'netease-svip':2,'netease-vip':1,'kugou-vip':1,'qishui-vip':1};
export function visibleMemberships(list) {
  const items = Array.isArray(list) ? list : [];
  const active = items.filter(item=>item.active).sort((a,b)=>(membershipRank[b.kind]||0)-(membershipRank[a.kind]||0));
  if (active.length) return [active[0]];
  return items.length ? [items.slice().sort((a,b)=>(membershipRank[a.kind]||0)-(membershipRank[b.kind]||0))[0]] : [];
}
function membershipTitle(item) {
  if (!item.active) return `${item.label}(не работает)`;
  if (!item.expiresAt) return item.label;
  const date = new Date(item.expiresAt);
  return `${item.label} \u00b7 ${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')} Из-за`;
}
export function musicProviderImage(value) {
  if (!text(value,2048) || /[\u0000-\u0020\\]/.test(value)) return '';
  try {
    const url = new URL(value);
    return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&[
      'y.qq.com','y.gtimg.cn','qpic.y.qq.com','q1.qlogo.cn','q2.qlogo.cn','thirdqq.qlogo.cn',
      'p1.music.126.net','p2.music.126.net','p3.music.126.net','p4.music.126.net',
      'imge.kugou.com','imgessl.kugou.com',
      'p3.douyinpic.com','p6.douyinpic.com','p9.douyinpic.com','p11.douyinpic.com','p26.douyinpic.com',
      'p1-douyin.byteimg.com','p3-douyin.byteimg.com','p6-douyin.byteimg.com','p9-douyin.byteimg.com',
    ].includes(url.hostname) ? url.href : '';
  } catch {return '';}
}

export function validMusicProviderAccountCommand(action, fields) {
  return action === 'snapshot' ? exact(fields,[]) :
    ['begin','cancel','logout','refresh'].includes(action) && exact(fields,['provider','request']) &&
    MUSIC_PROVIDERS.includes(fields.provider) && count(fields.request) && fields.request > 0;
}

export function validMusicProviderAccountMessage(message) {
  return exact(message,['version','type','revision','accounts']) && message.version === 1 &&
    message.type === 'music-provider-account-state' && count(message.revision) &&
    Array.isArray(message.accounts) && message.accounts.length === MUSIC_PROVIDERS.length &&
    new Set(message.accounts.map(account=>account?.provider)).size === MUSIC_PROVIDERS.length &&
    message.accounts.every(account => exact(account,['provider','request','status','phase','userId','displayName','qrImage','qrText','error'],['avatarUrl','memberships','loginMode']) &&
      MUSIC_PROVIDERS.includes(account.provider) && count(account.request) &&
      ['signed-out','loading','authorizing','signed-in','expired','error'].includes(account.status) &&
      ['','waiting','scanned','downloading','extracting'].includes(account.phase) &&
      (!['downloading','extracting'].includes(account.phase) ||
        account.status==='loading'&&account.qrImage===''&&account.qrText==='') &&
      text(account.userId,128) && text(account.displayName,256) &&
      (account.loginMode===undefined||account.loginMode==='qr') &&
      text(account.qrText,2048) && text(account.qrImage,350000) &&
      (account.avatarUrl===undefined||account.avatarUrl===''||!!musicProviderImage(account.avatarUrl)) &&
      (account.memberships===undefined||Array.isArray(account.memberships)&&account.memberships.length<=8&&
        account.memberships.every(item=>exact(item,['kind','label','iconUrl','level','active'],['expiresAt'])&&
          membershipKinds.includes(item.kind)&&text(item.label,128)&&
          (item.iconUrl===''||!!musicProviderImage(item.iconUrl))&&count(item.level)&&item.level<=1000&&
          typeof item.active==='boolean'&&(item.expiresAt===undefined||count(item.expiresAt)))) &&
      (account.qrImage === '' || /^data:image\/png;base64,(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(account.qrImage) &&
        account.qrImage.length > 22) &&
      (['','network','service','invalid-response','storage','expired','cancelled','unavailable','unsupported','access-denied',
        'runtime-download','runtime-integrity','runtime-archive','runtime-archive-unavailable',
        'qq-status-response','qq-authorization-response','qq-device-response','qq-credential-response','qq-profile-response',
        'qq-credential-network','qq-credential-malformed','qq-credential-missing-id',
        'qq-credential-missing-key','qq-credential-expired','rate-limited','not-confirmed'].includes(account.error) ||
        /^(?:qq-credential-(?:http-[0-9]{3}|code-[0-9]{1,8})|netease-code-[0-9]{1,8})$/.test(account.error) ||
        /^network-(?:dns-failed|ipv6-failed|ipv4-failed|timeout|proxy)$/.test(account.error)));
}

// This controller owns public auth state only. Native owns credentials and polling.
export function createMusicProviderAccount({send, now=Date.now} = {}) {
  let accounts = MUSIC_PROVIDERS.map(empty), revision = -1, sequence = 0;
  let selected = 'netease', modal = '', active = '', disposed = false, awaitingSnapshot = false;
  const listeners = new Set();
  const snapshot = () => structuredClone({accounts,selected,modal});
  const emit = () => {for (const listener of listeners) listener(snapshot());};
  const get = provider => accounts.find(account=>account.provider === provider);
  const replace = account => {accounts = accounts.map(value=>value.provider === account.provider ? account : value);};
  const post = (action,fields={}) => {
    try {return send?.(action,fields) === true;} catch {return false;}
  };
  function command(action,provider) {
    const request = Math.max(sequence,now(),...accounts.map(account=>account.request)) + 1;
    if (!Number.isSafeInteger(request)) return false;
    sequence = request;
    const previous = get(provider);
    // Fence replies before posting: test/native transports may reply synchronously.
    replace({...cleanQr(previous),request,
      status:action === 'cancel' ? (previous.userId ? 'signed-in' : 'signed-out') : 'loading',error:''});
    if (!post(action,{provider,request})) {
      replace({...cleanQr(previous),request,status:'error',error:'service'});
      return false;
    }
    return true;
  }
  function close() {
    modal = '';
    const provider = active;
    active = '';
    if (provider) command('cancel',provider);
    accounts = accounts.map(cleanQr);
    emit();
  }
  return {
    snapshot,
    subscribe(listener) {listeners.add(listener);return ()=>listeners.delete(listener);},
    load() {
      if(disposed)return false;
      if(revision<0){awaitingSnapshot=true;accounts=accounts.map(account=>({...account,status:'loading'}));emit();}
      const sent=post('snapshot');
      if(!sent&&awaitingSnapshot){awaitingSnapshot=false;accounts=accounts.map(account=>({...account,status:'error',error:'service'}));emit();}
      return sent;
    },
    open(provider=selected) {
      if (disposed || !MUSIC_PROVIDERS.includes(provider)) return false;
      if (modal === provider) return true;
      if (modal || active) close();
      modal = provider; selected = provider;
      if (!connected(get(provider)) && !busy(get(provider)) && !awaitingSnapshot) {
        active = provider;
        if (!command('begin',provider)) active = '';
      }
      emit();
      return true;
    },
    select(provider) {
      if (disposed || !MUSIC_PROVIDERS.includes(provider)) return false;
      if (modal && modal !== provider) close();
      selected = provider;
      emit();
      return true;
    },
    retry() {
      if (disposed || !modal || connected(get(modal)) || get(modal).status === 'loading') return false;
      if (active) command('cancel',active);
      active = modal;
      const sent = command('begin',modal);
      if (!sent) active = '';
      emit();
      return sent;
    },
    action(action,provider=selected) {
      if (disposed || !['refresh','logout'].includes(action) || !MUSIC_PROVIDERS.includes(provider) ||
        busy(get(provider))) return false;
      if (active) close();
      const sent = command(action,provider);
      emit();
      return sent;
    },
    close() {if (!disposed) close();},
    receive(message) {
      if (disposed || !validMusicProviderAccountMessage(message) || message.revision <= revision) return false;
      const resumeOpen=awaitingSnapshot;
      awaitingSnapshot=false;
      revision = message.revision;
      for (const account of message.accounts) {
        if (account.request < get(account.provider).request) continue;
        const loginSucceeded = active === modal && active === account.provider &&
          account.request === get(account.provider).request && account.status === 'signed-in';
        sequence = Math.max(sequence,account.request);
        replace(account.status==='loading' || active === account.provider && busy(account) ? {...account} : cleanQr(account));
        if (active === account.provider && !busy(account)) active = '';
        if (loginSucceeded) modal = '';
      }
      if (!modal && !get(selected).userId) selected = accounts.find(account=>account.userId)?.provider || selected;
      if(resumeOpen&&modal&&!active&&!connected(get(modal))&&get(modal).status==='signed-out') {
        active=modal;
        if(!command('begin',modal))active='';
      }
      emit();
      return true;
    },
    dispose() {
      if (disposed) return;
      close();
      disposed = true;
      accounts = MUSIC_PROVIDERS.map(empty);
      listeners.clear();
    },
  };
}

const badge = provider => `<span class="MusicProviderBadge" data-provider="${provider}" aria-hidden="true">${badges[provider]}</span>`;
const connected=account=>account?.status==='signed-in'||!!account?.userId;
// Platforms already signed in are switched to; the rest open their QR login.
const connectLabel=(provider,signedIn)=>`${signedIn?"Управление":"Соединение"}${labels[provider]}`;
export function musicProviderButtons(accounts=[]) {
  return MUSIC_PROVIDERS.map(provider=>{
    const signedIn=connected(accounts.find(account=>account?.provider===provider));
    return `<button type="button" class="MusicProviderButton" data-music-provider-open="${provider}" data-signed-in="${signedIn}">${badge(provider)}<span data-music-provider-label="${provider}">${connectLabel(provider,signedIn)}</span></button>`;
  }).join('');
}
export function musicProviderAccountPanel() {
  return `<div class="MusicProviderAccounts">
    <button type="button" class="MusicProviderAccountSync" data-music-provider-open="">${MUSIC_ICONS.user}<span>Музыкальный счет</span></button>\n    <section class=\"MusicProviderAccountActive\" data-music-provider-active data-provider=\"netease\" aria-label=\"Текущий музыкальный счет\" hidden>\n      <div class=\"MusicProviderAccountIdentity\">\n        <span class=\"MusicProviderAccountAvatar\">${MUSIC_ICONS.user}<img data-music-provider-avatar alt=\"\" decoding=\"async\" referrerpolicy=\"no-referrer\" hidden></span>\n        <div class=\"MusicProviderAccountCopy\"><strong data-music-provider-active-name></strong><div class=\"MusicProviderMemberships\" data-music-provider-memberships aria-label=\"Идентификация члена\"></div></div>\n      </div>\n      <button type=\"button\" class=\"MusicIconButton\" data-music-provider-manage title=\"Учетная запись Music Account\" aria-label=\"Учетная запись Music Account\">${MUSIC_ICONS.logout}</button>\n    </section>\n    <div class=\"MusicProviderAccountGuest\" data-music-provider-guest><p data-music-provider-summary>Туристический режим</p><button type=\"button\" data-music-action=\"account-home\">Логин на первой странице</button></div>\n    <button type=\"button\" class=\"MusicProviderAccountSync\" data-music-provider-refresh hidden>${MUSIC_ICONS.reset}<span data-music-provider-sync-label>Синхронизация данных</span></button>\n    <p class=\"MusicProviderAccountError\" data-music-provider-error role=\"alert\" hidden></p>\n  </div>`;
}

const errors = {
  'runtime-download':"Загрузка музыкального компонента не удалась. Нажмите, чтобы попробовать еще раз после проверки сети",
  'runtime-integrity':"Этот музыкальный компонент вышел из строя, поэтому исправьте компонент. Если ремонт не удался, накройте установку полным установочным пакетом.",
  'runtime-archive':"Музыкальные компоненты, которые были загружены, не были проверены. Пожалуйста, попробуйте еще раз",
  'runtime-archive-unavailable':"Сервер не имеет этой версии музыкального компонента, пожалуйста, перезаписывайте установку с полным пакетом установки.",
  unavailable:"Служба входа на платформу недоступна, пожалуйста, попробуйте позже.",
  unsupported:"Этот логин не поддерживается в текущей операционной среде.",
  'access-denied':"Делегирование полномочий для платформы не завершено. Пожалуйста, повторно введите и подтвердите разрешение.",
  'qq-status-response':"Сканирование QQQ ненормально.",
  'qq-authorization-response':"QQQ Сканирование подтверждено, обмен разрешения не завершен, пожалуйста, попробуйте еще раз",
  'qq-device-response':"Проверка устройства QQQ не завершена, пожалуйста, попробуйте еще раз позже.",
  'qq-credential-response':"Не удалось закрыть временную папку: %",
  'qq-credential-network':"Не удалось закрыть временную папку: %",
  'qq-credential-malformed':"Концерты QQQ Ответ на аномальный формат, пожалуйста, попробуйте еще раз",
  'qq-credential-missing-id':"QQQ Music ваучер пропавший идентификатор учетной записи, пожалуйста, попробуйте еще раз",
  'qq-credential-missing-key':"В музыкальном сертификате QQQ отсутствуют ключи, пожалуйста, попробуйте еще раз.",
  'qq-credential-expired':"Не удалось закрыть временную папку: %",
  'qq-profile-response':"Не удалось закрыть временную папку: %",
  network:"Подключение к сети не удалось, пожалуйста, попробуйте еще раз",
  service:"Услуга входа недоступна, пожалуйста, попробуйте еще раз",
  'invalid-response':"Двумерная загрузка кода не удалась.",
  storage:"Сохраненная учетная запись не удалась, пожалуйста, попробуйте снова",
  expired:"Двумерный код истек. Пожалуйста, обновите.",
  cancelled:"Login отменяется",
  'not-confirmed':"Сканирование, но не подтверждено по телефону. 2D-код не работает.",
};
function statusText(account) {
  if (account.status==='loading' && account.phase==='downloading') return "Скачать музыкальные компоненты...";
  if (account.status==='loading' && account.phase==='extracting') return "Подготовка музыкальных компонентов...";
  if (account.error) {
    // QQ Music rejects the confirmation with 20279 once the account has no free
    // device slot (free 1, green VIP 3, super VIP 5). Point at the fix instead of
    // reporting a bare interface code.
    if (account.error === 'qq-credential-code-20279')
      return "QQQ Music Login Device достиг своего предела: пожалуйста, откройте QQQ Music Client Setup Device Management, удалите неиспользуемое устройство и перекодируйте его.";
    // The rest of Folia's QQ business-code table (protocol/businessCodes.js).
    const qqCode = /^qq-credential-code-([0-9]{1,8})$/.exec(account.error)?.[1];
    if (qqCode) return {
      '20277':"QQQ Music Account в настоящее время ограничен и не может войти на новое устройство.Пожалуйста, просмотрите статус учетной записи в приложении QQQ Music App.",
      '20278':"QQQ Music Account в настоящее время ограничен и не может войти на новое устройство.Пожалуйста, просмотрите статус учетной записи в приложении QQQ Music App.",
      '20450':"QQQ Music Account заблокирован и не может войти в систему",
      '20272':"Учетная запись QQ Q Music сначала должна быть привязана: пожалуйста, перекодируйте в приложении QQ Q Music после того, как намек будет привязан.",
      '20274':"Учетная запись QQ Q Music сначала должна быть привязана: пожалуйста, перекодируйте в приложении QQ Q Music после того, как намек будет привязан.",
      '20261':"QQQ, музыка отключила этот логин. Пожалуйста, перекодируйте его позже.",
      '104604':"QQQ, запись музыки слишком часто. Пожалуйста, подождите несколько минут, чтобы обновить 2-мерный код.",
    }[qqCode] || `QQQ Music Login (интерфейсный код) ${qqCode}）`;
    const neteaseCode = /^netease-code-([0-9]{1,8})$/.exec(account.error)?.[1];
    if (neteaseCode) return neteaseCode === '8821'
      ? "Кибероблачная музыка запускает клиренс безопасности (8821): Пожалуйста, обновите 2D-код позже или регулярно используйте его в музыкальном приложении Web Cloud."
      : `Музыка с поддержкой Интернета отклонила этот логин. ${neteaseCode}Пожалуйста, попробуйте еще раз позже.`;
    if (account.error === 'rate-limited')
      return `${labels[account.provider]}Попросите повторить попытку позже: просто подождите несколько минут, чтобы обновить двумерный код.`;
    if (/^network-(?:dns-failed|ipv6-failed|ipv4-failed|timeout|proxy)$/.test(account.error))
      return {
        'network-dns-failed':"Не удалось разобрать адрес сервера музыкальной платформы: пожалуйста, проверьте сеть или замените DNS на 223.5.5/119.29.29.29 и перезапустите Lume, а затем сканируйте",
        'network-ipv6-failed':"Подключение IPv6 вышло из строя, IPv4 в норме: пожалуйста, перезагрузите Lume после закрытия IPv6 (или сетевой интерфейс teredo set state disabled) в настройках системной сети.",
        'network-ipv4-failed':"Подключение к музыкальной платформе не удалось: заменить сеть (например, точки доступа сотового телефона), перезапустить Lume после закрытия прокси-сервера или ускорителя.",
        'network-timeout':"Подключитесь к музыкальной платформе вовремя: пожалуйста, проверьте сеть или закройте агента и перезапустите Lume снова.",
        'network-proxy':"Агент или акселератор (системный агент / режим TUN) был обнаружен, чтобы взять на себя запрос входа в систему: пожалуйста, позвольте доменному имени музыкальной платформы быть непосредственно подключенным или временно отключите агента, чтобы перезагрузить Lume и перекодировать",
      }[account.error];
    if (/^qq-credential-http-[0-9]{3}$/.test(account.error))
      return `Не удалось закрыть временную папку: % ${account.error.slice(19)}）`;
    return errors[account.error] || errors.service;
  }
  if (account.status === 'signed-in') return "Логин успешный";
  if (account.status === 'expired') return errors.expired;
  if (account.status === 'error') return errors.service;
  if (account.status === 'loading') return "Загрузка...";
  if (account.status === 'authorizing') return account.phase === 'scanned'
    ? "Сканирование, пожалуйста, подтвердите по телефону." : "Скан 2D, пожалуйста.";
  return "Не входи";
}
async function encodeQr(value,document) {
  const {default:encoder} = await import('./music-provider-qr/encoder.js');
  return encoder.toDataURL(document.createElement('canvas'),value,{width:320,margin:4,errorCorrectionLevel:'M'});
}

// Subscribe separately from music rendering: auth must never update the lyric clock.
export function mountMusicProviderAccountView(root, controller, {encode=encodeQr,onSelect,onSync} = {}) {
  if (!controller) return {refresh(){},setVisible(){},dispose(){}};
  const document = root.ownerDocument, window = document.defaultView;
  let dialog = null, opener = null, visible = true, disposed = false, qrKey = '', qrEpoch = 0, syncing = '';
  let latest = controller.snapshot(), qrFailed = false;
  const $ = selector => dialog.querySelector(selector);
  function renderMemberships(container, account) {
    container.replaceChildren(...visibleMemberships(account.memberships).map(item=>{
      const title=membershipTitle(item);
      const label=()=>{
        const badge=document.createElement('span');
        badge.className='MusicProviderMembershipText';badge.dataset.kind=item.kind;
        badge.textContent=item.label;badge.title=title;
        badge.classList.toggle('is-inactive',!item.active);
        return badge;
      };
      const url=musicProviderImage(item.iconUrl);
      if(!url)return label();
      const image=document.createElement('img');
      image.src=url;image.alt=item.label;image.title=title;
      image.classList.toggle('is-inactive',!item.active);
      image.referrerPolicy='no-referrer';image.onerror=()=>image.replaceWith(label());
      return image;
    }));
  }
  function removeDialog() {
    qrEpoch++; qrKey = '';
    if (!dialog) return;
    dialog.remove(); dialog = null;
    if (opener?.isConnected) opener.focus({preventScroll:true});
    else root.querySelector('[data-music-provider-open], [data-music-panel-tab="account"]')?.focus({preventScroll:true});
    opener = null;
  }
  function showDialog() {
    if (dialog) return;
    opener = document.activeElement;
    dialog = document.createElement('dialog');
    dialog.className = 'MusicProviderDialog';
    dialog.setAttribute('aria-modal','true');
    dialog.setAttribute('aria-labelledby','music-provider-title');
    dialog.innerHTML = `<button type=\"button\" class=\"MusicIconButton MusicProviderClose\" data-provider-close title=\"Закрыть\" aria-label=\"Закрыть\">${MUSIC_ICONS.close}</button>\n      <div class=\"MusicProviderLoginLayout\"><nav class=\"MusicProviderTabs\" aria-label=\"Музыкальная платформа\">${MUSIC_PROVIDERS.map(provider=>
        `<button type="button" data-provider-select="${provider}" title="${labels[provider]}" aria-label="${labels[provider]}">${badge(provider)}<span class="MusicProviderPlatformCopy"><strong>${labels[provider]}</strong><small data-provider-row-status="${provider}">未登录</small></span><span class="MusicProviderRowAvatar" data-provider-row-identity hidden>${MUSIC_ICONS.user}<img data-provider-row-avatar alt="" referrerpolicy="no-referrer" hidden></span></button>`).join('')}</nav>\n      <section class=\"MusicProviderLoginContent\"><h2 id=\"music-provider-title\"><span data-provider-title-icon></span><span data-provider-title-label></span></h2>\n      <div class=\"MusicProviderDetailLayout\">\n      <div class=\"MusicProviderQr\"><img width=\"160\" height=\"160\" alt=\"Логин 2D\" draggable=\"false\" hidden>\n      <span data-provider-placeholder>${MUSIC_ICONS.loader}</span></div>
      <div class="MusicProviderLoginIdentity" data-provider-identity hidden><span class="MusicProviderLargeAvatar"><span class="MusicProviderAccountAvatar">${MUSIC_ICONS.user}<img data-provider-avatar alt=\"\" decoding=\"async\" referrerpolicy=\"no-referrer\" hidden></span><span data-provider-avatar-badge></span></span></div>\n      <div class=\"MusicProviderDetailCopy\"><p data-provider-name></p><div class=\"MusicProviderMemberships\" data-provider-detail-memberships aria-label=\"Идентификация члена\"></div><p data-provider-identity-platform></p><p data-provider-message role=\"status\" aria-live=\"polite\"></p>\n      <div class=\"MusicProviderDialogActions\">\n      <button type=\"button\" data-provider-retry>${MUSIC_ICONS.reset}<span data-provider-retry-label>Обновление 2D кода</span></button>\n      <button type=\"button\" data-provider-refresh>${MUSIC_ICONS.reset}<span>Синхронизация данных</span></button>\n      <button type=\"button\" data-provider-logout>${MUSIC_ICONS.logout}<span>Выход Login</span></button></div>\n      <p class=\"MusicProviderNote\" data-provider-note></p></div></div></section></div>`;
    document.body.append(dialog);
    dialog.addEventListener('cancel',event=>{event.preventDefault();controller.close();});
    dialog.addEventListener('close',()=>{if (latest.modal) controller.close();});
    dialog.addEventListener('click',event=>{
      const button = event.target.closest?.('button');
      if (!button || button.disabled) return;
      if (button.hasAttribute('data-provider-close')) controller.close();
      else if (button.dataset.providerSelect) {
        const provider=button.dataset.providerSelect;
        if(controller.open(provider))onSelect?.(provider);
      }
      else if (button.hasAttribute('data-provider-retry')) controller.retry();
      else if (button.hasAttribute('data-provider-refresh')) {
        const provider=latest.modal;
        syncing=provider;
        if(!controller.action('refresh',provider))syncing='';
      }
      else if (button.hasAttribute('data-provider-logout')) controller.action('logout',latest.modal);
    });
    dialog.addEventListener('keydown',event=>{
      event.stopPropagation();
      if (event.key === 'Escape') {event.preventDefault();controller.close();return;}
      if (event.key !== 'Tab') return;
      const buttons = [...dialog.querySelectorAll('button')].filter(button=>!button.closest('[hidden]') && !button.disabled);
      const index = buttons.indexOf(document.activeElement);
      if (event.shiftKey && index <= 0 || !event.shiftKey && index === buttons.length-1) {
        event.preventDefault();buttons[event.shiftKey ? buttons.length-1 : 0].focus();
      }
    });
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open','');
    $('[data-provider-close]').focus({preventScroll:true});
  }
  function refresh() {
    if (disposed) return;
    const active = latest.accounts.find(account=>account.provider===latest.selected) || latest.accounts[0];
    if (!active) return;
    const signedIn=active.status==='signed-in'||!!active.userId, provider=active.provider;
    const activeCard=root.querySelector('[data-music-provider-active]');
    if (activeCard) {
      activeCard.dataset.provider=provider;
      activeCard.dataset.signedIn=String(signedIn);
      activeCard.hidden=!signedIn;
      activeCard.querySelector('[data-music-provider-active-name]').textContent=active.displayName||labels[provider];
      const avatar=activeCard.querySelector('[data-music-provider-avatar]');
      const source=musicProviderImage(active.avatarUrl);
      avatar.hidden=!source;
      if(source) {if(avatar.getAttribute('src')!==source)avatar.src=source;}
      else avatar.removeAttribute('src');
      avatar.onerror=()=>{avatar.hidden=true;};
      const memberships=activeCard.querySelector('[data-music-provider-memberships]');
      renderMemberships(memberships,active);
      activeCard.querySelector('[data-music-provider-manage]').disabled=false;
    }
    for (const button of root.querySelectorAll('.MusicProviderButton[data-music-provider-open]')) {
      const target=button.dataset.musicProviderOpen;
      const signedIn=connected(latest.accounts.find(value=>value.provider===target));
      button.dataset.signedIn=String(signedIn);
      const label=button.querySelector('[data-music-provider-label]');
      if(label)label.textContent=connectLabel(target,signedIn);
    }
    const guest=root.querySelector('[data-music-provider-guest]');
    if(guest)guest.hidden=signedIn;
    const summary=root.querySelector('[data-music-provider-summary]');
    if(summary)summary.textContent=['downloading','extracting'].includes(active.phase)||active.error.startsWith('runtime-')
      ?statusText(active):"Туристический режим";
    const sync=root.querySelector('[data-music-provider-refresh]');
    if(sync) {
      sync.hidden=!signedIn;sync.disabled=busy(active);
      sync.dataset.provider=provider;
      sync.querySelector('[data-music-provider-sync-label]').textContent=busy(active)?"Синхронизация...":"Синхронизация данных";
    }
    const error=root.querySelector('[data-music-provider-error]');
    if(error) {
      error.textContent=active.error?statusText(active):'';
      error.hidden=!active.error;
    }
    if (!latest.modal || !visible || document.hidden) {removeDialog();return;}
    showDialog();
    const account = latest.accounts.find(value=>value.provider === latest.modal);
    const preparing=account.status==='loading'&&['downloading','extracting'].includes(account.phase);
    const modalSignedIn = account.status === 'signed-in', hasProfile = connected(account);
    $('[data-provider-title-icon]').innerHTML = badge(account.provider);
    $('[data-provider-title-label]').textContent = preparing?"Подготовьте музыкальный компонент.":hasProfile?`${labels[account.provider]}Номер счета`:`Войти в систему${labels[account.provider]}`;
    for (const button of dialog.querySelectorAll('[data-provider-select]')) {
      button.setAttribute('aria-pressed',String(button.dataset.providerSelect === account.provider));
      const row = latest.accounts.find(value=>value.provider===button.dataset.providerSelect);
      const signedIn = connected(row);
      button.dataset.signedIn = String(signedIn);
      button.querySelector('[data-provider-row-status]').textContent = signedIn
        ? row.displayName || "Логин" : ['downloading','extracting'].includes(row.phase) ? statusText(row)
          : busy(row) ? "Зарегистрировавшись в..." : row.status==='expired' ? "Логин просрочен" : "Не входи";
      const avatar=button.querySelector('[data-provider-row-avatar]'),source=musicProviderImage(row.avatarUrl);
      button.querySelector('[data-provider-row-identity]').hidden=!signedIn;
      avatar.hidden=!signedIn||!source;
      if(source) {if(avatar.getAttribute('src')!==source)avatar.src=source;}
      else avatar.removeAttribute('src');
      avatar.onerror=()=>{avatar.hidden=true;};
    }
    $('[data-provider-name]').textContent = hasProfile ? account.displayName || labels[account.provider] : '';
    $('[data-provider-name]').hidden = !hasProfile;
    renderMemberships($('[data-provider-detail-memberships]'),account);
    $('[data-provider-detail-memberships]').hidden = !hasProfile;
    $('[data-provider-message]').textContent = statusText(account);
    $('[data-provider-message]').hidden = modalSignedIn;
    dialog.dataset.status = account.status;
    dialog.dataset.loginMode = 'qr';
    dialog.dataset.profile = String(hasProfile);
    $('[data-provider-identity]').hidden = !hasProfile;
    $('[data-provider-identity-platform]').hidden = !hasProfile;
    $('[data-provider-identity-platform]').textContent = `${labels[account.provider]}${account.userId?` · ID: ${account.userId}`:''}`;
    $('[data-provider-avatar-badge]').innerHTML = badge(account.provider);
    const modalAvatar=$('[data-provider-avatar]'), avatarSource=musicProviderImage(account.avatarUrl);
    modalAvatar.hidden=!avatarSource;
    if(avatarSource) {if(modalAvatar.getAttribute('src')!==avatarSource)modalAvatar.src=avatarSource;}
    else modalAvatar.removeAttribute('src');
    modalAvatar.onerror=()=>{modalAvatar.hidden=true;};
    $('.MusicProviderQr').hidden = hasProfile;
    $('[data-provider-retry]').hidden = !['signed-out','expired','error'].includes(account.status) || hasProfile;
    $('[data-provider-retry]').textContent = account.error==='runtime-integrity' ? "Ремонтный компонент"
      : account.error.startsWith('runtime-') ? "Скачать Retry Download" : "Обновление 2D кода";
    for (const action of ['refresh','logout']) {
      $(`[data-provider-${action}]`).hidden = !hasProfile;
      $(`[data-provider-${action}]`).disabled = busy(account);
    }
    $('[data-provider-note]').textContent = preparing ? "Первое использование требует загрузки музыкального компонента и продолжается автоматически по завершении." : modalSignedIn
      ? ''
      : account.provider==='qq' ? "QQQ, QQQ или QQQQ Music Sweep"
        : account.provider==='qishui' ? "Используйте дрожащее сканирование приложения и подтвердите авторизацию содовой музыки"
          : `Пожалуйста, используйте${labels[account.provider]} Сканирование приложений подтверждает`;
    const qr = account.status === 'authorizing' ? account.qrImage || account.qrText : '';
    const key = `${account.provider}:${account.request}:${qr}`;
    if (qrKey === key) {
      if (qrFailed) {
        $('[data-provider-message]').textContent = errors['invalid-response'];
        $('[data-provider-retry]').hidden = false;
      }
      return;
    }
    qrKey = key;
    qrFailed = false;
    const epoch = ++qrEpoch, image = $('.MusicProviderQr img'), placeholder = $('[data-provider-placeholder]');
    image.hidden = true; image.removeAttribute('src');
    placeholder.hidden = false;
    placeholder.innerHTML = busy(account) ? MUSIC_ICONS.loader : MUSIC_ICONS.user;
    const fail = () => {
      if (disposed || !dialog || epoch !== qrEpoch) return;
      qrFailed = true;
      image.hidden = true; image.removeAttribute('src');placeholder.hidden = false;
      $('[data-provider-message]').textContent = errors['invalid-response'];
      $('[data-provider-retry]').hidden = false;
    };
    if (!qr || hasProfile) return;
    const show = source => {
      if (disposed || !dialog || epoch !== qrEpoch) return;
      image.onerror = fail;
      image.onload = () => {
        if (epoch === qrEpoch && dialog) {image.hidden = false;placeholder.hidden = true;}
      };
      image.src = source;
    };
    if (account.qrImage) show(account.qrImage);
    else Promise.resolve().then(()=>encode(account.qrText,document)).then(show,fail);
  }
  const unsubscribe = controller.subscribe(value=>{
    latest=value;refresh();
    const account=latest.accounts.find(value=>value.provider===syncing);
    if(account&&!busy(account)) {
      syncing='';
      if(account.status==='signed-in'&&account.provider===latest.selected)onSync?.(account.provider);
    }
  });
  function click(event) {
    const button = event.target.closest?.('[data-music-provider-open], [data-music-provider-refresh], [data-music-provider-manage]');
    if (!button || !root.contains(button) || button.disabled || !visible || document.hidden) return;
    if (button.hasAttribute('data-music-provider-open')||button.hasAttribute('data-music-provider-manage')) {
      const provider=button.dataset.musicProviderOpen||button.closest('[data-music-provider-active]')?.dataset.provider||latest.selected;
      if(controller.open(provider))onSelect?.(provider);
    }
    else if (button.hasAttribute('data-music-provider-refresh')) {
      const provider=button.dataset.provider||latest.selected;
      syncing=provider;
      if(!controller.action('refresh',provider))syncing='';
    }
  }
  const hide = () => controller.close();
  const visibility = () => {if (document.hidden) hide();};
  root.addEventListener('click',click);
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',hide);
  refresh();
  return {
    refresh,
    setVisible(value) {visible = value === true;if (!visible) hide();},
    dispose() {
      if (disposed) return;
      controller.close();disposed = true;unsubscribe();removeDialog();
      root.removeEventListener('click',click);
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('pagehide',hide);
    },
  };
}
