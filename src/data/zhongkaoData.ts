export interface ZhongkaoClozeBlank {
  number: number; // 1..10
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  analysisZh: string;
}

export interface ZhongkaoClozePassage {
  id: string;
  titleEn: string;
  titleZh: string;
  themeTag: string;
  difficultyLabel: string;
  gradeRange: string;
  /** Passage text containing markers {{1}} through {{10}} */
  passageTemplate: string;
  summaryZh: string;
  keyPhrases: Array<{ en: string; zh: string }>;
  blanks: ZhongkaoClozeBlank[];
}

export interface ZhongkaoEssayPrompt {
  id: string;
  titleZh: string;
  titleEn: string;
  themeTag: string;
  difficultyLabel: string;
  wordCountGoal: string;
  scenarioZh: string;
  bulletPointsZh: string[];
  usefulPhrases: Array<{ en: string; zh: string }>;
}

export const ZHONGKAO_CLOZE_PASSAGES: ZhongkaoClozePassage[] = [
  {
    id: 'zk_cloze_library',
    titleEn: 'A Quiet Corner in Our School Library',
    titleZh: '校园图书馆里的微光角落',
    themeTag: '校园成长',
    difficultyLabel: '中考基础 · 七八年级',
    gradeRange: '7B–8B',
    summaryZh: '讲述害羞的初一新生林涛如何在学校图书馆里通过阅读与互助找到自信与友谊。',
    passageTemplate:
      'When Lin Tao first entered junior high school, he felt very shy and seldom talked to his classmates. Every afternoon after class, he walked quietly to the school library because he loved {{1}} stories there. One rainy Tuesday, he noticed a small shelf near the window. On the shelf, there was a notebook with a note: "Share a book that {{2}} your heart." Lin Tao was {{3}} in the idea. He picked up a pen and wrote a short review about his favorite adventure book. The next day, he was surprised to find another message right {{4}} his words! A girl named Su Mei thanked him and asked if they could {{5}} reading notes together. Soon, more students joined them. They {{6}} a tiny reading club in that sunny corner. Lin Tao was no longer afraid of speaking in front of others; {{7}}, he became the most active host in the club. Last month, their club even donated over fifty books {{8}} a village primary school. Looking back, Lin Tao realized that one small step could bring a big {{9}} to his school life. "Books open a door," he smiled, "and friendship makes the journey {{10}}."',
    keyPhrases: [
      { en: 'be interested in', zh: '对……感兴趣' },
      { en: 'set up', zh: '建立；创办' },
      { en: 'donate ... to ...', zh: '向……捐赠……' },
      { en: 'look back', zh: '回顾；回首' },
    ],
    blanks: [
      {
        number: 1,
        options: ['read', 'reading', 'reads', 'to reading'],
        answerIndex: 1,
        analysisZh: 'love doing sth. 表示“喜欢做某事”，固定搭配用动名词 reading。',
      },
      {
        number: 2,
        options: ['touches', 'catches', 'reaches', 'holds'],
        answerIndex: 0,
        analysisZh: 'touch one\'s heart 为中考高频短语，意为“触动心灵”。',
      },
      {
        number: 3,
        options: ['interest', 'interesting', 'interested', 'interests'],
        answerIndex: 2,
        analysisZh: 'be interested in 表示“某人对……感兴趣”，主语是人（Lin Tao），用 -ed 形容词。',
      },
      {
        number: 4,
        options: ['below', 'over', 'among', 'between'],
        answerIndex: 0,
        analysisZh: '指在笔记本上自己那段话的“正下方”发现了另一条留言，用介词 below。',
      },
      {
        number: 5,
        options: ['take', 'share', 'borrow', 'spend'],
        answerIndex: 1,
        analysisZh: 'share reading notes together 意为“一起分享读书笔记”，最贴合语境。',
      },
      {
        number: 6,
        options: ['put off', 'gave up', 'set up', 'turned down'],
        answerIndex: 2,
        analysisZh: 'set up 表示“建立、创办（社团/组织）”；put off 推迟，give up 放弃，turn down 拒绝。',
      },
      {
        number: 7,
        options: ['instead', 'however', 'anyway', 'already'],
        answerIndex: 0,
        analysisZh: '前句说“不再害怕在众人面前发言”，后句说“相反，他成了最活跃的主持人”，副词 instead 表“反而、相反”。',
      },
      {
        number: 8,
        options: ['for', 'with', 'to', 'from'],
        answerIndex: 2,
        analysisZh: 'donate sth. to sb./sp. 为固定搭配，“向……捐赠某物”。',
      },
      {
        number: 9,
        options: ['change', 'choice', 'chance', 'check'],
        answerIndex: 0,
        analysisZh: 'bring a big change to ... 意为“给……带来巨大改变”，呼应林涛从害羞到自信的转变。',
      },
      {
        number: 10,
        options: ['warmer', 'harder', 'shorter', 'darker'],
        answerIndex: 0,
        analysisZh: '“书籍打开一扇门，友谊让旅程更加温暖”，形容词比较级 warmer 契合主题升华。',
      },
    ],
  },
  {
    id: 'zk_cloze_tea_culture',
    titleEn: 'A Cup of Tea, A Bridge of Culture',
    titleZh: '一杯清茶，一座文化之桥',
    themeTag: '传统文化',
    difficultyLabel: '中考进阶 · 八年级',
    gradeRange: '8A–9A',
    summaryZh: '通过一次中英学生文化交流茶会，展现中国茶文化与跨文化沟通之美。',
    passageTemplate:
      'Tea is one of the most popular drinks in the world, and it has a history of over four thousand years in China. Last Friday, our school invited several exchange students from Britain to {{1}} a traditional Chinese tea afternoon. At first, many of them thought making tea was as {{2}} as putting a tea bag into hot water. When our teacher showed them how to warm the clay teapot and wash the green tea leaves {{3}}, everyone watched in amazement. "The water temperature is very important," our teacher explained. "If the water is too hot, the tea will {{4}} bitter." Then it was our turn to serve the guests. I felt a little nervous, {{5}} I remembered to hold the cup with both hands to show respect. One British boy named Oliver took a small sip and smiled, "It smells like spring rain! I have {{6}} tasted anything so fresh." While drinking tea, we talked about our daily lives and school clubs. {{7}} we came from different countries, we laughed at the same jokes and shared similar dreams. Before leaving, Oliver asked me {{8}} he could learn more about Chinese calligraphy next time. I gladly said yes. That afternoon taught me that traditional culture is not something old in a museum; it is a living bridge that connects {{9}} across the world. I am truly {{10}} of our rich heritage.',
    keyPhrases: [
      { en: 'as ... as ...', zh: '像……一样……' },
      { en: 'show respect', zh: '表达尊重' },
      { en: 'be proud of', zh: '以……为自豪' },
      { en: 'take a sip', zh: '抿一小口' },
    ],
    blanks: [
      {
        number: 1,
        options: ['experience', 'invent', 'produce', 'protect'],
        answerIndex: 0,
        analysisZh: 'invite sb. to experience ... 意为“邀请某人体验……”，最符合交流茶会语境。',
      },
      {
        number: 2,
        options: ['simple', 'simpler', 'simplest', 'simply'],
        answerIndex: 0,
        analysisZh: 'as + 形容词原级 + as 结构，且在 was 后作表语，故填原级形容词 simple。',
      },
      {
        number: 3,
        options: ['careless', 'careful', 'carefully', 'care'],
        answerIndex: 2,
        analysisZh: '修饰动词短语 warm ... and wash ... 需用副词 carefully（仔细地、轻柔地）。',
      },
      {
        number: 4,
        options: ['sound', 'taste', 'look', 'feel'],
        answerIndex: 1,
        analysisZh: '与形容词 bitter（苦的）搭配的感官系动词是 taste（尝起来）。',
      },
      {
        number: 5,
        options: ['so', 'or', 'but', 'because'],
        answerIndex: 2,
        analysisZh: '前半句“有点紧张”，后半句“但我记得用双手奉茶表尊重”，表转折用 but。',
      },
      {
        number: 6,
        options: ['ever', 'never', 'just', 'yet'],
        answerIndex: 1,
        analysisZh: '“我从未尝过如此清新的味道”，现在完成时否定副词 never 最符合赞叹语气。',
      },
      {
        number: 7,
        options: ['Although', 'Unless', 'Until', 'Because'],
        answerIndex: 0,
        analysisZh: '引导让步状语从句，“虽然我们来自不同国家，却因为同样的笑话开怀大笑”，选 Although。',
      },
      {
        number: 8,
        options: ['what', 'that', 'whether', 'who'],
        answerIndex: 2,
        analysisZh: 'ask sb. whether ... 引导宾语从句，“问我下次是否能多了解中国书法”。',
      },
      {
        number: 9,
        options: ['hearts', 'habits', 'holidays', 'hobbies'],
        answerIndex: 0,
        analysisZh: '“传统文化是一座鲜活的桥梁，连接着世界各地人们的心灵”，connects hearts 意象准确。',
      },
      {
        number: 10,
        options: ['afraid', 'tired', 'proud', 'sure'],
        answerIndex: 2,
        analysisZh: 'be proud of 为中考核心固定搭配，意为“为……感到自豪”。',
      },
    ],
  },
  {
    id: 'zk_cloze_green_commute',
    titleEn: 'Our Class Green Commute Challenge',
    titleZh: '班级绿色出行挑战周',
    themeTag: '环保生活',
    difficultyLabel: '中考进阶 · 八九年级',
    gradeRange: '8B–9A',
    summaryZh: '记录九年级二班发起为期一周的“步行与骑行上学挑战”，体会低碳生活的乐趣。',
    passageTemplate:
      'Have you ever noticed how crowded the street outside our school gate is every morning? Last month, our class decided to do something {{1}} to help reduce air pollution and traffic jams. We started a "Green Commute Week" and encouraged every student to walk, ride a bike, or take the subway to school {{2}} coming by private car. On the first morning, I woke up twenty minutes {{3}} than usual and walked with my neighbor Chen Yue. To my surprise, the morning air was cool and we heard birds singing in the trees—something we had {{4}} missed inside a car! However, it was not easy for everyone. A few classmates who lived far away worried {{5}} being late. Together, we checked bus routes and drew a helpful "Green Map" for the whole class. On Wednesday, a sudden rain shower arrived, so we reminded each other to bring umbrellas and {{6}} safety first. By Friday afternoon, our class chart showed that over ninety percent of our trips had been green! Our teacher calculated that we had {{7}} a huge amount of carbon dioxide in just five days. More importantly, many parents told us they felt healthier after walking with their children. Now, "Green Friday" has become a regular {{8}} in our school. Protecting the earth does not always require grand actions; it begins with the small {{9}} we make every single day. If we all work together, our city will surely become {{10}} and greener.',
    keyPhrases: [
      { en: 'instead of', zh: '代替；而不是' },
      { en: 'worry about', zh: '担心……' },
      { en: 'put ... first', zh: '把……放在第一位' },
      { en: 'a huge amount of', zh: '大量的（接不可数名词）' },
    ],
    blanks: [
      {
        number: 1,
        options: ['meaningful', 'meaningless', 'harmful', 'careless'],
        answerIndex: 0,
        analysisZh: '不定代词 something 后接形容词后置修饰，意为“做一些有意义的事”，选 meaningful。',
      },
      {
        number: 2,
        options: ['because of', 'instead of', 'thanks to', 'according to'],
        answerIndex: 1,
        analysisZh: '鼓励大家步行、骑车或坐地铁上学，“而不是”坐私家车，介词短语 instead of 后接动名词 coming。',
      },
      {
        number: 3,
        options: ['early', 'earlier', 'earliest', 'much early'],
        answerIndex: 1,
        analysisZh: '后面有比较级标志词 than usual，故填副词比较级 earlier（早20分钟）。',
      },
      {
        number: 4,
        options: ['completely', 'politely', 'proudly', 'loudly'],
        answerIndex: 0,
        analysisZh: '坐车时“完全”错过了清凉晨风与鸟鸣，副词 completely 符合语境。',
      },
      {
        number: 5,
        options: ['for', 'with', 'about', 'at'],
        answerIndex: 2,
        analysisZh: 'worry about doing sth. 为固定搭配，“担心迟到”。',
      },
      {
        number: 6,
        options: ['put', 'puts', 'putting', 'to putting'],
        answerIndex: 0,
        analysisZh: 'remind each other to bring umbrellas and (to) put safety first，and 并列两个不定式，第二个省略 to 用动词原形 put。',
      },
      {
        number: 7,
        options: ['saved', 'wasted', 'spent', 'borrowed'],
        answerIndex: 0,
        analysisZh: 'save carbon dioxide / energy 在环保语篇中指“减少/省下大量二氧化碳排放”，选 saved。',
      },
      {
        number: 8,
        options: ['tradition', 'problem', 'secret', 'mistake'],
        answerIndex: 0,
        analysisZh: '如今“绿色星期五”成了学校的固定传统，名词 tradition 最贴切。',
      },
      {
        number: 9,
        options: ['choices', 'chances', 'reasons', 'results'],
        answerIndex: 0,
        analysisZh: 'make choices 表示“做出选择”，“始于我们每天所做的小小选择”。',
      },
      {
        number: 10,
        options: ['cleaner', 'noisier', 'heavier', 'busier'],
        answerIndex: 0,
        analysisZh: 'and greener 并列，比较级 cleaner（更干净、更环保）呼应环保主题。',
      },
    ],
  },
  {
    id: 'zk_cloze_ai_helper',
    titleEn: 'Using Smart Tools Wisely',
    titleZh: '智慧驾驭 AI 学习工具',
    themeTag: '科技与学习',
    difficultyLabel: '中考真题级 · 九年级',
    gradeRange: '9A',
    summaryZh: '讨论初中生如何正确使用智能英语工具：让科技当好向导，而不是替代独立思考。',
    passageTemplate:
      'Nowadays, smart learning apps and AI tools are becoming more and more common among junior high students. They can explain difficult grammar rules in seconds and even check our English pronunciation {{1}} any time. Last term, my cousin Zhou Xin started using an AI writing helper whenever he got English homework. At first, his grades seemed to improve quickly, {{2}} he stopped thinking about sentences by himself. Soon, in a timed classroom exam without electronic devices, his mind went {{3}} and he could hardly finish a short paragraph. That experience was a wake-up call for him. His English teacher had a warm talk with him and said, "Technology is like a bicycle for the mind. It can help you go farther, {{4}} you must still pedal with your own legs." Since then, Zhou Xin has {{5}} the way he uses smart tools. Now, he always writes his first draft on paper {{6}} asking the tool for suggestions. When the AI points out a grammar mistake, he writes the rule down in his notebook so he will not {{7}} the same error again. He also uses voice tools to practice speaking for ten minutes every evening. Little by little, his confidence grew, and he scored near the top in the latest exam {{8}} any outside help. Smart tools are wonderful assistants, {{9}} the real power of learning always comes from curiosity, patience, and {{10}} thinking.',
    keyPhrases: [
      { en: 'go blank', zh: '（大脑）一片空白' },
      { en: 'a wake-up call', zh: '一记警钟' },
      { en: 'point out', zh: '指出' },
      { en: 'little by little', zh: '渐渐地；一点一点地' },
    ],
    blanks: [
      {
        number: 1,
        options: ['at', 'in', 'on', 'by'],
        answerIndex: 0,
        analysisZh: 'at any time 为固定介词搭配，意为“随时”。',
      },
      {
        number: 2,
        options: ['until', 'so', 'if', 'unless'],
        answerIndex: 1,
        analysisZh: '因果关系：“起初成绩看起来提高得很快，所以他不再自己动脑构思句子”，选 so。',
      },
      {
        number: 3,
        options: ['blank', 'bright', 'busy', 'brave'],
        answerIndex: 0,
        analysisZh: 'one\'s mind goes blank 为高频地道表达，意为“大脑一片空白”。',
      },
      {
        number: 4,
        options: ['and', 'or', 'but', 'for'],
        answerIndex: 2,
        analysisZh: '“它能帮你走得更远，但你仍必须靠自己的双腿蹬车”，转折关系选 but。',
      },
      {
        number: 5,
        options: ['changed', 'kept', 'forgotten', 'copied'],
        answerIndex: 0,
        analysisZh: 'Since then 配现在完成时，“从那以后，周新改变了他使用智能工具的方式”，选 changed。',
      },
      {
        number: 6,
        options: ['after', 'before', 'without', 'during'],
        answerIndex: 1,
        analysisZh: '先在纸上写好初稿，再向工具征求建议，即“在询问建议之前”，用介词 before + doing。',
      },
      {
        number: 7,
        options: ['repeat', 'repair', 'report', 'reply'],
        answerIndex: 0,
        analysisZh: 'repeat the same error 意为“重犯同样的错误”，四个形近 re- 动词辨析是中考经典考点。',
      },
      {
        number: 8,
        options: ['with', 'without', 'through', 'against'],
        answerIndex: 1,
        analysisZh: '在最近一次考试中“无需任何外部帮助”也名列前茅，用 without。',
      },
      {
        number: 9,
        options: ['because', 'yet', 'while', 'so'],
        answerIndex: 1,
        analysisZh: '表强转折的并列连词 yet（然而）：“智能工具是极好的助手，然而学习的真正力量来自独立思考”。',
      },
      {
        number: 10,
        options: ['independent', 'impatient', 'impossible', 'impolite'],
        answerIndex: 0,
        analysisZh: 'independent thinking 意为“独立思考”，中考高频核心词。',
      },
    ],
  },
  {
    id: 'zk_cloze_team_relay',
    titleEn: 'The Baton That Taught Us Trust',
    titleZh: '教会我们信任的接力棒',
    themeTag: '团队友谊',
    difficultyLabel: '中考进阶 · 八年级',
    gradeRange: '8A–8B',
    summaryZh: '校运会 4×100 米接力赛前夕的跌倒与鼓励，展现真正的团队信任与体育精神。',
    passageTemplate:
      'Our school sports meeting was only two weeks away, and our 4×100-meter relay team practiced hard every afternoon. I was the third runner, and my best friend Kai was the {{1}} runner who crossed the finish line. During one practice, I ran too fast and dropped the baton while trying to {{2}} it to Kai. I felt terrible and blamed myself {{3}} the mistake. "Maybe you should choose someone faster," I said with my head down. Kai patted my shoulder and smiled, "A relay is not about four perfect runners; it is about four teammates who {{4}} each other." The next afternoon, instead of running at full speed right away, we practiced the hand-off slowly twenty times {{5}} our timing felt completely smooth. When race day arrived, the playground was full of cheering students. As the second runner approached me, I took a deep breath and stretched my hand back {{6}}. The baton landed firmly in my palm! I ran with all my strength and shouted "Go!" right on beat. Kai caught the baton cleanly and flew down the final track {{7}} the wind. In the end, we won second place—not first, {{8}} we hugged each other as if we had won the gold medal. That silver medal still hangs above my desk today. Whenever I face a tough challenge, it {{9}} me that failure is never the end when you refuse to give up and stand {{10}} your friends.',
    keyPhrases: [
      { en: 'pass ... to ...', zh: '把……递给……' },
      { en: 'blame sb. for ...', zh: '因……责怪某人' },
      { en: 'take a deep breath', zh: '深吸一口气' },
      { en: 'stand by', zh: '支持；陪伴在……身旁' },
    ],
    blanks: [
      {
        number: 1,
        options: ['first', 'second', 'third', 'final'],
        answerIndex: 3,
        analysisZh: '后文定语从句 who crossed the finish line（冲过终点线）提示 Kai 是最后一棒，用 final。',
      },
      {
        number: 2,
        options: ['pass', 'throw', 'catch', 'kick'],
        answerIndex: 0,
        analysisZh: '接力赛中“传递接力棒”固定用 pass the baton to sb.。',
      },
      {
        number: 3,
        options: ['at', 'for', 'with', 'of'],
        answerIndex: 1,
        analysisZh: 'blame oneself for sth. 为固定搭配，“因某事自责”。',
      },
      {
        number: 4,
        options: ['trust', 'beat', 'doubt', 'leave'],
        answerIndex: 0,
        analysisZh: '呼应标题 The Baton That Taught Us Trust，“四个彼此信任的队友”，选 trust。',
      },
      {
        number: 5,
        options: ['until', 'since', 'unless', 'while'],
        answerIndex: 0,
        analysisZh: '慢慢练了二十次交接棒，“直到”节奏完全丝滑顺畅，用时间连词 until。',
      },
      {
        number: 6,
        options: ['calmly', 'angrily', 'sadly', 'lazily'],
        answerIndex: 0,
        analysisZh: '深吸一口气后“沉着冷静地”向后伸手接棒，副词 calmly 符合人物成长变化。',
      },
      {
        number: 7,
        options: ['like', 'as', 'from', 'under'],
        answerIndex: 0,
        analysisZh: 'like the wind 意为“疾驰如风”，介词 like 表示“像……一样”。',
      },
      {
        number: 8,
        options: ['so', 'yet', 'or', 'because'],
        answerIndex: 1,
        analysisZh: '“拿到第二名而非第一名，然而我们像夺得金牌一样紧紧相拥”，转折连词 yet。',
      },
      {
        number: 9,
        options: ['reminds', 'promises', 'orders', 'warns'],
        answerIndex: 0,
        analysisZh: 'remind sb. that ... 意为“提醒某人……”，中考阅读与完形高频词。',
      },
      {
        number: 10,
        options: ['by', 'off', 'out', 'over'],
        answerIndex: 0,
        analysisZh: 'stand by one\'s friends 为固定短语，意为“与朋友并肩同行、彼此支持”。',
      },
    ],
  },
  {
    id: 'zk_cloze_volunteer_garden',
    titleEn: 'Planting Sunflowers for Our Neighbors',
    titleZh: '为社区老人种下向日葵',
    themeTag: '志愿公益',
    difficultyLabel: '中考真题级 · 九年级',
    gradeRange: '8B–9A',
    summaryZh: '一群中学生利用周末将废弃空地改造成社区向日葵花园，收获跨越代际的温暖。',
    passageTemplate:
      'Behind our community center, there used to be an empty piece of land covered with wild grass and old bricks. Every time Grandma Wang passed by, she sighed that the corner looked lonely. One sunny Saturday in April, eight students from our neighborhood decided to turn the empty yard {{1}} a community sunflower garden. First, we spent a whole morning clearing away stones and trash. Our hands were muddy and our backs ached, {{2}} nobody complained. Seeing our hard work, several elderly neighbors came over with cold watermelon and gardening tools to {{3}} us a hand. Grandpa Li, who had been a farmer when he was young, taught us how deep to plant each seed and how often to {{4}} the soil. Over the next two months, we took turns looking after the young plants after school. Whenever a heavy storm was forecast, we hurried over to tie small wooden sticks beside the stems to keep them from {{5}}. By July, dozens of bright golden sunflowers opened their faces toward the sky! Children drew pictures beside the flowers, and seniors sat under the shade chatting {{6}}. Grandma Wang smiled brightly and told us, "You didn\'t just plant flowers; you planted {{7}} in our neighborhood." That summer helped me understand that volunteers do not simply give—we also {{8}} far more warmth and wisdom in return. Even teenagers can make a real {{9}} to the place they call home, one seed at a {{10}}.',
    keyPhrases: [
      { en: 'turn ... into ...', zh: '把……变成……' },
      { en: 'give sb. a hand', zh: '帮某人一把' },
      { en: 'keep ... from doing sth.', zh: '阻止……做某事' },
      { en: 'make a difference', zh: '产生影响；有所作为' },
    ],
    blanks: [
      {
        number: 1,
        options: ['into', 'onto', 'over', 'from'],
        answerIndex: 0,
        analysisZh: 'turn A into B 为中考高频固定短语，“把空地改造成社区向日葵花园”。',
      },
      {
        number: 2,
        options: ['so', 'but', 'or', 'and'],
        answerIndex: 1,
        analysisZh: '“双手满是泥巴、腰酸背痛，但没人抱怨”，前后转折选 but。',
      },
      {
        number: 3,
        options: ['give', 'make', 'take', 'send'],
        answerIndex: 0,
        analysisZh: 'give sb. a hand 为固定习语，意为“助某人一臂之力”。',
      },
      {
        number: 4,
        options: ['water', 'cook', 'paint', 'sweep'],
        answerIndex: 0,
        analysisZh: 'water the soil / plants，动词 water 表示“给……浇水”。',
      },
      {
        number: 5,
        options: ['break', 'broke', 'breaking', 'broken'],
        answerIndex: 2,
        analysisZh: 'keep sth. from doing sth. 表示“防止某物发生某种情况”，介词 from 后接动名词 breaking。',
      },
      {
        number: 6,
        options: ['happily', 'sadly', 'nervously', 'strictly'],
        answerIndex: 0,
        analysisZh: '老人们在树荫下“开心地”聊着天，修饰动词 chatting 用副词 happily。',
      },
      {
        number: 7,
        options: ['joy', 'noise', 'trouble', 'fear'],
        answerIndex: 0,
        analysisZh: '“你们种下的不只是花朵，更是我们社区的欢乐（joy）”，最契合温暖主题。',
      },
      {
        number: 8,
        options: ['receive', 'refuse', 'forget', 'hide'],
        answerIndex: 0,
        analysisZh: '与前文 give（付出）相对应，“我们也作为回报收获（receive）了更多温暖与智慧”。',
      },
      {
        number: 9,
        options: ['difference', 'decision', 'mistake', 'promise'],
        answerIndex: 0,
        analysisZh: 'make a real difference to ... 意为“对……产生真正的积极影响”，中考必背高分短语。',
      },
      {
        number: 10,
        options: ['time', 'way', 'day', 'place'],
        answerIndex: 0,
        analysisZh: 'one seed at a time 源自固定搭配 at a time（每次），意为“一次播下一颗种子，循序渐进”。',
      },
    ],
  },
];

export const ZHONGKAO_ESSAY_PROMPTS: ZhongkaoEssayPrompt[] = [
  {
    id: 'essay_festival',
    titleZh: '我最喜爱的中国传统节日',
    titleEn: 'My Favorite Traditional Chinese Festival',
    themeTag: '中华文化',
    difficultyLabel: '中考高频真题',
    wordCountGoal: '80–110 词',
    scenarioZh: '假如你的外国笔友 Alex 来信想了解中国传统节日，请你写一封回信或短文介绍你最喜欢的一个传统节日。',
    bulletPointsZh: [
      '点明你最喜欢的节日名称及时间（如春节、中秋节、端午节）',
      '介绍 2–3 项传统习俗或家庭活动',
      '说明你喜欢这个节日的理由及它蕴含的文化意义',
    ],
    usefulPhrases: [
      { en: 'falls on the ... day of ...', zh: '在……（日期）到来' },
      { en: 'get together with family', zh: '与家人团聚' },
      { en: 'stand for reunion and good luck', zh: '象征团圆与好运' },
      { en: 'be proud of our traditional culture', zh: '为传统文化感到自豪' },
    ],
  },
  {
    id: 'essay_healthy_life',
    titleZh: '初中生如何保持身心健康',
    titleEn: 'How to Keep Healthy in Junior High School',
    themeTag: '健康成长',
    difficultyLabel: '中考高频真题',
    wordCountGoal: '80–110 词',
    scenarioZh: '校英文报正在开展“阳光少年·健康生活”征文活动，请结合学习与生活实际，给出保持身心健康的实用建议。',
    bulletPointsZh: [
      '饮食与作息习惯（健康饮食、充足睡眠）',
      '坚持体育锻炼的方式与好处',
      '调节学习压力、保持乐观心态的方法',
    ],
    usefulPhrases: [
      { en: 'First of all / What is more / Finally', zh: '首先 / 此外 / 最后' },
      { en: 'keep a balanced diet', zh: '保持均衡饮食' },
      { en: 'take exercise regularly', zh: '定期锻炼' },
      { en: 'stay positive when facing stress', zh: '面对压力保持乐观' },
    ],
  },
  {
    id: 'essay_volunteer',
    titleZh: '一次难忘的志愿服务经历',
    titleEn: 'A Meaningful Volunteer Experience',
    themeTag: '志愿公益',
    difficultyLabel: '中考记叙文',
    wordCountGoal: '80–110 词',
    scenarioZh: '请以“A Meaningful Volunteer Experience”为题，写一篇英语短文，记述你参加过的一次志愿活动以及你的感悟。',
    bulletPointsZh: [
      '交代活动时间、地点及参与对象',
      '具体描述你在活动中做了什么（注意过去时态准确）',
      '表达这次经历带给你的收获与成长',
    ],
    usefulPhrases: [
      { en: 'Last weekend, I took part in ...', zh: '上周末我参加了……' },
      { en: 'cheer up the elderly / help clean up', zh: '让老人开心 / 帮忙清理' },
      { en: 'Although we were tired, we felt proud', zh: '虽然很累，但我们很自豪' },
      { en: 'Helping others brings us true happiness', zh: '助人带来真正的快乐' },
    ],
  },
  {
    id: 'essay_smart_tech',
    titleZh: '科技如何改变我们的学习生活',
    titleEn: 'How Technology Changes Our Daily Life',
    themeTag: '科技前沿',
    difficultyLabel: '中考热点话题',
    wordCountGoal: '80–110 词',
    scenarioZh: '随着智能设备与 AI 的普及，科技正深刻影响着我们的学习与生活。请谈谈科技带来的便利以及我们应如何理性使用它。',
    bulletPointsZh: [
      '列举科技在学习或日常生活中的 2 项便利',
      '指出过度依赖电子产品可能带来的小问题',
      '提出理性、智慧使用科技的个人观点或建议',
    ],
    usefulPhrases: [
      { en: 'plays an important role in our life', zh: '在生活中扮演重要角色' },
      { en: 'make learning more convenient and interesting', zh: '让学习更便捷有趣' },
      { en: 'Every coin has two sides', zh: '凡事都有两面性' },
      { en: 'use smart tools wisely instead of depending on them', zh: '智慧使用工具而非依赖' },
    ],
  },
  {
    id: 'essay_friendship',
    titleZh: '我的挚友与成长陪伴',
    titleEn: 'My Best Friend and Me',
    themeTag: '校园友谊',
    difficultyLabel: '中考常考人物',
    wordCountGoal: '80–110 词',
    scenarioZh: '初中三年里，朋友的陪伴让成长更加温暖。请介绍你最好的一位朋友，并分享一件让你印象深刻的暖心小事。',
    bulletPointsZh: [
      '简要介绍朋友的性格特点或共同爱好',
      '叙述一次他/她鼓励或帮助你的具体事例',
      '表达你对这份友谊的珍惜与祝福',
    ],
    usefulPhrases: [
      { en: 'have a lot in common', zh: '有很多共同点' },
      { en: 'encourage me never to give up', zh: '鼓励我永不放弃' },
      { en: 'A friend in need is a friend indeed', zh: '患难见真情' },
      { en: 'value our friendship forever', zh: '永远珍惜我们的友谊' },
    ],
  },
  {
    id: 'essay_future_dream',
    titleZh: '我的未来梦想与行动计划',
    titleEn: 'My Dream and Plan for the Future',
    themeTag: '理想规划',
    difficultyLabel: '中考压轴话题',
    wordCountGoal: '80–110 词',
    scenarioZh: '青春因梦想而闪亮。请围绕你的未来梦想写一篇短文，说明你为什么有这个梦想，以及从现在开始打算如何一步步实现它。',
    bulletPointsZh: [
      '清晰说明你的未来理想或想成为什么样的人',
      '解释拥有这个梦想的原因',
      '列出 2–3 条具体的学习与行动计划（合理使用一般将来时）',
    ],
    usefulPhrases: [
      { en: 'When I grow up, I dream of becoming ...', zh: '长大后，我梦想成为……' },
      { en: 'To make my dream come true, I am going to ...', zh: '为了实现梦想，我打算……' },
      { en: 'stick to my goal', zh: '坚持我的目标' },
      { en: 'Where there is a will, there is a way', zh: '有志者事竟成' },
    ],
  },
];
