import { asset } from "./media.js";

export const COMMUNITY_NAME = "槐安里便民服务";
export const ARCHIVE_ARTICLE_ID = "archive-0417";

export const communityArticles = [
  {
    id: "water-maintenance",
    title: "关于 1—3 号楼短时停水的通知",
    summary: "12 月 1 日 09:00—11:30，检修二次供水设备。",
    date: "2026-11-30",
    time: "08:30",
    sections: [
      {
        text: "各位居民：因二次供水设备例行检修，12 月 1 日（周二）09:00 至 11:30，槐安里 1—3 号楼将暂停供水。其余楼栋正常供水。",
      },
      {
        text: "请提前储备用水，离家前确认水龙头已关闭。恢复供水后如出现短暂水压不稳，可开启冷水龙头放水片刻。检修提前完成时将恢复供水。",
      },
      {
        text: "如中午仍未恢复，请到北门物业值班室登记楼栋、单元和门牌号。感谢理解与配合。",
      },
    ],
    signature: "槐安里物业服务处",
  },
  {
    id: "parcel-desk",
    title: "北门快递代收点调整营业时间",
    summary: "自 11 月 30 日起，工作日延长至 20:30。",
    date: "2026-11-28",
    time: "16:20",
    sections: [
      {
        text: "为方便下班后取件，自 11 月 30 日起，北门快递代收点工作日营业时间调整为 08:30—20:30。周末营业时间为 09:00—19:00。",
      },
      {
        text: "取件时请出示完整取件码。大件及需本人签收的包裹请以快递员通知为准。遇高峰请在门外依次等候，为进出小区的居民留出通道。",
      },
      {
        text: "已收到入库短信的包裹请尽量在三日内领取。收到短信但现场未找到包裹的，可在代收点核对运单尾号。",
      },
    ],
    signature: "北门快递代收点",
  },
  {
    id: "waste-sorting",
    title: "生活垃圾投放点冬季开放时间",
    summary: "早间 07:00—09:00，晚间 17:30—20:00。",
    date: "2026-11-25",
    time: "10:05",
    sections: [
      {
        text: "本周起，南门内生活垃圾分类投放点实行冬季开放时间。早间 07:00—09:00，晚间 17:30—20:00，节假日照常开放。",
      },
      {
        text: "请将厨余垃圾沥干后投放，纸箱折平放入可回收物容器。灯管、电池等有害垃圾请放入对应容器。",
      },
      {
        text: "家具、床垫等大件废弃物请向物业值班室预约清运。请保持单元门口和消防通道畅通。",
      },
    ],
    signature: "槐安里物业服务处",
  },
  {
    id: ARCHIVE_ARTICLE_ID,
    title: "槐安里旧址住户登记公告",
    summary: "原 4 号楼住户登记与遗留物品清点记录。",
    date: "2008-04-17",
    time: "04:17",
    sections: [
      {
        text: "4 月 17 日凌晨，槐安里 4 号楼发生火灾，原住户登记册部分页受损。现补录当日值班记录。涉及住户身份、门牌及遗留物品的登记，以纸质原件为准。",
      },
      {
        heading: "值班记录摘录",
        text: "当日 04 时 17 分，404 室住户来电四次。值班人员未能辨认来电人姓名，仅听见儿童笑声。事后清点时，登记表上多出一人，门牌一栏填有「楼下」。",
      },
      {
        heading: "遗留物品",
        text: "墙历一册、合照一张、固定电话一部。墙历日期用红笔圈了两遍，背面留有字迹，抄录如下。",
      },
      { quote: "妈妈说四点十七分回来。\n我在门口等。" },
    ],
    signature: "槐安里值班室",
  },
];

const routineArticles = communityArticles.filter(
  ({ id }) => id !== ARCHIVE_ARTICLE_ID,
);
const archiveArticle = communityArticles.find(
  ({ id }) => id === ARCHIVE_ARTICLE_ID,
);

export function communityAvatar(className = "") {
  return `<span class="community-avatar ${className}" aria-hidden="true"><span>槐</span></span>`;
}

function displayDate(date) {
  const [year, month, day] = date.split("-");
  return `${year}年${Number(month)}月${Number(day)}日`;
}

function shortDate({ date, id }) {
  if (id === ARCHIVE_ARTICLE_ID) return date.replaceAll("-", ".");
  const [, month, day] = date.split("-");
  return `${Number(month)}月${Number(day)}日`;
}

function noticeRow(notice, icon, showSummary = false) {
  return `<button type="button" class="community-row" data-community-article="${notice.id}">
    <span class="community-row-copy">
      <strong>${notice.title}</strong>
      ${showSummary ? `<span>${notice.summary}</span>` : ""}
    </span>
    <time datetime="${notice.date}">${shortDate(notice)}</time>
    ${icon("arrow")}
  </button>`;
}

function bindNoticeRows(container, onRead) {
  container.querySelectorAll("[data-community-article]").forEach((button) => {
    button.onclick = () => onRead(button.dataset.communityArticle);
  });
}

export function renderCommunity(
  container,
  { icon, onBack, onRead, onOpenProfile },
) {
  const latest = routineArticles[0];
  container.innerHTML = `
    ${pageHeader({ title: COMMUNITY_NAME, icon })}
    <div class="community-page-scroll community-feed">
      <button type="button" class="community-account" data-community-profile aria-label="查看${COMMUNITY_NAME}账号资料">
        ${communityAvatar()}
        <span><strong>${COMMUNITY_NAME}</strong><span>物业通知与社区服务</span></span>
        ${icon("arrow")}
      </button>
      <div class="community-feed-time"><time datetime="${latest.date}T${latest.time}">${shortDate(latest)} ${latest.time}</time></div>
      <section class="community-notices" aria-label="最新通知">
        <button type="button" class="community-feature" data-community-article="${latest.id}">
          <img class="community-feature-art" src="${asset("article", `${import.meta.env.BASE_URL}ai/article.webp`)}" alt="槐安里住宅楼外景">
          <span class="community-feature-copy"><strong>${latest.title}</strong><span>${latest.summary}</span></span>
        </button>
        ${routineArticles
          .slice(1)
          .map((notice) => noticeRow(notice, icon))
          .join("")}
      </section>
      <section class="community-notices community-archive" aria-label="往期公告">
        <span class="community-archive-label">往期公告</span>
        ${noticeRow(archiveArticle, icon)}
      </section>
    </div>`;
  bindBack(container, onBack);
  bindNoticeRows(container, onRead);
  container.querySelector("[data-community-profile]").onclick = onOpenProfile;
}

function pageHeader({ title, icon }) {
  return `<header class="community-page-header">
    <button type="button" class="phone-action" data-community-back aria-label="返回">${icon("back")}</button>
    <h2>${title}</h2>
  </header>`;
}

function bindBack(container, onBack) {
  container.querySelector("[data-community-back]").onclick = onBack;
}

export function renderCommunityProfile(container, { icon, onBack, onRead }) {
  container.innerHTML = `
    ${pageHeader({ title: "账号资料", icon })}
    <div class="community-page-scroll">
      <section class="community-profile-heading">
        ${communityAvatar()}
        <h1>${COMMUNITY_NAME}</h1>
        <p>发布槐安里日常物业通知，提供公共设施维护与居民服务信息。</p>
      </section>
      <dl class="community-profile-details">
        <div><dt>运营主体</dt><dd>槐安里物业服务处</dd></div>
        <div><dt>值班室</dt><dd>小区北门内</dd></div>
        <div><dt>办理时间</dt><dd>每日 08:30—17:30</dd></div>
      </dl>
      <section class="community-profile-notices" aria-label="历史通知">
        <h2>历史通知</h2>
        ${communityArticles.map((notice) => noticeRow(notice, icon, true)).join("")}
      </section>
    </div>`;
  bindBack(container, onBack);
  bindNoticeRows(container, onRead);
}

function articleSection(section) {
  if (section.quote) return `<blockquote>${section.quote}</blockquote>`;
  const heading = section.heading ? `<h2>${section.heading}</h2>` : "";
  return `${heading}<p>${section.text}</p>`;
}

export function renderCommunityArticle(
  container,
  id,
  { icon, onBack, onOpenProfile, onFavorite, isFavorite = false },
) {
  const article = communityArticles.find((notice) => notice.id === id);
  if (!article) return false;
  const favoriteLabel = () => (isFavorite ? "已收藏" : "收藏");
  container.innerHTML = `
    ${pageHeader({ title: "通知详情", icon })}
    <div class="community-page-scroll">
      <article class="community-story">
        <h1>${article.title}</h1>
        <div class="community-story-meta"><button type="button" data-community-profile>${COMMUNITY_NAME}</button><time datetime="${article.date}">${displayDate(article.date)}</time></div>
        <div class="community-story-body">${article.sections.map(articleSection).join("")}</div>
        <div class="community-story-signature"><p>${article.signature}</p><time datetime="${article.date}">${displayDate(article.date)}</time></div>
      </article>
    </div>
    <footer class="community-story-footer">
      <button type="button" class="community-story-author" data-community-profile>${communityAvatar()}<span>${COMMUNITY_NAME}</span></button>
      <button type="button" class="community-favorite" aria-pressed="${isFavorite}" data-community-favorite>
        <span class="community-favorite-mark" aria-hidden="true"></span><span>${favoriteLabel()}</span>
      </button>
    </footer>`;
  bindBack(container, onBack);
  container.querySelectorAll("[data-community-profile]").forEach((button) => {
    button.onclick = onOpenProfile;
  });
  const favorite = container.querySelector("[data-community-favorite]");
  favorite.onclick = () => {
    isFavorite = !isFavorite;
    favorite.setAttribute("aria-pressed", String(isFavorite));
    favorite.lastElementChild.textContent = favoriteLabel();
    onFavorite(id, isFavorite);
  };
  return true;
}
