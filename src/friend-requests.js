const names = ["小许", "阿宁", "周阿姨", "旧相机", "桂花糖", "小满", "孙师傅", "阿振", "纸鹤", "徐姐", "许闻", "冬至", "老刘", "陶陶", "荔枝冰", "罗琴", "喵一声", "小唐", "南风", "夏俊", "方舟", "程阿姨", "小禾", "云和月", "小桃", "左邻", "楼下小卖部", "燕子", "阿顺", "杭杭", "李叔", "白露", "何安", "慢一点", "水房", "廖静", "三两茶", "归来", "栀子", "小沈"];
const suffixes = ["", "。", "_"];
const validations = [
  "你好，打扰一下",
  "想认识一下",
  "你还住这儿吗",
  "同一个小区的",
  "我是邻居",
  "能通过一下吗",
  "找你有点事",
  "你那边灯还亮着",
];
const backLines = ["想认识一下", "你把门开一下", "我也在等", "让我进去", "别回头"];
const swatches = ["#85898f", "#899387", "#a58b80", "#b49d7c", "#7d8c9c", "#8e8193"];
export const maxFriendRequests = 104;

export function floodRequestsMarkup(count, portrait, icon) {
  const requests = Array.from({ length: count - 1 }, (_, index) => {
    const name = names[index % names.length] + suffixes[Math.floor(index / names.length)];
    const message = index < 24
      ? validations[index % validations.length]
      : backLines[index % backLines.length];
    const color = swatches[index % swatches.length];
    return `<details class="flood-request">
      <summary><span class="avatar flood-avatar" style="--avatar-tint:${color}">${icon("person")}</span>
        <span class="flood-request-copy"><strong>${name}</strong><span>${message}</span></span><time>刚刚</time></summary>
      <div class="flood-detail"><span>来源 · 附近的人</span><span>验证消息 · ${message}</span></div>
    </details>`;
  });
  return `<div class="request-inbox">
    <div class="request-inbox-count" aria-live="polite"><span>好友申请</span><span class="request-count">${count > 99 ? "99+" : count}</span></div>
    <button type="button" class="flood-request flood-original" data-flood-lin-wan>${portrait}
      <span class="flood-request-copy"><strong>林晚</strong><span>想认识一下</span></span><time>刚刚</time></button>
    ${requests.join("")}
  </div>`;
}
