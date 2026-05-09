export type MockBook = {
  id: string;
  title: string;
  author: string;
  coverTone: string;
  insight: string;
  premise: string;
  excerpt: string;
  sourceText?: string;
  sourceType?: "mock" | "upload";
};

export const mockBooks: MockBook[] = [
  {
    id: "the-outsider-within",
    title: "局外人的房间",
    author: "林折野",
    coverTone: "from-stone-200 via-zinc-800 to-zinc-950",
    insight: "AI 洞见：真正困住人的，往往不是房间，而是已经住进身体里的旧秩序。",
    premise:
      "一个长期活在秩序中的人，突然开始怀疑自己为何总在替别人的期待安放人生。",
    excerpt:
      "主角离开熟悉城市后，才慢慢意识到，自己真正想逃离的从来不是地理位置，而是那些已经内化为习惯的目光与规训。",
    sourceType: "mock",
  },
  {
    id: "letters-to-the-night-sea",
    title: "写给夜海的信",
    author: "周未蓝",
    coverTone: "from-sky-200 via-slate-700 to-slate-950",
    insight: "用户金句：有些孤独不是没人陪，而是没人能替你命名那种心情。",
    premise:
      "一本以夜晚书信为结构的小说，围绕孤独、自我袒露与未寄出的情绪展开。",
    excerpt:
      "每封信都写给海，却像写给一个永远不会答复的人。越安静的夜里，角色越愿意承认那些白天难以启齿的真实感受。",
    sourceType: "mock",
  },
  {
    id: "manual-of-gentle-rebellion",
    title: "温柔反抗手册",
    author: "许照眠",
    coverTone: "from-amber-200 via-orange-700 to-neutral-950",
    insight: "AI 洞见：温柔不是退让，而是知道自己为何不必用同样粗暴的方式回应世界。",
    premise:
      "一本讨论个人边界、表达姿态与社会摩擦的非虚构作品，主张以清醒而不激烈的方式坚持自我。",
    excerpt:
      "作者提出，真正有效的反抗不一定高声，它也可能是一种持续、稳定且不交出内在判断的存在方式。",
    sourceType: "mock",
  },
];
