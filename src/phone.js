export function phoneMarkup({ icon, avatar }) {
  return `
    <main class="phone-device" aria-label="手机">
      <header class="phone-status" aria-label="状态栏">
        <time id="clock"></time>
        <span class="phone-camera" aria-hidden="true"></span>
        <span class="phone-indicators" aria-hidden="true">
          <span class="phone-signal"><i></i><i></i><i></i><i></i></span>
          ${icon("wifi")}
          <span class="phone-battery"><b>84</b></span>
        </span>
      </header>
      <section class="wechat phone-app" aria-label="消息应用" data-screen="list">
        <section class="phone-screen phone-list">
          <header class="list-header">
            <h1 id="list-title">消息</h1>
            <button class="phone-action new-message" id="add" aria-label="新的朋友">${icon("addContact")}<span class="request-indicator" id="request-indicator" hidden></span></button>
          </header>
          <label class="phone-search"><span class="phone-search-field">${icon("search")}<input id="search" placeholder="搜索" aria-label="搜索联系人" type="search" autocomplete="off"></span></label>
          <div id="contacts" class="phone-contacts"></div>
          <div id="phone-profile" class="phone-profile" hidden>
            <div class="profile-card">${avatar("self")}<div><strong>我</strong><p>账号 · huai_an_404</p></div></div>
            <div class="setting-group">
              <button id="sound"><span>${icon("sound")}声音</span><span class="setting-value" id="sound-state">开启</span></button>
              <button id="pause"><span>${icon("pause")}暂停</span>${icon("arrow")}</button>
              <button id="saved"><span>${icon("bookmark")}收藏</span>${icon("arrow")}</button>
              <div><span>${icon("wifi")}网络地址</span><span class="setting-value" id="ip">未查询</span></div>
              <button id="restart"><span>${icon("reset")}重新开始</span>${icon("arrow")}</button>
            </div>
          </div>
          <nav class="phone-tabs" aria-label="应用导航">
            <button class="active" data-nav="chat">${icon("chat")}<span>消息</span></button>
            <button data-nav="users">${icon("users")}<span>联系人</span></button>
            <button data-nav="discover">${icon("folder")}<span>服务</span></button>
            <button data-nav="profile">${icon("person")}<span>我</span></button>
          </nav>
        </section>
        <section class="phone-screen conversation" aria-label="对话" hidden>
          <header class="chat-header">
            <button class="phone-action nav-back" id="back-chat" aria-label="返回消息">${icon("back")}</button>
            <h2 id="chat-title">阿岚</h2>
            <button class="phone-action chat-more" id="details" aria-label="聊天详情">${icon("more")}</button>
          </header>
          <div class="chat-body" id="chat-body"></div>
          <form class="composer" id="composer" autocomplete="off">
            <button type="button" id="voice" class="phone-action" aria-label="语音通话">${icon("voice")}</button>
            <textarea id="message-input" rows="1" aria-label="消息内容" enterkeyhint="send" maxlength="500"></textarea>
            <button type="button" id="emoji" class="phone-action" aria-label="表情">${icon("smile")}</button>
            <button type="button" id="attach" class="phone-action" aria-label="更多功能">${icon("plus")}</button>
            <button id="send" class="phone-action" aria-label="发送" type="submit" hidden>发送</button>
          </form>
        </section>
        <section class="phone-screen community-page" id="community-page" aria-label="便民服务" hidden></section>
      </section>
      <div class="phone-home" aria-hidden="true"><i></i></div>
      <div id="modal-root"></div>
      <div id="toast" role="status"></div>
      <img id="jumpscare" class="room-scare" src="${import.meta.env.BASE_URL}ai/jumpscare-behind-v2.webp" alt="" aria-hidden="true" hidden>
      <img id="jumpscare-idle" class="room-scare" src="${import.meta.env.BASE_URL}ai/jumpscare-idle-v2.webp" alt="" aria-hidden="true" hidden>
      <div class="corruption-layer"></div>
    </main>`;
}
