import "./style.css";
import "./phone.css";
import "./phone-overlays.css";
import "./community.css";
import "./room-photo.css";
import { asset, loadMedia, applyGameMedia } from "./media.js";
import { phoneMarkup } from "./phone.js";
import {
  communityArticles,
  communityAvatar,
  renderCommunity,
  renderCommunityArticle,
  renderCommunityProfile,
} from "./community.js";
import { createSoundscape } from "./soundscape.js";
import { bindRoomPhoto, roomPhotoMarkup } from "./room-photo.js";

const $ = (s) => document.querySelector(s);
const publicBase = import.meta.env.BASE_URL;
const icons = {
  chat: '<path d="M21 11a8 8 0 0 1-8 8H8l-5 3 1-6a8 8 0 1 1 17-5Z"/><circle cx="8" cy="11" r=".7"/><circle cx="13" cy="11" r=".7"/><circle cx="18" cy="11" r=".7"/>',
  users:
    '<circle cx="9" cy="8" r="4"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M17 4a4 4 0 0 1 0 8m2 2a6 6 0 0 1 3 7"/>',
  discover: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6Z"/>',
  folder: '<path d="M3 6h7l2 3h9v12H3Z"/>',
  phone: '<path d="m5 3 4 5-3 3a17 17 0 0 0 7 7l3-3 5 4-2 3C9 23 1 14 2 6Z"/>',
  video:
    '<rect x="2" y="5" width="14" height="14" rx="3"/><path d="m16 9 6-4v14l-6-4"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  sound:
    '<path d="m10 5-5 4H2v6h3l5 4ZM14 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="m10 5-5 4H2v6h3l5 4ZM16 9l6 6m0-6-6 6"/>',
  reset: '<path d="M3 10a9 9 0 1 1 1 8M3 3v7h7"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 15q4 5 8 0M8 8v2m8-2v2"/>',
  clip: '<path d="m8 13 7-7a3 3 0 0 1 4 4l-9 9a5 5 0 0 1-7-7l9-9"/>',
  bell: '<path d="M5 16V9a7 7 0 0 1 14 0v7l2 2H3ZM10 21h4"/>',
  arrow: '<path d="m9 4 8 8-8 8"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  key: '<circle cx="8" cy="8" r="5"/><path d="m12 12 9 9m-4-4 3-3m-6 0 3-3"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  more: '<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  bookmark: '<path d="M6 4h12v16l-6-4-6 4Z"/>',
  person:
    '<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  wifi: '<path d="M2 8a15 15 0 0 1 20 0M5.5 11.5a10 10 0 0 1 13 0M9 15a4.5 4.5 0 0 1 6 0"/><circle cx="12" cy="18.5" r="1" fill="currentColor" stroke="none"/>',
  send: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
  pause: '<path d="M9 5v14m6-14v14"/>',
};
const icon = (name, cls = "") =>
  `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.chat}</svg>`;
const av = (id, cls = "") =>
  `<img class="avatar ${cls}" data-avatar="${id}" src="${asset(id, `${publicBase}ai/${id}.webp`)}" alt="${id === "alan" ? "阿岚" : id === "stranger" ? "陌生联系人" : "联系人"}的头像">`;
let phase = "initial",
  current = "alan",
  tab = "chat",
  muted = false,
  scheduled = [],
  gameTimer,
  ringTimer,
  score = 0,
  misses = 0,
  round = 1,
  gameActive = false,
  activeHole = -1,
  holeTimeout,
  gameClock = 18,
  gameFalseTaps = 0,
  gameSpawnCount = 0,
  callCount = 0,
  started = false;
const soundscape = createSoundscape();
let roomKnock;
function changePhase(next) {
  phase = next;
  soundscape.setScene(next === "game" ? "game-1" : next);
}
function knockAfter(delay, expectedPhase, details) {
  return later(() => {
    if (phase === expectedPhase) soundscape.knock(details);
  }, delay);
}
let corruption = 0;
let publicIp = "";
let ipLookupFinished = false;
let runtimeMessage;
let runtimeTime;

function detectDeviceLabel() {
  const ua = navigator.userAgent || "";
  const uaData = navigator.userAgentData;
  if (/iPad|Macintosh/.test(ua) && navigator.maxTouchPoints > 1) {
    return "iPad";
  }
  if (/iPhone/.test(ua)) return "iPhone";
  if (/Android/i.test(ua)) {
    const model = ua.match(/Android[^;)]*;\s*(?:[a-z]{2}(?:-[A-Z]{2})?;\s*)?([^;)]+?)(?:\s+Build[\s/][^;)]+)?[;)]/i)?.[1]?.trim();
    if (model && !/^(K|wv)$/i.test(model)) return model;
    return /Mobile/i.test(ua) || uaData?.mobile ? "Android 手机" : "Android 设备";
  }
  if (/Windows/i.test(ua)) return "Windows 电脑";
  if (/Mac OS X|Macintosh/i.test(ua)) return "Mac 电脑";
  if (/Linux/i.test(ua)) return "Linux 电脑";
  if (uaData?.platform) return `${uaData.platform} 设备`;
  return "未知设备";
}

let deviceLabel = detectDeviceLabel();
if (navigator.userAgentData?.getHighEntropyValues) {
  navigator.userAgentData
    .getHighEntropyValues(["model", "platform"])
    .then(({ model, platform }) => {
      if (model) deviceLabel = `${model}${platform ? ` · ${platform}` : ""}`;
      else if (platform && deviceLabel === "未知设备") deviceLabel = `${platform} 设备`;
      refreshRuntimeDetails();
    })
    .catch(() => {});
}

function localDateTime() {
  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(new Date());
}

function runtimeDetails() {
  return [
    `设备：${escapeText(deviceLabel)}`,
    `公网 IP：${escapeText(ipLabel())}`,
    `本地时间：${escapeText(runtimeTime)}`,
  ].join("\n");
}

function refreshRuntimeDetails() {
  if (!runtimeMessage) return;
  runtimeMessage.text = runtimeDetails();
  if (current === "stranger" && phoneApp.dataset.screen === "chat") renderChat();
}

function publishRuntimeDetails() {
  runtimeTime = localDateTime();
  addMessage("stranger", runtimeDetails());
  runtimeMessage = messages.stranger.at(-1);
}

const messages = {
  alan: [
    { text: "你在吗？", time: "刚刚" },
    { text: "刚才有人用你的头像加我。" },
    { text: "名字也是你的名字。" },
    { text: "听我说，今晚不管谁加你，<strong>都不要通过。</strong>" },
    {
      text: "你先别挂，告诉我你现在听见了什么。",
      choices: [
        {
          id: "knock",
          label: "有人在敲门",
          reply: "我听见门外有人敲门。",
          response: "别开门。槐安里 404 号，早就没有住户了。",
        },
        {
          id: "quiet",
          label: "什么也没有",
          reply: "什么也没有，可能是我多心了。",
          response: "那就把音量调小。她会先叫你的名字，再敲第三下。",
        },
      ],
    },
  ],
  stranger: [],
  official: [
    {
      text: "[系统] 槐安里便民服务向你推送了一条新通知。",
      system: true,
    },
    {
      text: "夜间巡查提醒：04:17 后请勿在楼道逗留。点击「服务」查看原文。",
      card: true,
      notice: true,
    },
  ],
  chen: [{ text: "明天老地方见？今晚先早点睡。" }],
  mom: [{ text: "天气凉了，记得关窗。" }],
};
const contacts = [
  {
    id: "alan",
    name: "阿岚",
    sub: "听我说，今晚不管谁加你，都不要通过。",
    time: "刚刚",
    badge: "4",
  },
  {
    id: "stranger",
    name: "新的朋友",
    sub: "1 条新的好友申请",
    time: "刚刚",
    badge: "1",
  },
  {
    id: "official",
    name: "槐安里便民服务",
    sub: `[通知] ${communityArticles[0].title}`,
    time: communityArticles[0].time,
    badge: "1",
  },
  { id: "chen", name: "陈默", sub: "明天老地方见？", time: "昨天" },
  { id: "mom", name: "妈妈", sub: "天气凉了，记得关窗。", time: "昨天" },
];
const titleMap = {
  alan: "阿岚",
  stranger: "槐安里 404",
  official: "槐安里便民服务",
  chen: "陈默",
  mom: "妈妈",
};
const app = $("#app");
app.innerHTML = phoneMarkup({ icon, avatar: av });
const phone = $(".phone-device");
const phoneApp = $(".phone-app");
const communityPage = $("#community-page");
const favoriteArticles = new Set();
function unlockSound() {
  void soundscape.unlock();
}
phone.addEventListener("click", unlockSound, { capture: true });
phone.addEventListener("keydown", unlockSound, { capture: true });

let storyTime = 0;
function later(fn, ms) {
  const job = { fn, due: storyTime + ms, cancelled: false };
  scheduled.push(job);
  return job;
}
function cancelLater(job) {
  if (job) job.cancelled = true;
}
setInterval(() => {
  if (paused) return;
  storyTime += 50;
  const ready = scheduled.filter(
    (job) => job.due <= storyTime && !job.cancelled,
  );
  scheduled = scheduled.filter((job) => job.due > storyTime && !job.cancelled);
  ready.forEach((job) => {
    if (!job.cancelled) job.fn();
  });
}, 50);
function toast(text) {
  $("#toast").textContent = text;
  $("#toast").classList.add("visible");
  later(() => $("#toast").classList.remove("visible"), 3500);
}
function escapeText(t) {
  return t.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
function contactAvatar(id) {
  return id === "official"
    ? communityAvatar("avatar official-avatar")
    : id === "stranger" && phase === "initial"
      ? `<div class="avatar new-avatar">${icon("users")}</div>`
      : av(id);
}
function openList(nextTab = "chat") {
  tab = nextTab;
  phoneApp.dataset.screen = "list";
  $(".phone-list").hidden = false;
  communityPage.hidden = true;
  $(".conversation").hidden = true;
  $("#list-title").textContent = {
    chat: "消息",
    users: "联系人",
    discover: "服务",
    profile: "我",
  }[tab];
  $("#phone-profile").hidden = tab !== "profile";
  $("#contacts").hidden = tab === "profile";
  $(".phone-search").hidden = tab === "profile";
  $("#add").hidden = tab !== "chat";
  $("#search").value = "";
  document.querySelectorAll("[data-nav]").forEach((button) => {
    const active = button.dataset.nav === tab;
    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });
  renderContacts();
}
function renderContacts(filter = $("#search").value.trim()) {
  const list =
    tab === "discover"
      ? contacts.filter(({ id }) => id === "official")
      : contacts;
  $("#contacts").innerHTML =
    list
      .filter((contact) => (contact.name + contact.sub).includes(filter))
      .map(
        (contact) =>
          `<button class="contact" data-contact="${contact.id}"><div class="avatar-wrap">${contactAvatar(contact.id)}</div><div class="contact-text"><strong>${contact.name}</strong><p>${contact.sub}</p></div><time>${contact.time}</time>${contact.badge ? `<span class="badge">${contact.badge}</span>` : ""}</button>`,
      )
      .join("") || '<div class="empty-state">没有找到联系人</div>';
  document.querySelectorAll("[data-contact]").forEach((button) => {
    button.onclick = () => selectChat(button.dataset.contact);
  });
}
function renderChat() {
  const isRequest = current === "stranger" && phase === "initial";
  phoneApp.dataset.chat = isRequest ? "request" : current;
  $("#chat-title").textContent = isRequest ? "新的朋友" : titleMap[current];
  $("#composer").hidden = isRequest;
  $("#details").hidden = isRequest;
  const body = $("#chat-body");
  if (isRequest) {
    body.innerHTML = `<div class="friend-request"><div class="friend-identity">${av("stranger", "stranger-avatar")}<div><h3>槐安里 404</h3><p>账号 · huai_an_2008</p></div></div><div class="verification"><small>验证消息</small><p>想认识一下</p></div><div class="request-location"><span>来源</span>附近的人</div><button class="green-btn" id="accept-friend">通过验证</button><button class="decline-btn" id="decline-friend">忽略</button></div>`;
    body.scrollTop = 0;
    $("#accept-friend").onclick = acceptFriend;
    $("#decline-friend").onclick = () => {
      openList(tab);
      if (!corruption) {
        setCorruption(1);
        addMessage("alan", "你没通过吧？它还在门外。");
      }
    };
    return;
  }
  body.innerHTML = `<div class="timestamp">${new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}</div>${current === "alan" && phase === "initial" ? '<div class="system-message">你们已经是好友了</div>' : ""}${messages[
    current
  ]
    .map((m) => {
      if (m.system) return `<div class="system-message">${m.text}</div>`;
      const choices = m.choices?.length
        ? `<div class="choice-row" role="group" aria-label="选择回复">${m.choices
            .map(
              (choice) =>
                `<button type="button" class="choice-button" data-choice="${choice.id}" ${choice.used ? "disabled" : ""}>${choice.label}</button>`,
            )
            .join("")}</div>`
        : "";
      const cardClass = m.card ? "mini-bubble" : "";
      const noticeClass = m.notice ? " notice-bubble" : "";
      return `<div class="message ${m.self ? "outgoing" : ""}">${av(m.self ? "self" : current)}<div class="bubble ${cardClass}${noticeClass}">${m.notice ? `<button type="button" class="notice-card" id="open-service">${m.text}<span>打开便民服务 ${icon("arrow")}</span></button>` : m.text}${choices}</div></div>`;
    })
    .join("")}`;
  $("#open-mini")?.addEventListener("click", openGame);
  body.querySelectorAll("[data-choice]").forEach((button) => {
    button.onclick = () => selectChoice(button.dataset.choice);
  });
  $("#open-service")?.addEventListener("click", () => {
    openCommunityFeed();
    toast("已打开槐安里便民服务");
  });
  body.scrollTop = body.scrollHeight;
}

function selectChoice(choiceId) {
  const threadId = current;
  const thread = messages[threadId] || [];
  const prompt = [...thread].reverse().find((message) =>
    message.choices?.some((choice) => choice.id === choiceId),
  );
  const choice = prompt?.choices?.find((item) => item.id === choiceId);
  if (!choice || choice.used) return;
  choice.used = true;
  addMessage(threadId, escapeText(choice.reply), true);
  if (choice.id === "knock") {
    setCorruption(Math.max(corruption, 1));
    soundscape.knock({ count: 3, intensity: 0.62, pan: -0.28 });
  }
  later(() => addMessage(threadId, choice.response), 850);
}
function selectChat(id) {
  contacts.find((contact) => contact.id === id).badge = "";
  if (id === "official") {
    renderContacts();
    openCommunityFeed();
    return;
  }
  current = id;
  communityPage.hidden = true;
  phoneApp.dataset.screen = "chat";
  $(".phone-list").hidden = true;
  $(".conversation").hidden = false;
  $("#message-input").value = "";
  syncComposer();
  renderContacts();
  renderChat();
  tone(540, 0.045, 0.025);
}
function addMessage(id, text, self = false, system = false, card = false, choices = []) {
  messages[id].push({ text, self, system, card, choices });
  const c = contacts.find((c) => c.id === id);
  c.sub = text.replace(/<[^>]*>/g, "").slice(0, 28);
  c.time = "刚刚";
  if (current !== id || phoneApp.dataset.screen !== "chat")
    c.badge = String(Number(c.badge || 0) + 1);
  renderContacts();
  if (current === id && phoneApp.dataset.screen === "chat") renderChat();
  if (!self) tone(780, 0.12, 0.05);
}
function setCorruption(n) {
  corruption = Math.max(corruption, n);
  document.body.dataset.corruption = corruption;
  $(".wechat").style.setProperty("--corruption", corruption);
}
function tone(...args) {
  soundscape.tone(...args);
}
function toggleSound() {
  muted = !muted;
  soundscape.setMuted(muted);
  $("#sound-state").textContent = muted ? "关闭" : "开启";
}
function modal(html, cls = "") {
  phoneApp.inert = cls === "room-photo-modal";
  $("#modal-root").innerHTML =
    `<div class="modal-backdrop"><button class="overlay-pause" aria-label="暂停体验" title="暂停体验">Ⅱ</button><section class="modal ${cls}" role="dialog" aria-modal="true">${html}</section></div>`;
  $("#close-modal")?.addEventListener("click", closeModal);
  $(".overlay-pause").onclick = pause;
}
function closeModal() {
  phoneApp.inert = false;
  $("#modal-root").innerHTML = "";
}
function openCommunityScreen() {
  phoneApp.dataset.screen = "community";
  $(".phone-list").hidden = true;
  $(".conversation").hidden = true;
  communityPage.hidden = false;
}
function openCommunityFeed() {
  openCommunityScreen();
  renderCommunity(communityPage, {
    icon,
    onBack: () => openList(tab),
    onRead: (id) => openCommunityArticle(id, openCommunityFeed),
    onOpenProfile: () => openCommunityProfile(openCommunityFeed),
  });
}
function openCommunityProfile(onBack) {
  openCommunityScreen();
  renderCommunityProfile(communityPage, {
    icon,
    onBack,
    onRead: (id) =>
      openCommunityArticle(id, () => openCommunityProfile(onBack)),
  });
}
function openCommunityArticle(id, onBack) {
  openCommunityScreen();
  renderCommunityArticle(communityPage, id, {
    icon,
    onBack,
    onOpenProfile: () =>
      openCommunityProfile(() => openCommunityArticle(id, onBack)),
    onFavorite: (articleId, isFavorite) => {
      if (isFavorite) favoriteArticles.add(articleId);
      else favoriteArticles.delete(articleId);
    },
    isFavorite: favoriteArticles.has(id),
  });
}
function acceptFriend() {
  if (phase !== "initial") return;
  started = true;
  changePhase("accepted");
  knockAfter(1800, "accepted", { count: 3, intensity: 0.58, pan: -0.52 });
  contacts[1].name = "槐安里 404";
  setCorruption(1);
  addMessage(
    "stranger",
    "你已添加了槐安里 404，现在可以开始聊天了。",
    false,
    true,
  );
  renderChat();
  later(() => addMessage("stranger", "你终于加我好友了。"), 800);
  later(() => addMessage("stranger", "我想和你玩个游戏。"), 1700);
  later(publishRuntimeDetails, 2400);
  later(
    () => addMessage("alan", "你通过了？快删掉它。不要打开它发的任何东西。"),
    2000,
  );
  later(
    () =>
      addMessage(
        "stranger",
        "时间对上了。404 的电话刚响过一遍。你陪她玩到灯灭，我就挂电话。",
        false,
        false,
        false,
        [
          {
            id: "who",
            label: "她是谁？",
            reply: "她是谁？",
            response: "林晚。2008 年那天她还在等人回家。手里一直攥着找老鼠的计分纸。",
          },
          {
            id: "leave",
            label: "我现在就走",
            reply: "我现在就走，不陪你玩。",
            response: "门已经替你关上了。现在，只有游戏能打开它。",
          },
        ],
      ),
    3600,
  );
  later(
    () =>
      addMessage(
        "stranger",
        `<button id="open-mini" class="mini-card"><span class="mini-top">◉ 小程序</span><strong>捉　迷　藏</strong><span class="mini-art"><i>鼠</i><i>鼠</i><i>？</i></span><small>找出藏起来的朋友</small><span class="mini-footer">槐安里儿童乐园 ${icon("arrow")}</span></button>`,
        false,
        false,
        true,
      ),
    4700,
  );
}
function openGame() {
  if (phase !== "accepted") return;
  modal(
    `<div class="mini-app-header"><span>槐安里儿童乐园</span><button id="close-modal" aria-label="关闭小程序">${icon("close")}</button></div><div class="game-intro"><h2>捉迷藏</h2><img class="game-demo" src="${publicBase}ai/mole-1.webp" alt=""><p>点老鼠，别碰白衣人。</p><button class="green-btn" id="start-game">开始</button></div>`,
    "game-modal",
  );
  $("#start-game").onclick = startGame;
}
function startGame() {
  changePhase("game");
  round = 1;
  score = 0;
  misses = 0;
  gameClock = 18;
  gameFalseTaps = 0;
  gameSpawnCount = 0;
  gameActive = true;
  let remaining = 18;
  modal(
    `<div class="mini-app-header"><span>槐安里儿童乐园</span></div><div class="game-top"><div><small>找到的老鼠</small><strong id="score">00</strong></div><div class="round"><span id="round">第一轮</span></div><div><small>剩余机会</small><strong id="lives">● ● ●</strong></div></div><div class="game-board" id="game-board">${Array.from({ length: 9 }, (_, i) => `<button class="hole" data-hole="${i}" aria-label="第${i + 1}个地洞"><span class="hole-interior"><span class="ai-sprite sprite-1"></span><span class="ai-sprite sprite-2"></span><span class="ai-sprite sprite-3"></span></span><span class="mole"><span class="ai-sprite sprite-1"></span><span class="ai-sprite sprite-2"></span><span class="ai-sprite sprite-3"></span><span class="ears"></span><span class="mole-face">● ᴥ ●</span></span><span class="ghost-mole"><span class="ai-sprite sprite-1"></span><span class="ai-sprite sprite-2"></span><span class="ai-sprite sprite-3"></span><i></i><b></b></span></button>`).join("")}</div><div class="game-bottom"><time id="countdown">00:18</time></div><div class="game-roundbar"><i id="roundbar"></i></div>`,
    "game-modal",
  );
  document
    .querySelectorAll(".hole")
    .forEach((h) => (h.onclick = () => hitHole(h)));
  applyGameMedia(1);
  const panel = $(".game-modal");
  panel.dataset.round = "1";
  panel.dataset.pressure = "0";
  panel.dataset.spawn = "0";
  gameTimer = setInterval(() => {
    if (!gameActive || paused) return;
    remaining--;
    gameClock = remaining;
    $("#countdown").textContent = `00:${String(remaining).padStart(2, "0")}`;
    $("#roundbar").style.width = `${(remaining / 18) * 100}%`;
    updateGamePressure();
    panel.classList.toggle("countdown", remaining <= 6);
    if (remaining <= 0) {
      round++;
      if (round < 4) soundscape.setScene(`game-${round}`);
      remaining = 18;
      gameClock = 18;
      setCorruption(Math.min(4, round));
      $("#round").textContent = ["", "第一轮", "第二轮", "第三轮", "她的回合"][
        Math.min(round, 4)
      ];
      $(".game-modal").dataset.round = round;
      applyGameMedia(Math.min(round, 3));
      updateGamePressure();
      if (round >= 4) loseGame("你数完了。现在，轮到她找你。");
    }
  }, 1000);
  spawnMole();
}
function spawnMole() {
  if (!gameActive) return;
  document
    .querySelectorAll(".hole")
    .forEach((h) => h.classList.remove("up", "ghost", "hit"));
  activeHole = Math.floor(Math.random() * 9);
  const el = $(`[data-hole="${activeHole}"]`);
  gameSpawnCount++;
  const panel = $(".game-modal");
  panel.dataset.spawn = String(gameSpawnCount);
  const progress = Math.max(0, Math.min(1, (18 - gameClock) / 18));
  const isGhost = gameSpawnCount > 1 &&
    Math.random() <
    (round === 1 ? 0.08 : round === 2 ? 0.25 : 0.45) + progress * 0.1;
  el.classList.add("up");
  el.classList.toggle("ghost", isGhost);
  const baseDuration = [0, 1660, 920, 500][Math.min(round, 3)];
  const ramp = progress * (round === 1 ? 380 : round === 2 ? 260 : 155);
  const duration = Math.max(
    round === 1 ? 680 : round === 2 ? 390 : 260,
    baseDuration - ramp - Math.min(score * 14, 220),
  );
  el.style.setProperty("--mole-visible", `${duration}ms`);
  updateGamePressure();
  holeTimeout = later(() => {
    if (!gameActive) return;
    if (!isGhost) loseLife("你没来得及。它已经记住你了。");
    if (!gameActive) return;
    el.classList.remove("up");
    activeHole = -1;
    holeTimeout = later(
      spawnMole,
      Math.max(75, [0, 420, 245, 105][Math.min(round, 3)] - progress * 80),
    );
  }, duration);
}
function hitHole(el) {
  if (!gameActive || paused) return;
  if (!el.classList.contains("up")) {
    gameFalseTaps++;
    const panel = $(".game-modal");
    panel.classList.remove("false-tap");
    void panel.offsetWidth;
    panel.classList.add("false-tap");
    updateGamePressure({ force: true });
    tone(72, 0.12, 0.045, "sawtooth");
    if (gameFalseTaps >= 2) {
      gameFalseTaps = 0;
      loseLife("你敲错了。她就在你手边。");
    }
    return;
  }
  cancelLater(holeTimeout);
  el.classList.remove("up");
  el.classList.add("hit");
  activeHole = -1;
  if (el.classList.contains("ghost")) {
    tone(85, 0.4, 0.15, "sawtooth");
    setCorruption(Math.min(4, corruption + 1));
    loseLife("你碰到她了。屏幕另一边也有人碰到了你。");
  } else {
    score++;
    $("#score").textContent = String(score).padStart(2, "0");
    tone(250 + score * 12, 0.08, 0.08, "triangle");
    gameFalseTaps = 0;
    updateGamePressure();
  }
  if (gameActive)
    holeTimeout = later(
      spawnMole,
      Math.max(70, [0, 350, 205, 90][Math.min(round, 3)] - score * 3),
    );
}
function updateGamePressure({ force = false } = {}) {
  const panel = $(".game-modal");
  if (!panel || !gameActive) return;
  const progress = Math.max(0, Math.min(1, (18 - gameClock) / 18));
  const pressure = Math.min(
    4,
    Math.floor((round - 1) * 1.18 + progress * 1.55 + (force ? 0.9 : 0)),
  );
  panel.dataset.pressure = String(Math.max(pressure, Number(panel.dataset.pressure || 0)));
}
function loseLife(reason = "你没来得及。她记住你了。") {
  if (!gameActive) return;
  misses++;
  $("#lives").textContent = Array.from({ length: 3 }, (_, i) =>
    i < misses ? "○" : "●",
  ).join(" ");
  const panel = $(".game-modal");
  panel.classList.remove("shake", "impact");
  void panel.offsetWidth;
  panel.classList.add("shake", "impact");
  updateGamePressure({ force: true });
  later(() => panel.classList.remove("impact"), 280);
  tone(110, 0.2, 0.08, "square");
  if (misses >= 3) loseGame(reason);
}
function loseGame(reason) {
  gameActive = false;
  clearInterval(gameTimer);
  cancelLater(holeTimeout);
  changePhase("failed");
  knockAfter(550, "failed", { count: 4, intensity: 0.86, pan: 0.3 });
  setCorruption(3);
  modal(
    `<div class="game-over"><span class="paper-label">游戏结束 / GAME OVER</span><h2>找 到 你 了</h2><p>${reason}</p><div class="final-score">${String(score).padStart(2, "0")}<small>只老鼠 · ${round} 轮</small></div><button id="leave-game" class="dark-btn">返回聊天</button></div>`,
    "game-modal",
  );
  $("#leave-game").onclick = beginCalls;
  later(() => {
    if (phase === "failed") beginCalls();
  }, 6500);
}
function beginCalls() {
  if (phase !== "failed") return;
  closeModal();
  changePhase("call");
  selectChat("stranger");
  addMessage("stranger", "游戏已经结束了。你怎么还不接电话？");
  addMessage("alan", "你也听见敲门声了吗？");
  renderChat();
  callCount = 0;
  showCall();
}
function showCall() {
  if (phase !== "call" || $(".call-modal")) return;
  callCount++;
  modal(
    `<div class="call-noise"></div><div class="call-profile">${av("stranger", "stranger-avatar")}<h2>${callCount > 2 ? "你楼下的人" : "槐安里 404"}</h2><p>邀请你进行视频通话</p></div><div class="call-controls"><button id="reject-call"><i class="reject">${icon("phone")}</i><span>拒绝</span></button><button id="answer-call"><i class="answer">${icon("video")}</i><span>接听</span></button></div>`,
    "call-modal",
  );
  const ring = () => {
    if (paused) return;
    tone(520, 0.55, 0.08);
    later(() => tone(670, 0.55, 0.08), 650);
  };
  ring();
  clearInterval(ringTimer);
  ringTimer = setInterval(ring, 2300);
  $("#reject-call").onclick = () => {
    clearInterval(ringTimer);
    closeModal();
    addMessage("stranger", `[未接来电 ${callCount}] 我知道你在。`);
    later(showCall, 2200);
  };
  $("#answer-call").onclick = answerCall;
}
function answerCall() {
  clearInterval(ringTimer);
  changePhase("room");
  setCorruption(4);
  modal(roomPhotoMarkup(asset("roomPhoto", `${publicBase}ai/room-view.webp`)), "room-photo-modal");
  $(".overlay-pause").hidden = true;
  $(".room-photo-modal").setAttribute("aria-label", "404 室");
  bindRoomPhoto($(".room-photo-frame"), {
    onInspect(id) {
      if (id === "telephone") tone(329, 0.42, 0.05);
      if (id === "door") soundscape.knock({ count: 2, intensity: 0.67, pan: 0.26 });
    },
    onScare: scare,
    onFinish: finish,
  });
  function knockInRoom() {
    roomKnock = later(
      () => {
        if (phase !== "room") return;
        soundscape.knock({
          count: 2 + Math.floor(Math.random() * 2),
          intensity: 0.72,
          pan: 0.34,
        });
        knockInRoom();
      },
      roomKnock ? 12000 + Math.random() * 9000 : 2800,
    );
  }
  roomKnock = undefined;
  knockInRoom();
}
function scare(onDismiss) {
  const el = $("#jumpscare");
  el.hidden = false;
  tone(47, 0.85, 0.22, "sawtooth");
  tone(1760, 0.4, 0.08, "square");
  later(() => {
    el.hidden = true;
    onDismiss?.();
  }, 850);
}
function finish() {
  corruption = 0;
  cancelLater(roomKnock);
  changePhase("ended");
  setCorruption(1);
  modal(
    `<div class="ending"><div class="end-seal">归</div><span class="paper-label">04:17 / 信号已恢复</span><h2>这一次，<br>她等到了。</h2><p>门开的那一刻，楼道里的灯终于亮了。<br>电话那头传来一声很轻的「谢谢」。</p><div class="end-letter">2008 年那晚，林晚一直在等妈妈回家。<br>这么多年过去了，她终于不再是 404 室<br>唯一一个没有被清点的住户。</div><span class="end-credit">《槐安里 404》 · 结局：归家</span><button class="green-btn" id="back-ending">查看最后一条消息</button><button class="decline-btn" id="again-ending">重新经历这个夜晚</button></div>`,
    "ending-modal",
  );
  $("#back-ending").onclick = () => {
    closeModal();
    current = "alan";
    addMessage("alan", "她回家了。谢谢你。");
    addMessage(
      "alan",
      "阿岚的账号已于 2008 年 4 月 17 日停止使用。",
      false,
      true,
    );
    addMessage("alan", "窗关好了吗？");
    selectChat("alan");
  };
  $("#again-ending").onclick = reset;
}
function send() {
  const input = $("#message-input");
  const text = input.value.trim();
  if (!text) return;
  if (current === "official") {
    toast("该公众号暂不接受留言。");
    return;
  }
  if (current === "stranger" && phase === "initial") {
    toast("你还没有通过对方的好友验证。");
    return;
  }
  input.value = "";
  syncComposer();
  addMessage(current, escapeText(text), true);
  const id = current;
  later(() => {
    const reply =
      id === "alan"
        ? phase === "initial"
          ? /谁|哪|404|头像|好友/.test(text)
            ? "就是那个写着 404 的号。我点开她的资料，看到备注里有你家门牌。"
            : "别发语音。刚才你那条语音下面，还有另一个人在喘气。"
          : phase === "ended"
            ? "别回头。去睡吧。"
            : "刚才进电梯的人按了四楼。我们这栋楼没有四楼。"
        : id === "stranger"
          ? phase === "accepted"
            ? /设备|型号|机型|时间|公网|地址|\bip\b/i.test(text)
              ? "旧登记册里只有门牌。刚刚电话响过，你那一栏才亮起来。"
              : /不玩|走|删|拉黑/.test(text)
                ? "我之前也把她删过。第二天，她在通话记录里。"
                : "小时候谁找得最多，谁就先走。她把这一条记得很清楚。"
            : "我知道你在。接电话。"
          : id === "mom"
            ? "妈在。早点睡，别玩手机了。"
            : "你那边怎么有敲门声？";
    addMessage(id, reply);
  }, 1200);
}
function showFavorites() {
  const returnToPreviousScreen =
    phoneApp.dataset.screen === "chat"
      ? () => selectChat(current)
      : () => openList(tab);
  const items = communityArticles
    .filter(({ id }) => favoriteArticles.has(id))
    .map(
      ({ id, title }) =>
        `<button type="button" data-saved-article="${id}">${title}${icon("arrow")}</button>`,
    );
  modal(
    `<button class="modal-close" id="close-modal" aria-label="关闭">${icon("close")}</button><h2>收藏</h2>${items.length ? `<div class="setting-group">${items.join("")}</div>` : "<p>暂无收藏</p>"}`,
  );
  document.querySelectorAll("[data-saved-article]").forEach((button) => {
    button.onclick = () => {
      closeModal();
      openCommunityArticle(button.dataset.savedArticle, returnToPreviousScreen);
    };
  });
}
function showChatActions() {
  modal(
    `<button class="modal-close" id="close-modal" aria-label="关闭">${icon("close")}</button><h2>更多功能</h2><div class="setting-group"><button id="video-action"><span>${icon("video")}视频通话</span>${icon("arrow")}</button><button id="saved-action"><span>${icon("bookmark")}收藏</span>${icon("arrow")}</button></div>`,
  );
  $("#video-action").onclick = () => {
    closeModal();
    if (phase === "call") showCall();
    else toast("对方未接听");
  };
  $("#saved-action").onclick = showFavorites;
}
function reset() {
  scheduled = [];
  clearInterval(gameTimer);
  cancelLater(holeTimeout);
  clearInterval(ringTimer);
  soundscape.dispose();
  location.reload();
}
$("#sound").onclick = toggleSound;
$("#restart").onclick = () =>
  modal(
    `<button class="modal-close" id="close-modal" aria-label="关闭">${icon("close")}</button><h2>重新开始这个夜晚？</h2><p>当前进度会被清除。</p><button class="green-btn" id="confirm-reset">重新开始</button>`,
  );
$("#restart").addEventListener("click", () => {
  $("#confirm-reset").onclick = reset;
});
$("#add").onclick = () => selectChat("stranger");
$("#search").oninput = (e) => renderContacts(e.target.value);
$("#back-chat").onclick = () => openList(tab);
$("#composer").onsubmit = (event) => {
  event.preventDefault();
  send();
};
$("#message-input").oninput = syncComposer;
function syncComposer() {
  const hasText = Boolean($("#message-input").value.trim());
  $("#send").hidden = !hasText;
  $("#attach").hidden = hasText;
}
$("#message-input").onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    send();
  }
};
$("#attach").onclick = showChatActions;
$("#saved").onclick = showFavorites;
$("#emoji").onclick = () => {
  $("#message-input").value += "[微笑]";
  $("#message-input").focus();
  syncComposer();
};
$("#voice").onclick = () => {
  if (phase === "call") showCall();
  else
    toast(
      current === "stranger"
        ? "对方暂时无法接通。也许，他会打过来。"
        : "对方未接听。",
    );
};
$("#details").onclick = () => {
  const info =
    current === "stranger"
      ? `账号 · huai_an_2008<br>来源 · 附近的人<br>设备 · ${escapeText(deviceLabel)}<br>公网 IP · ${escapeText(ipLabel())}<br>本地时间 · ${escapeText(localDateTime())}`
      : "已添加至联系人";
  modal(
    `<button class="modal-close" id="close-modal" aria-label="关闭">${icon("close")}</button><h2>聊天详情</h2><div class="details-identity">${av(current)}<div><strong>${titleMap[current]}</strong><p>${info}</p></div></div><div class="setting-group"><button id="detail-saved"><span>${icon("bookmark")}收藏</span>${icon("arrow")}</button></div>`,
  );
  $("#detail-saved").onclick = showFavorites;
};
document.querySelectorAll("[data-nav]").forEach((button) => {
  button.onclick = () => openList(button.dataset.nav);
});
let paused = false;
function pause() {
  if (!paused) {
    paused = true;
    soundscape.setPaused(true);
    document.body.classList.add("paused");
    const p = document.createElement("div");
    p.id = "pause-screen";
    p.innerHTML = `<h2>已暂停</h2><button class="green-btn" id="resume">继续</button>`;
    phone.append(p);
    $("#resume").onclick = pause;
  } else {
    paused = false;
    document.body.classList.remove("paused");
    $("#pause-screen")?.remove();
    soundscape.setPaused(false);
  }
}
$("#pause").onclick = pause;
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") pause();
  if ((e.ctrlKey || e.metaKey) && e.key === "k") {
    e.preventDefault();
    openList("chat");
    $("#search").focus();
  }
});
function clock() {
  const now = new Date();
  $("#clock").textContent = new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
}
clock();
setInterval(clock, 1000);
function ipLabel() {
  return publicIp || (ipLookupFinished ? "无法获取" : "正在获取");
}
async function getIp() {
  try {
    const response = await fetch("https://api.ipify.org?format=json", {
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
    if (!response.ok) return;
    const { ip } = await response.json();
    if (typeof ip === "string") publicIp = ip.trim();
  } catch {
    // The lookup can be blocked or unavailable on the player's network.
  } finally {
    ipLookupFinished = true;
    $("#ip").textContent = ipLabel();
    refreshRuntimeDetails();
  }
}
getIp();
openList("chat");
loadMedia();
// Game timers use elapsed active time; background tabs never fast-forward the story.
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !paused && started) pause();
  else soundscape.setPaused(document.hidden || paused);
});
