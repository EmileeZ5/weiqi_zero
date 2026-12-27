// The history, chapter by chapter, in our own words. [[word]] or [[shown|word]] marks a term in terms.js.
// A {1,2} at the end of a paragraph names the entries of that chapter’s sources it rests on.

// Games shown as they stood early on, so that the change in openings can be seen from one to the next.
const GAMES = {
  'sunce-196': { record: 'sunce-196', year: '196 (disputed)', at: 30, title: 'Sun Ce against Lü Fan', note: 'Two stones each already stand on the corner points, and White moves first. This may be the oldest game record there is, though its age has long been argued over.' },
  'gu-shiyan-850': { record: 'gu-shiyan-850', year: 'about 850', at: 30, title: 'Gu Shiyan’s Tang game', note: 'The same four stones are set out first. Play then plunges straight into close combat along one side.' },
  'song-1094': { record: 'song-1094', year: '1094', at: 30, title: 'A relay game of the Song', note: 'Four players in two teams take turns. The set stones are still there, and the fight starts at once.' },
  'xu-xingyou': { record: 'xu-xingyou', year: 'late 1600s', at: 30, title: 'Xu Xingyou against Cheng Lanru', note: 'Eight centuries after the Tang, China still begins from the four set stones.' },
  'sansa': { record: 'sansa', year: 'about 1580', at: 30, title: 'Japan clears the board', note: 'No stones are set out. The players choose their own corners, mostly on the third and fourth lines.' },
  'castle-1626': { record: 'castle-1626', year: '1626', at: 30, title: 'An early castle game', note: 'Black opens low, and the two sides are soon locked together near the edge.' },
  'dosaku-1668': { record: 'dosaku-1668', year: '1668', at: 30, title: 'Dosaku as a young man', note: 'Still low and close: most of the first stones sit on the third line.' },
  'jowa-1820': { record: 'jowa-1820', year: '1820', at: 30, title: 'Jowa in a castle game', note: 'The fighting begins in a single corner and grows from there.' },
  'shuwa-1846': { record: 'shuwa-1846', year: '1846', at: 30, title: 'Shusaku against Shuwa', note: 'The 3-4 point is the usual first move in a corner, and stones spread calmly along the sides.' },
  'hoensha-1879': { record: 'hoensha-1879', year: '1879', at: 30, title: 'Shuei against Shuho', note: 'The houses are gone, but the opening is still built from 3-4 points.' },
  'seigen-kitani-1933': { record: 'seigen-kitani-1933', year: '1933', at: 30, title: 'Go Seigen against Kitani', note: 'Stones go to the 4-4 point, higher up, trading sure corner territory for speed.' },
  'retirement-1938': { record: 'retirement-1938', year: '1938', at: 30, title: 'Shusai’s last game', note: 'Against the new fashion, the old master and Kitani begin with 3-4 points.' },
  'jubango-1939': { record: 'jubango-1939', year: '1939', at: 30, title: 'Kitani against Go Seigen', note: 'By move 30 stones reach out on the fifth and sixth lines, towards the centre.' },
  'cho-namchul-1941': { record: 'cho-namchul-1941', year: '1941', at: 30, title: 'Cho Namchul against Kitani', note: 'Korea’s future pioneer, then ranked 1 dan, takes a two-stone handicap from Kitani.' },
  'sakata-rin-1965': { record: 'sakata-rin-1965', year: '1965', at: 30, title: 'Sakata against Rin', note: 'A title match opening: low corner stones first, then a move into the centre.' },
  'fujisawa-cho-1983': { record: 'fujisawa-cho-1983', year: '1983', at: 30, title: 'Fujisawa against Cho', note: 'The first game of the Kisei final that Cho would turn round from three games down.' },
  'takemiya-1988': { record: 'takemiya-1988', year: '1988', at: 30, title: 'Takemiya’s grand frameworks', note: 'Takemiya takes 4-4 points and then the side star point, staking out the middle rather than the edge.' },
  'lee-changho-1993': { record: 'lee-changho-1993', year: '1993', at: 30, title: 'Lee Changho against Cho Chikun', note: 'Korea’s young champion meets Japan’s: a balanced, patient opening.' },
  'rui-cho-2000': { record: 'rui-cho-2000', year: '2000', at: 30, title: 'Rui Naiwei wins the Guksu', note: 'Corner stones on 4-4 and 3-4 points, then battle from early on.' },
  'gu-lee-2014': { record: 'gu-lee-2014', year: '2014', at: 30, title: 'Gu Li against Lee Sedol', note: 'All four corners open on the 4-4 point, and White slips into a 3-3 point by move 12.' },
  'fan-hui-2015': { record: 'fan-hui-2015', year: '2015', at: 30, title: 'Fan Hui against AlphaGo', note: 'The program’s first match against a professional. Its opening still looks much like a human’s.' },
  'move-37': { record: 'move-37', year: '2016', at: 37, title: 'AlphaGo against Lee Sedol', note: 'Move 37, on the fifth line, is the one that startled professionals.' },
  'ke-jie-2017': { record: 'ke-jie-2017', year: '2017', at: 30, title: 'Ke Jie against AlphaGo', note: 'Black takes a 3-3 point on move 3, something rare for generations.' },
  'alphago-self': { record: 'alphago-self', year: '2017 or earlier', at: 30, title: 'AlphaGo plays itself', note: '4-4 points everywhere, and very early contact in the corners.' },
  'shin-2023': { record: 'shin-2023', year: '2023', at: 30, title: 'Shin Jinseo against Xie Ke', note: 'Black invades at the 3-3 point on move 5: the new normal after AI.' },
}
const games = (...keys) => keys.map((key) => GAMES[key])

export const CHAPTERS = [
  {
    id: 'start',
    group: '',
    nav: 'Rules',
    years: '',
    title: 'The rules in brief',
    lede: 'Go is a game for two players, who place black and white stones on a grid and try to surround more of it than the opponent.',
    facts: [
      ['Board', 'Usually 19×19; also 13×13 and 9×9'],
      ['First move', 'Black'],
      ['Ways to win', 'More of the board when both pass, or the opponent resigns'],
      ['Strength', 'Kyu grades, then dan grades'],
    ],
    sections: [
      {
        heading: 'The board and the stones',
        paras: [
          'Players take turns placing one stone on a crossing of the lines, not inside a square. Black moves first. Once placed, a stone never moves; it can only be captured and taken off. {1}',
        ],
      },
      {
        heading: 'Capture, life and ko',
        paras: [
          'Stones of one colour that touch along the lines form a group. The empty points next to a group are its [[liberties|liberty]]. When the opponent fills the last one, the whole group is captured. A group with a single liberty left is in [[atari]]. {1}',
          'A group that holds two separate empty points, neither of which the opponent can fill, can never be captured, and is said to be alive. Much of the game consists of making your own groups live while denying your opponent the same. {1}',
          'One further rule, [[ko]], stops two players from capturing and recapturing the same stone for ever. The game ends when both pass, and the player who controls more of the board wins. {1}',
        ],
      },
      {
        heading: 'Grades, handicaps and komi',
        paras: [
          'A beginner starts at about 30 kyu and counts down to 1 kyu, above which come the [[dan]] grades. When two players differ in strength, the weaker takes a [[handicap]] of up to nine stones. In an even game White receives [[komi]], points that make up for moving second. {1}',
        ],
      },
    ],
    reading: [['Peter Shotwell, “Go! More Than a Game” (Tuttle, 2011): the game and its background for new players', 'https://openlibrary.org/works/OL25136418W']],
    sources: [['British Go Association: how to play', 'https://www.britgo.org/intro/intro2.html']],
  },
  {
    id: 'evolution',
    group: '',
    nav: 'How play changed',
    years: '196 to today',
    title: 'How play changed',
    lede: 'Eighteen centuries of openings, one after another. Each board shows a real game about thirty moves in, so the change can be seen.',
    facts: [['196', 'Date given to the oldest surviving record'], ['about 1580', 'Japanese games begin on an empty board'], ['1933', 'The new opening'], ['2016', 'AlphaGo beats Lee Sedol']],
    sections: [
      {
        heading: 'Stones set out in advance',
        games: games('sunce-196', 'gu-shiyan-850', 'song-1094'),
        paras: ['Old Chinese games began with two stones of each colour on opposite corner points. With the corners already divided, there was little to build and much to fight over. {1,2}'],
      },
      {
        heading: 'An empty board',
        games: games('sansa', 'dosaku-1668', 'jowa-1820', 'shuwa-1846', 'hoensha-1879'),
        paras: ['In Japan the set stones disappeared, and choosing where to begin became a skill of its own. For more than three centuries openings stayed low, built mostly on the third and fourth lines. {1}'],
      },
      {
        heading: 'The revolution of the 1930s',
        games: games('seigen-kitani-1933', 'retirement-1938', 'jubango-1939'),
        paras: ['Go Seigen and Kitani Minoru moved their stones higher and towards the centre. The idea, the new opening, changed what a good first move could be, although traditional openings lived on beside it. {1,3}'],
      },
      {
        heading: 'Styles of the title era',
        games: games('sakata-rin-1965', 'takemiya-1988', 'lee-changho-1993', 'rui-cho-2000', 'gu-lee-2014'),
        paras: ['With many titles to play for, players became known for their styles, from patient balance to the vast central frameworks of Takemiya Masaki. {1,4}'],
      },
      {
        heading: 'After the machines',
        games: games('move-37', 'ke-jie-2017', 'alphago-self', 'shin-2023'),
        paras: ['AlphaGo played moves that professionals had long avoided, and an early invasion of the 3-3 point soon became ordinary. China’s old habit of early contact does not look so strange beside it. {1,5}'],
      },
    ],
    sources: [
      ['The game records shown here, from this site’s game library', null],
      ['John Fairbairn, “Confusion in Han and Wei times” (GoBase, 1995)', 'https://gobasearticles.org/fairbairnChina5.php'],
      ['European Go Federation: obituary of Go Seigen', 'https://www.eurogofed.org/history/goseigen.htm'],
      ['Pieter Mioch, interview with Go Seigen, part III', 'https://gobasearticles.org/miochGoSeigen-III.php'],
      ['Google DeepMind: what AlphaGo changed', 'https://deepmind.google/blog/innovations-alphago/'],
    ],
  },
  {
    id: 'ancient',
    group: 'China',
    nav: 'Ancient China',
    years: '548 BC to AD 600',
    title: 'Go in ancient China',
    lede: 'Go, called weiqi (“the surrounding game”) in Chinese, began in China. Its inventor is unknown, and it was already familiar when it first appears in writing.',
    facts: [
      ['547–548 BC', 'Event recorded in the Zuo Zhuan that mentions the game'],
      ['5th–4th century BC', 'Confucius and, later, Mencius refer to it'],
      ['1st century AD', 'A dictionary defines it as “the surrounding board game”'],
      ['220–265', 'A manual describes a board of 17 lines'],
      ['557–618', 'Date of a 19-line board found at Anyang'],
    ],
    sections: [
      {
        heading: 'Legend and origin',
        paras: [
          'According to the best-known story, the legendary emperor Yao invented Go to enlighten his son, Dan Zhu. There is no evidence for it. The game’s true origins are unknown, although it almost certainly arose in China, perhaps three or four thousand years ago. {1,2}',
        ],
      },
      {
        heading: 'The first written references',
        paras: [
          'The earliest reference usually accepted is in the Zuo Zhuan, a commentary on the annals of the state of Lu. Describing events of 548–547 BC, it has a minister complain that a colleague treats his ruler more carelessly than a move in Go: a player who does not make his groups safe will not beat his opponent. The remark is about politics, and it assumes that listeners knew the game. {3}',
          'Philosophers were less impressed. Confucius allows only that playing is better than doing nothing with a full stomach. Mencius calls Go a minor art, then uses it to make a serious point: of two pupils of the best player in the land, one concentrates and the other daydreams about shooting a swan, and only the first learns. {3}',
        ],
      },
      {
        heading: 'Under the Han',
        paras: [
          'By the Han dynasty (206 BC to AD 220) the name weiqi had come into common use, and writers had begun to discuss strategy. Huan Tan, who died in AD 28, advised that the best plan was to spread one’s stones wide and surround the opponent. The historian Ban Gu described the square board as standing for the laws of the earth, and the poet Ma Rong wrote a rhapsody that begins by occupying the four corners. {2,4}',
        ],
        pros: 'Huan Tan ranks three approaches: enclosing on a grand scale, cutting to seek advantage, and last of all clinging to the edges and corners. {4}',
      },
      {
        heading: 'The size of the board',
        games: games('sunce-196'),
        paras: [
          'Early boards were not always the modern one. A stone board of 17 by 17 lines survives from before AD 200, and a manual of the third century states that the board has 17 lines, making 289 points. A board of 19 lines excavated at Anyang dates from between 557 and 618, and the two sizes may have been in use side by side for a long time. {4,5,6}',
        ],
        pros: 'Tibetan Go is still played on a 17×17 board. Its survival is one reason some scholars think two forms of the game coexisted, not that one simply replaced the other. {4,6}',
      },
    ],
    reading: [['Peter Shotwell, “Go! More Than a Game” (Tuttle, 2011): the game and its background for new players', 'https://openlibrary.org/works/OL25136418W']],
    sources: [
      ['British Go Association: Go in culture and history', 'https://www.britgo.org/whatisgo/culture-history'],
      ['John Fairbairn, “Legends of the sage kings and divination” (GoBase, 1995)', 'https://gobasearticles.org/fairbairnChina2.php'],
      ['John Fairbairn, “Go in the classics” (GoBase, 1995)', 'https://gobasearticles.org/fairbairnChina4.php'],
      ['John Fairbairn, “Confusion in Han and Wei times” (GoBase, 1995)', 'https://gobasearticles.org/fairbairnChina5.php'],
      ['John Fairbairn, “Go in ancient China” (GoBase, 1995)', 'https://gobasearticles.org/fairbairn.php'],
      ['Andrew West, “The origins of Go” (BabelStone, 2006)', 'https://babelstone.co.uk/Blog/2006/03/origins-of-go.html'],
    ],
  },
  {
    id: 'imperial',
    group: 'China',
    nav: 'Tang to Ming',
    years: '618 to 1644',
    title: 'Legends and classics, Tang to Ming',
    lede: 'Between the 7th and 17th centuries Go gathered the legends and the books that later players in China, Japan and Korea inherited.',
    facts: [
      ['618–907', 'Tang dynasty'],
      ['about 750', 'A silk painting found at Turfan shows a woman playing'],
      ['early 12th century', 'The anthology Wangyou Qingle Ji'],
      ['1347', 'Preface of the Xuanxuan Qijing'],
    ],
    sections: [
      {
        heading: 'The legend of Wang Jixin',
        paras: [
          'The best-known player of the Tang is Wang Jixin. In a collection of strange tales, he lodges for a night with an old woman in the mountains and hears her and her daughter-in-law playing in the dark, calling their moves aloud without a board. The next day she gives him a lesson. When he later tries to return, the house has vanished. {1}',
          'The story travelled. The Japanese poet Sugawara no Michizane, who died in 903, already mentions Wang by name. {1}',
        ],
      },
      {
        heading: 'Go in Tang life',
        games: games('gu-shiyan-850'),
        picture: { file: 'weiqi-emperor.jpg', alt: 'A painting of a man and a woman seated at a Go board while another woman looks on', caption: 'The Tang emperor Xuanzong at weiqi with his consort Yang, as a painter of about the 17th century imagined them.', credit: 'Public domain (CC0), via Wikimedia Commons', from: 'https://commons.wikimedia.org/wiki/File:Emperor_Minghuang_and_Consort_Yang_Playing_Weiqi_1.png' },
        paras: [
          'A silk painting of about 750, excavated at Turfan in Central Asia, shows an elegant woman at the board. The board has 17 lines, evidence that the older size had not yet disappeared. {2}',
        ],
      },
      {
        heading: 'The first great books',
        games: games('song-1094'),
        paras: [
          'The Classic of Go in Thirteen Chapters takes Sun Zi’s Art of War as its model, both in the number of its chapters and in its phrasing. It is preserved in the Wangyou Qingle Ji, an anthology of older texts put together in the early 12th century. Another celebrated collection, the Xuanxuan Qijing, carries a preface dated 1347. {3,4}',
        ],
        pros: 'The Han texts speak of counting vacant points, as Japan does today. China’s present method counts stones as well as territory, and the change may date from around the Yuan and Ming. See [[area counting]] and [[territory counting]]. {2}',
      },
    ],
    sources: [
      ['National Diet Library, Japan: Go in literature', 'https://www.ndl.go.jp/kaleido/e/entry/22/1.html'],
      ['John Fairbairn, “Confusion in Han and Wei times” (GoBase, 1995)', 'https://gobasearticles.org/fairbairnChina5.php'],
      ['John Fairbairn, “Go and war” (GoBase, 1995)', 'https://gobasearticles.org/fairbairnChina3.php'],
      ['John Fairbairn, “Legends of the sage kings and divination” (GoBase, 1995)', 'https://gobasearticles.org/fairbairnChina2.php'],
    ],
  },
  {
    id: 'qing',
    group: 'China',
    nav: 'Qing China',
    years: '1644 to 1911',
    title: 'The masters of Qing China',
    lede: 'Under the Qing dynasty, China’s own style of Go reached its height. Each side began with two stones already on the board, so fighting started at once.',
    facts: [
      ['1644', 'Qing dynasty begins'],
      ['late 17th century', 'Huang Longshi is the leading player'],
      ['1739', 'Fan Xiping and Shi Xiangxia play at Danghu'],
    ],
    sections: [
      {
        heading: 'Huang Longshi',
        games: games('xu-xingyou'),
        paras: [
          'Huang Longshi, born in Taizhou in Jiangsu province, is usually counted the finest player of the early Qing. By the age of ten he reportedly had no rivals nearby. His ten games with Xu Xingyou, in which he gave a [[handicap]] of three stones, became known as the Blood and Tears games for the effort they cost. {1}',
        ],
      },
      {
        heading: 'The games at Danghu',
        paras: [
          'In 1739 Fan Xiping and Shi Xiangxia, both from Haining, were invited to Danghu to play each other. The series is known as the Ten Games of Danghu, although one account says that thirteen were played and eleven survive. This site’s library holds ten of them. They are remembered as the high point of the old style, with relentless fighting from the first move to the last. {1,2}',
        ],
        pros: 'With stones fixed on the diagonals there is little opening in the modern sense, and Japanese corner [[joseki]] rarely arise. The skill on display is in contact fighting and reading. {1}',
        game: {
          record: 'danghu-1739',
          at: 156,
          hook: 'White led for a hundred and fifty moves. How can one stone in a corner undo all of that?',
          action: 'Watch the first game',
        },
      },
    ],
    sources: [
      [
        '“The emergence and rise of masters: Qing dynasty China” (a Go-history researcher’s blog, machine-translated)',
        'https://note.com/curon154/n/n7bb9d563fd0d?hl=en',
      ], ['The game records of the Danghu series, from this site’s game library', null],
    ],
  },
  {
    id: 'neighbours',
    group: 'Korea and Japan',
    nav: 'Early Korea and Japan',
    years: '400s to 1600',
    title: 'Go reaches Korea and Japan',
    lede: 'Go passed from China to Korea, where it is called baduk, and on to Japan, where it is called igo.',
    facts: [
      ['475', 'Fall of the Paekche capital after the affair of the priest To-lim'],
      ['about 735', 'Traditional date for Kibi no Makibi’s return from China'],
      ['about 880', 'Oldest surviving Korean board, at Haein Temple'],
      ['1588', 'The monk Nikkai wins Hideyoshi’s competition'],
    ],
    sections: [
      {
        heading: 'Korea',
        paras: [
          'The oldest Korean story about the game is one of espionage. To-lim, a Buddhist priest of the northern kingdom of Koguryo and a champion player, fled south posing as a fugitive and won the confidence of the king of Paekche, who loved Go. He was an agent. In 475 Koguryo invaded and the Paekche king was killed. {1}',
          'Koreans developed their own form, sunjang [[baduk]], which opens with stones already in place. It remained the usual way of playing until modern times. {2}',
        ],
      },
      {
        heading: 'Japan’s court',
        paras: [
          'Go reached Japan about 1,500 years ago, by way of the Korean peninsula. Tradition credits Kibi no Makibi, an envoy to Tang China, with bringing it home around 735, but the game was probably known earlier. {3,4}',
          'It became a pastime of the imperial family, the aristocracy and the ladies of the court. In The Tale of Genji, written around the year 1000, two women play a game in the chapter called Utsusemi. {3,5}',
        ],
      },
      {
        heading: 'Sansa and the warlords',
        paras: [
          'By the late 16th century the leading player was a Buddhist monk, Nikkai, who taught the three warlords who in turn ruled Japan: Oda Nobunaga, Toyotomi Hideyoshi and Tokugawa Ieyasu. {3}',
          'A famous story says that in 1582, on the night before Nobunaga was killed at the Honnoji temple, a triple [[ko]] arose in a game played before him, and Go players have called triple ko unlucky ever since. It is probably a legend: the game record said to show it is unlikely to contain any such position. {6}',
          'In 1588 Nikkai won a competition organised by Hideyoshi and was granted a stipend. Under the name Sansa he founded the house of Honinbo. {3,7}',
        ],
        game: {
          record: 'sansa',
          hook: 'This is how the man who started the first Go house actually played, four hundred years ago. Which moves would you still play?',
          action: 'See a game of Sansa’s',
          title: 'Sansa at the board',
          line: 'One of the oldest Japanese game records.',
        },
      },
    ],
    reading: [['Arthur Smith, “The Game of Go” (1908): an early English book, free to read online', 'https://www.gutenberg.org/ebooks/66632']],
    sources: [
      ['John Fairbairn, “Go in ancient Korea” (GoBase, 1995)', 'https://gobasearticles.org/fairbairnKorea.php'],
      ['European Go Federation: history of baduk in Korea', 'https://www.eurogofed.org/index.html?id=441'],
      ['International Go Federation: history of Go', 'https://intergofed.org/history-of-go/'],
      ['Arthur Smith, “The Game of Go” (1908)', 'https://www.gutenberg.org/cache/epub/66632/pg66632-images.html'],
      ['National Diet Library, Japan: Go in literature', 'https://www.ndl.go.jp/kaleido/e/entry/22/1.html'],
      ['National Diet Library, Japan: learning Go', 'https://www.ndl.go.jp/kaleido/e/entry/22/3.html'],
      ['John Power, “Invincible: The Games of Shusaku” (Kiseido)', null],
    ],
  },
  {
    id: 'houses',
    group: 'Japan under the shoguns',
    nav: 'The four houses',
    years: '1603 to 1800',
    title: 'Go as a profession',
    lede: 'For two and a half centuries the Japanese government paid the heads of four families to play Go. The system produced the strongest players the game had yet seen.',
    facts: [
      ['1603', 'Sansa is made godokoro'],
      ['1612', 'Stipends granted to the leading players'],
      ['1667', 'Castle games held regularly at Edo from about this year'],
      ['1677', 'Dosaku becomes the fourth Honinbo'],
      ['1678', 'Dosaku is appointed Meijin godokoro'],
    ],
    sections: [
      {
        heading: 'Four houses',
        picture: { file: '1964.260_web.jpg', alt: 'A square porcelain dish painted with two men over a game board', caption: 'Two men playing Go on a Japanese porcelain dish of the Edo period, made in the 1700s for export.', credit: 'Cleveland Museum of Art, CC0', from: 'https://clevelandart.org/art/1964.260' },
        paras: [
          'Tokugawa Ieyasu, the first Tokugawa shogun, made Sansa [[godokoro]], minister of Go, in 1603. In 1612 stipends were awarded to the strongest players, and later extended to their heirs. From this grew four schools: Honinbo, Inoue, Yasui and Hayashi. {1,2}',
          'Each house trained gifted children and named one of them its heir. Their rivalry over the next 250 years raised the standard of play enormously. {1}',
        ],
      },
      {
        heading: 'Grades and castle games',
        games: games('castle-1626'),
        paras: [
          'Players were ranked in nine grades, or [[dan]]. The highest, [[Meijin]], could be held by only one person at a time, and went only to a player who clearly outclassed all others. Under the shoguns only eight people held the office of Meijin godokoro. {1,2}',
          'Each year representatives of the houses played before the shogun. These [[castle games|castle game]] were held regularly at Edo Castle from about 1667, after the houses were required to move there from Kyoto, and a house’s standing rode on the results. {3}',
        ],
        pros: 'Grades fixed the handicap. A difference of one grade meant the weaker player usually took Black; wider gaps meant Black in every game, and then stones. Promotion was a matter of results against graded opponents, and the houses fought over it. {2}',
        find: [['Castle games in the library', { event: 'Castle' }]],
      },
      {
        heading: 'Dosaku',
        games: games('dosaku-1668'),
        paras: [
          'Dosaku became the fourth Honinbo in 1677 and was appointed Meijin godokoro the following year. He is often called the saint of Go, and made the most important advances in theory of his age. {1,4}',
          'Of his castle games, he is said to have won 14 of 16. One of the two he lost was by a single point, giving a two-stone handicap to Yasui Shunchi, and it is often called his masterpiece. {4,5}',
        ],
        pros: 'Dosaku is credited with developing [[tewari]] analysis and with using the pincer as an instrument of the opening. {5}',
        game: {
          record: 'dosaku-1684',
          at: 214,
          hook: 'He gave his opponent two stones and lost by a single point. Why would the strongest player alive be remembered for a loss?',
          action: 'Play through it',
        },
        find: [['All of Dosaku’s games', { player: 'Dosaku' }]],
      },
    ],
    reading: [['John Power, “Invincible: The Games of Shusaku” (Kiseido, 1996): Shusaku’s life and games, with much on the four houses', 'https://openlibrary.org/works/OL17778535W']],
    sources: [
      ['British Go Association: a brief history', 'https://www.britgo.org/intro/history'],
      ['John Power, “Invincible: The Games of Shusaku” (Kiseido)', null],
      ['Masukawa Koichi, “Go and shogi players at Edo Castle” (GoBase)', 'https://gobasearticles.org/miscEdoEra.php'],
      ['Records of Honinbo Dosaku (CWI Go game collection)', 'https://homepages.cwi.nl/~aeb/go/games/games/Dosaku/'],
      ['Go Magic: Dosaku, the Go saint', 'https://gomagic.org/dosaku-the-go-saint/'],
    ],
  },
  {
    id: 'quarrels',
    group: 'Japan under the shoguns',
    nav: 'Schemes and ghosts',
    years: '1800 to 1868',
    title: 'The golden age and its quarrels',
    lede: 'The last generations before the fall of the shogun produced brilliant Go and bitter struggles for the title of Meijin.',
    facts: [
      ['1827', 'Jowa becomes the 12th Honinbo'],
      ['1831', 'Jowa is made Meijin godokoro'],
      ['1835', 'Jowa defeats Akaboshi Intetsu'],
      ['1839', 'Jowa is made to retire'],
      ['1846', 'Shusaku plays the “ear-reddening” game'],
    ],
    sections: [
      {
        heading: 'Jowa takes the office',
        games: games('jowa-1820'),
        paras: [
          'Honinbo Jowa and Inoue Gennan Inseki both sought the post of Meijin godokoro. Jowa obtained it in 1831 by manoeuvring, without a deciding match against Gennan, and the Inoue house did not accept the result. Later storytellers painted the intrigue in lurid colours, and the Nihon Ki-in cautions that some of those accounts are literary inventions. {1,2}',
        ],
      },
      {
        heading: 'The blood-vomiting game',
        paras: [
          'In August 1835, at a Go party, Gennan sent his pupil Akaboshi Intetsu to play Jowa. The game ran over four sessions. Jowa won with the help of three celebrated moves, which folklore says were revealed to him in a dream. Akaboshi, who had a chest illness, collapsed coughing blood and died not long afterwards. {1,3}',
        ],
        pros: 'The computer program KataGo does not rate the first of the three “ghost moves” as highly as tradition does, though it still calls it practical resistance. {1}',
        game: {
          record: 'blood-vomiting',
          at: 68,
          hook: 'A young man sits down to ruin the Meijin, and nearly does it. What did Jowa see that nobody else in the room saw?',
          action: 'Find the ghost moves',
        },
        find: [['The game in the library', { player: 'Akaboshi', opponent: 'Jowa', since: '1835', until: '1835' }]],
      },
      {
        heading: 'Jowa’s fall and Shuwa’s wait',
        picture: { file: 'kuniyoshi-go.jpg', alt: 'A woodblock print of a warrior sitting beside a Go board, his sword in front of him', caption: 'Go in the popular imagination: a warrior beside a Go board, in an 1845 woodblock print by Utagawa Kuniyoshi.', credit: 'Public domain, via Wikimedia Commons', from: 'https://commons.wikimedia.org/wiki/File:Go-Kuniyoshi.jpg' },
        paras: [
          'In 1838 a former ally, Hayashi Gembi, revealed how Jowa had schemed for the office, and the following year Jowa was made to retire. Gennan still did not get it: Shuwa of the Honinbo house beat him in 1840, and again in a castle game in 1842. Shuwa’s own hopes ended with a castle game lost to Matsumoto Inseki, head of the Inoue house, in 1861. {3}',
        ],
      },
      {
        heading: 'A boy from Innoshima',
        games: games('shuwa-1846'),
        paras: [
          'The same years produced Shusaku, born in 1829, who won all 19 of the castle games he played. His game of 1846 against Gennan, when he was seventeen, became famous for one move: a bystander is said to have known Gennan was in trouble because his ears turned red. {4,5}',
        ],
        find: [['All of Shuwa’s games', { player: 'Shuwa' }]],
      },
    ],
    reading: [['John Power, “Invincible: The Games of Shusaku” (Kiseido, 1996): Shusaku’s life and games, with much on the four houses', 'https://openlibrary.org/works/OL17778535W']],
    sources: [
      ['Read19: Jowa’s blood-vomiting game', 'https://read19.com/en/guides/jowa-blood-vomiting'],
      ['Records of Honinbo Jowa (CWI Go game collection)', 'https://homepages.cwi.nl/~aeb/go/games/games/ancient/Honinbo_Jowa/'],
      ['John Power, “Invincible: The Games of Shusaku” (Kiseido)', null],
      ['Records of Honinbo Shusaku (CWI Go game collection)', 'https://homepages.cwi.nl/~aeb/go/games/games/Shusaku/'],
      ['Read19: the ear-reddening move', 'https://read19.com/en/guides/shusaku-ear-reddening'],
    ],
  },
  {
    id: 'shusaku',
    group: 'Japan under the shoguns',
    nav: 'Shusaku',
    years: '1829 to 1862',
    title: 'Honinbo Shusaku',
    lede: 'His life, matches, opponents and surviving games.',
  },
  {
    id: 'meiji',
    group: 'The modern game',
    nav: 'After the shogun',
    years: '1868 to 1941',
    title: 'Go without a patron',
    lede: 'The fall of the shogunate in 1868 ended the players’ stipends. Over the next seventy years Go found new supporters in clubs, newspapers and a national association.',
    facts: [
      ['1868', 'The shogunate falls'],
      ['1879', 'The Hoensha is founded'],
      ['1924', 'The Nihon Ki-in is founded'],
      ['1938', 'Shusai plays his retirement game'],
      ['1941', 'First winner of the Honinbo title'],
    ],
    sections: [
      {
        heading: 'The end of the stipends',
        paras: [
          'With the Meiji Restoration the four houses lost their income, and professional Go was thrown into disarray as the country turned towards Western things. {1}',
        ],
      },
      {
        heading: 'The Hoensha',
        games: games('hoensha-1879'),
        paras: [
          'In 1879 Murase Shuho and Nakagawa Kamesaburo, both pupils of Honinbo Shuwa, founded a study society called the Hoensha. It ranked players on merit in place of the old system and published a magazine of game records, the Igo Shinpo. Shuho at last became Honinbo in 1886, and died the same year. {2}',
        ],
        game: {
          record: 'shuho-1886',
          hook: 'The great outsider and the old house make peace at last. What did Shuho’s Go look like in the year he finally won the name?',
          action: 'See Shuho play',
          title: 'Shuho in 1886',
          line: 'The year Shuho became Honinbo.',
        },
      },
      {
        heading: 'Newspapers and the Nihon Ki-in',
        paras: [
          'Newspapers became the new patrons. The Kobe Shimbun began a Go column in 1898, and by the end of the Meiji period (1912) game records appeared regularly in local and leading daily papers. In 1924 the rival organisations combined to form the Nihon Ki-in, the Japan Go Association, which is still the main professional body. {2,4}',
        ],
      },
      {
        heading: 'A name becomes a title',
        picture: { file: 'shusai-shuei-karigane.jpg', alt: 'A black and white photograph of three men in kimono around a Go board', caption: 'Left to right: Shusai, the Honinbo Shuei and Karigane Junichi.', credit: 'Public domain, via Wikimedia Commons', from: 'https://commons.wikimedia.org/wiki/File:Honinbo_Shusai,_Honinbo_Shuei,_Karigane_Junichi.jpg' },
        paras: [
          'Shusai, the 21st and last hereditary Honinbo, handed the name to the Nihon Ki-in so that it could be won in open competition. The first title match ended in 1941. {2,3}',
          'His farewell game, against Kitani Minoru, ran from 26 June to 4 December 1938, with a long break while Shusai was ill. Kitani won by five points. The reporter covering it, Kawabata Yasunari, later made it into the novel The Master of Go. {2,5}',
        ],
        pros: 'Kitani insisted on sealed moves: the player to move at an adjournment had to write the next move down before leaving. Until then the senior player could stop on his turn and study the position at leisure. {5,6}',
        game: {
          record: 'retirement-1938',
          hook: 'An old master’s last game, spread over six months while a future Nobel laureate sat watching. Where does it slip away?',
          action: 'Replay the farewell',
          title: 'The retirement game',
          line: 'Shusai against Kitani Minoru, 1938.',
        },
      },
    ],
    reading: [['Kawabata Yasunari, “The Master of Go”: the novel drawn from Shusai’s retirement game', 'https://openlibrary.org/works/OL29311208W'], ['Arthur Smith, “The Game of Go” (1908): an early English book, free to read online', 'https://www.gutenberg.org/ebooks/66632']],
    sources: [
      ['British Go Association: a brief history', 'https://www.britgo.org/intro/history'],
      ['National Diet Library, Japan: the system of Go', 'https://www.ndl.go.jp/kaleido/e/entry/22/2.html'],
      ['Nihon Ki-in: Honinbo title winners', 'https://archive.nihonkiin.or.jp/match/honinbo/index-e.html'],
      ['International Go Federation: history of Go', 'https://intergofed.org/history-of-go/'],
      ['Read19: Shusai’s retirement game', 'https://read19.com/en/guides/shusai-retirement-sealed-move'],
      ['Go Magic: Kitani against Shusai', 'https://gomagic.org/secrets-of-the-master-of-go-kawabata-shusai-kitani/'],
    ],
  },
  {
    id: 'seigen',
    group: 'The modern game',
    nav: 'Go Seigen',
    years: '1914 to 2014',
    title: 'Go Seigen',
    lede: 'Go Seigen, born in China, moved to Japan as a boy and became the outstanding player of the mid-20th century.',
    facts: [
      ['1914', 'Born in Fuzhou'],
      ['1928', 'Moves to Japan'],
      ['1933', 'New opening; plays Shusai'],
      ['1939–56', 'Dominates the ten-game matches'],
      ['1961', 'Injured in a motorcycle accident'],
      ['2014', 'Dies in Japan, aged 100'],
    ],
    sections: [
      {
        heading: 'From Fuzhou to Tokyo',
        paras: [
          'Go Seigen was born on 12 June 1914. A prodigy, he moved to Japan in 1928 at the invitation of Baron Okura Kihachiro and the politician Inukai Tsuyoshi, studied under Segoe Kensaku, and was admitted as a professional in 1929. {1,2}',
        ],
      },
      {
        heading: 'The new opening',
        games: games('seigen-kitani-1933'),
        paras: [
          'In 1933 Go and his friend Kitani Minoru changed the way games began. Their [[shin fuseki]], or “new opening”, placed stones on [[hoshi]] points and towards the centre, giving up the security of the corners for speed and influence. {1}',
        ],
        find: [['All of Go Seigen’s games', { player: 'Go Seigen' }]],
      },
      {
        heading: 'The game against Shusai',
        picture: { file: 'shusai.jpg', alt: 'A black and white portrait photograph of Honinbo Shusai in formal kimono', caption: 'Honinbo Shusai, Go Seigen’s opponent in 1933, in an undated photograph.', credit: 'Public domain, via Wikimedia Commons', from: 'https://commons.wikimedia.org/wiki/File:Honinbo_Shusai.jpg' },
        paras: [
          'That October, aged 19, Go took Black against Shusai. His first three moves went to the [[3-3]] point, a star point and the exact centre, an opening that scandalised traditionalists. The newspapers presented the game as a contest between China and Japan, and the windows of Go’s house were smashed. {3,4}',
          'The game lasted until January 1934. As the senior player, Shusai could adjourn whenever he chose, and he studied the position with his pupils in the breaks. He won by two points after a brilliant move, White 160. Years later Go’s teacher Segoe let slip that the move was the work of Shusai’s pupil Maeda Nobuaki, causing an uproar. {3,4}',
        ],
        game: {
          record: 'go-seigen-shusai-1933',
          at: 160,
          hook: 'A teenager opens in the centre against the Meijin. Three months later one white move settles it. Whose move was it really?',
          action: 'See move 160',
        },
      },
      {
        heading: 'The ten-game matches',
        games: games('jubango-1939'),
        paras: [
          'From 1939 to 1956 Go played [[jubango]], ten-game matches, against the leading players in Japan, and lost only one of them. A player who fell four wins behind had to go on at a handicap, a public humiliation. The most celebrated match, against Kitani at Kamakura, ended 6–4 in Go’s favour. {2}',
          'A motorcycle accident in 1961 effectively ended his career at the top. He died on 30 November 2014. {1,2}',
        ],
      },
    ],
    reading: [['Kawabata Yasunari, “The Master of Go”: the novel drawn from Shusai’s retirement game', 'https://openlibrary.org/works/OL29311208W']],
    sources: [
      ['European Go Federation: obituary of Go Seigen', 'https://www.eurogofed.org/history/goseigen.htm'],
      ['Daily Goban: Go Seigen', 'https://www.dailygoban.com/players/go-seigen/'],
      ['Pieter Mioch, interview with Go Seigen, part II (trans. John Fairbairn)', 'https://gobasearticles.org/miochGoSeigen-II.php'],
      ['Read19: Go Seigen and the new opening', 'https://read19.com/en/guides/go-seigen-new-fuseki'],
    ],
  },
  {
    id: 'war',
    group: 'The modern game',
    nav: 'The atomic bomb game',
    years: '1945',
    title: 'The atomic bomb game',
    lede: 'On 6 August 1945, two of Japan’s strongest players were replaying a title game outside Hiroshima when the atomic bomb exploded.',
    facts: [
      ['Match', 'Third Honinbo title, game two'],
      ['Players', 'Iwamoto Kaoru (Black), Hashimoto Utaro (White)'],
      ['Dates', '4–6 August 1945'],
      ['Result', 'White won by five points'],
    ],
    sections: [
      {
        heading: 'A match in wartime',
        paras: [
          'Hashimoto Utaro held the Honinbo title and Iwamoto Kaoru was the challenger. Police warned against playing in central Hiroshima, so the second game was moved to a house in the suburb of Itsukaichi, about ten kilometres out. {1,2}',
        ],
      },
      {
        heading: 'The blast',
        paras: [
          'On the morning of 6 August the players set up the adjourned position again, up to White’s move 106. At 8.15 the shock wave reached them, breaking the windows and scattering the room. They put it in order and resumed later that morning. Hashimoto won by five points that afternoon. {1,3}',
          'The title match finished level at three games each. Iwamoto took the title in a playoff the following year. {2}',
        ],
        game: {
          record: 'atomic-1945',
          hook: 'A bomb has just shaken the building apart around them. They set the position up again. What did they play next?',
          action: 'Open the game',
          title: 'The atomic bomb game',
          line: 'Iwamoto Kaoru against Hashimoto Utaro, 1945.',
        },
      },
    ],
    sources: [
      ['Seattle Go Center: the atom bomb game', 'https://www.seattlego.org/2015/08/06/the-atom-bomb-game/'],
      ['Third Honinbo title, 1945 (CWI Go game collection)', 'https://homepages.cwi.nl/~aeb/go/games/games/Honinbo/03/index.html'],
      ['Read19: the atomic bomb game', 'https://read19.com/en/guides/atomic-bomb-game'],
    ],
  },
  {
    id: 'titles',
    group: 'The modern game',
    nav: 'Japan’s title era',
    years: '1950s to 1990s',
    title: 'Japan’s title era',
    lede: 'After the war, newspaper sponsorship multiplied the professional titles, and Japan was the centre of world Go.',
    facts: [
      ['1955', 'Komi of 5.5 points first adopted, by the Oza'],
      ['1962', 'First Meijin title tournament'],
      ['1965', 'Rin Kaiho wins the Meijin at 23'],
      ['1983', 'Cho Chikun beats Fujisawa for the Kisei'],
      ['1987', 'Cho has held all seven major titles'],
    ],
    sections: [
      {
        heading: 'Sakata, Fujisawa and Rin',
        games: games('sakata-rin-1965'),
        paras: [
          'Fujisawa Shuko won the first Meijin tournament in 1962. The next year the title passed to Sakata Eio, famed for his razor-sharp [[tesuji]], who already held the Honinbo. In 1965 Rin Kaiho, born in Shanghai and a pupil of Go Seigen, took the Meijin from Sakata at the age of 23. {1,2,3}',
        ],
        find: [['Sakata’s games', { player: 'Sakata Eio' }]],
      },
      {
        heading: 'The great comeback',
        games: games('fujisawa-cho-1983'),
        paras: [
          'Fujisawa later made the Kisei title his own, winning it six years running from 1977. In 1983 he needed one more win for a seventh, leading Cho Chikun by three games to none. Cho won four in a row, the last by a point and a half, and became the first player to hold the Kisei, Meijin and Honinbo at once. {4,5,6}',
        ],
      },
      {
        heading: 'Kitani’s pupils and their styles',
        games: games('takemiya-1988'),
        paras: [
          'Cho, born in Busan, had come to Japan as a child to study with Kitani Minoru. He won ten Honinbo titles in a row from 1989. Takemiya Masaki became hugely popular for building vast [[moyo]] across the centre, and Kobayashi Koichi won the Meijin seven years running from 1988. {5,7,8}',
        ],
        pros: '[[Komi|komi]] rose slowly. The Oza moved to 5.5 points in 1955. Japan adopted 6.5 in 2002, after a survey of about 15,000 games found that Black was still winning 51.86% of them. {9}',
        find: [['Takemiya’s games', { player: 'Takemiya' }], ['Cho Chikun’s games', { player: 'Cho Chikun' }]],
      },
    ],
    reading: [['Iwamoto Kaoru, “The 1971 Honinbo Tournament”: a title season in commented games', 'https://openlibrary.org/works/OL6915572W']],
    sources: [
      ['The old (Yomiuri) Meijin title (CWI Go game collection)', 'https://homepages.cwi.nl/~aeb/go/games/games/OMeijin/'],
      ['Nihon Ki-in: Honinbo title winners', 'https://archive.nihonkiin.or.jp/match/honinbo/index-e.html'],
      ['Daily Goban: Rin Kaiho', 'https://www.dailygoban.com/players/rin-kaiho/'],
      ['Daily Goban: Fujisawa Shuko', 'https://www.dailygoban.com/players/fujisawa-shuko/'],
      ['Daily Goban: Cho Chikun', 'https://www.dailygoban.com/players/cho-chikun/'],
      ['Read19: Cho Chikun’s Kisei comeback', 'https://read19.com/en/guides/cho-chikun-kisei-comeback'],
      ['Pieter Mioch, interview with Go Seigen, part III', 'https://gobasearticles.org/miochGoSeigen-III.php'],
      ['Nihon Ki-in: Meijin title winners', 'https://archive.nihonkiin.or.jp/match/meijin/index-e.html'],
      ['Nihon Ki-in: Japan adopts 6.5-point komi', 'https://www.nihonkiin.or.jp/english/topics/02/topics2002_10.htm'],
    ],
  },
  {
    id: 'rivals',
    group: 'The modern game',
    nav: 'China and Korea rise',
    years: '1945 to today',
    title: 'China and Korea take the lead',
    lede: 'From the 1980s the strongest players increasingly came from China and South Korea.',
    facts: [
      ['1945', 'Cho Namchul opens a Go club in Seoul'],
      ['1985', 'Nie Weiping leads China past Japan'],
      ['1989', 'Cho Hunhyun wins the first Ing Cup'],
      ['2000', 'Rui Naiwei wins Korea’s Guksu'],
      ['2014', 'Lee Sedol beats Gu Li 6–2'],
    ],
    sections: [
      {
        heading: 'China returns',
        paras: [
          'Chen Zude was the first modern Chinese player to beat a Japanese 9 dan in an even game. The Cultural Revolution then halted organised Go, and in 1969 the young Nie Weiping was sent to work on a farm in the north-east. {1,2}',
          'In the first China–Japan team match, each winner stayed on to face the next opponent. Nie beat Kobayashi Koichi and Kato Masao, and in Beijing in November 1985, with the sides level at seven wins each, defeated Fujisawa by 3½ points. His winning run in these matches reached eleven games and made him a national hero. {2,3}',
        ],
        game: {
          record: 'nie-1985',
          hook: 'China’s last man against Japan’s captain, one game to decide the match. What does a board feel like with a country watching?',
          action: 'See Nie win',
          title: 'Nie against Fujisawa',
          line: 'The deciding game of the team match, 1985.',
        },
      },
      {
        heading: 'Korea breaks through',
        games: games('cho-namchul-1941'),
        paras: [
          'Cho Namchul went to Japan to study in 1937, and in November 1945 opened Korea’s first modern Go club, the start of organised professional play there. {4}',
          'Korea’s first world champion was Cho Hunhyun. In 1989 he was the only Korean in the first Ing Cup. From 2–1 down in the final against Nie he won the last two games, and returned to the first car parade ever given to a Korean Go player. {5,6}',
        ],
        game: {
          record: 'ing-cup-1989',
          at: 130,
          hook: 'Korea sent one man. He was level at two games each with China’s hero. What happened in the fifth?',
          action: 'Watch the decider',
        },
      },
      {
        heading: 'A new generation',
        games: games('lee-changho-1993', 'rui-cho-2000', 'gu-lee-2014'),
        paras: [
          'In 1984 Cho had taken in a boy, Lee Changho, as his pupil. Calm and uncannily exact, Lee went on to win 17 major world titles, a record. {7}',
          'Rui Naiwei of Shanghai became the first woman to reach 9 [[dan]] in 1988. Playing in Korea in 2000, she beat Lee Changho and then Cho Hunhyun to win the Guksu, becoming the first woman to take a title open to men and women. {8,9}',
          'Lee Sedol, a ferocious and inventive fighter, led the next generation, and in 2014 beat China’s Gu Li 6–2 in a ten-game match. At the end of 2026 the top of the world ratings belonged to Shin Jinseo of South Korea. {10,11}',
        ],
        find: [
          ['Lee Changho’s games', { player: 'Lee Changho' }],
          ['Rui Naiwei’s games', { player: 'Rui Naiwei' }],
          ['Lee Sedol’s games', { player: 'Lee Sedol' }],
        ],
      },
    ],
    reading: [['Hong Sung-Hwa, “First Kyu” (1999): a novel about trying to turn professional in Korea', 'https://openlibrary.org/works/OL8802129W']],
    sources: [
      ['European Go Federation: Chen Zude', 'https://www.eurogofed.org/history/chenzude.htm'],
      ['Daily Goban: Nie Weiping', 'https://www.dailygoban.com/players/nie-weiping/'],
      ['Read19: Nie Weiping and the first China–Japan team match', 'https://read19.com/en/guides/nie-weiping-super-go-final'],
      ['European Go Federation: history of baduk in Korea', 'https://www.eurogofed.org/index.html?id=441'],
      ['Read19: the first Ing Cup final', 'https://read19.com/en/guides/first-ing-cup-final'],
      ['Asiae: Cho Hunhyun’s homecoming', 'https://view.asiae.co.kr/en/article/2023091209490321258'],
      ['Daily Goban: Lee Changho', 'https://www.dailygoban.com/players/lee-changho/'],
      ['Daily Goban: Rui Naiwei', 'https://www.dailygoban.com/players/rui-naiwei/'],
      ['Read19: Rui Naiwei’s Guksu', 'https://read19.com/en/guides/rui-naiwei-kuksu'],
      ['Daily Goban: Lee Sedol', 'https://www.dailygoban.com/players/lee-sedol/'],
      ['Daily Goban: Shin Jinseo', 'https://www.dailygoban.com/players/shin-jinseo/'],
    ],
  },
  {
    id: 'west',
    group: 'Beyond East Asia',
    nav: 'Go in the West',
    years: '1877 to today',
    title: 'Go in the West',
    lede: 'Go was slow to reach Europe and America, arriving in the late 19th century through travellers, scholars and chess players.',
    facts: [
      ['1877', 'Herbert Giles describes the game in English'],
      ['1880', 'Oskar Korschelt publishes on Go in German'],
      ['about 1905', 'Edward Lasker takes up the game'],
      ['1957', 'First European Go Congress'],
    ],
    sections: [
      {
        heading: 'From Tokyo to Europe',
        picture: { file: 'korschelt.jpg', alt: 'A portrait of Oskar Korschelt', caption: 'Oskar Korschelt (1853–1940), whose writing brought Go to German readers.', credit: 'Public domain, via Wikimedia Commons', from: 'https://commons.wikimedia.org/wiki/File:Oscar_Korschelt.jpg' },
        paras: [
          'The British scholar and diplomat Herbert Giles published an account of the game in 1877, but it attracted few readers. The real start came from Oskar Korschelt, a young German lecturer in Tokyo, who published a detailed essay in 1880. A book followed, and some play began in Germany and the lands that became Yugoslavia. {1,2}',
        ],
      },
      {
        heading: 'Lasker and the first clubs',
        paras: [
          'Edward Lasker, a chess player, took up the game around 1905 after reading Korschelt and finding a newspaper that a Japanese customer had left in a café. With the world chess champion Emanuel Lasker he formed a small circle that studied under a Japanese student. He later helped to found the American Go Association. The first European Go Congress was held in 1957. {1}',
        ],
      },
      {
        heading: 'A comic and the internet',
        paras: [
          'For a later generation the way in was a Japanese comic. Hikaru no Go, by Hotta Yumi and Obata Takeshi, follows a boy who shares his mind with the spirit of an ancient master. It set off a wave of interest among the young. {2,3}',
        ],
      },
    ],
    reading: [['Arthur Smith, “The Game of Go” (1908): an early English book, free to read online', 'https://www.gutenberg.org/ebooks/66632'], ['Scott Boorman, “The Protracted Game” (Oxford University Press, 1969): reads Mao’s strategy through weiqi', 'https://openlibrary.org/works/OL6574872W']],
    sources: [
      ['“Beginnings of Go in Austria and central Europe”', 'https://pokspace.goverband.at/essays/beginnings.htm'],
      ['British Go Association: a brief history', 'https://www.britgo.org/intro/history'],
      ['VIZ Media: Hikaru no Go', 'https://www.viz.com/hikaru-no-go'],
    ],
  },
  {
    id: 'ai',
    group: 'Beyond East Asia',
    nav: 'People and machines',
    years: '1968 to today',
    title: 'Computers and Go',
    lede: 'Go resisted computers long after chess. That changed in 2016, when a program beat one of the world’s best players.',
    facts: [
      ['1968', 'Probably the first Go program, by Albert Zobrist'],
      ['1997', 'Deep Blue beats the world chess champion'],
      ['2006', 'Monte Carlo tree search is described'],
      ['2016', 'AlphaGo beats Lee Sedol 4–1'],
      ['2017', 'AlphaGo Zero learns from self-play alone'],
    ],
    sections: [
      {
        heading: 'Why Go was hard',
        paras: [
          'The board is too large to search every line, and it is difficult to judge who is ahead. In 1998, eight years before the breakthrough in method and a year after IBM’s Deep Blue had beaten the world chess champion, very strong players could still give Go programs 25 stones or more. Monte Carlo tree search, which judges moves by playing many games out, was the first great leap. {1,2}',
        ],
      },
      {
        heading: 'AlphaGo',
        games: games('fan-hui-2015'),
        paras: [
          'In October 2015 DeepMind’s AlphaGo beat the European champion, Fan Hui, five games to none. In March 2016 it played Lee Sedol in Seoul. In the second game it made a move, a shoulder hit on the fifth line, that DeepMind estimated a human would choose one time in ten thousand. It won the match four games to one. {3,4}',
        ],
        game: {
          record: 'move-37',
          at: 37,
          hook: 'A move almost no human would have played. Why does move 37 still get talked about?',
          action: 'See move 37',
          title: 'Move 37',
          line: 'AlphaGo against Lee Sedol, game 2, 2016.',
        },
      },
      {
        heading: 'The one Lee won',
        paras: ['Three games down, Lee found a wedge in the centre that the program handled badly. DeepMind calls this move 78 “God’s Touch”. {3}'],
        game: {
          record: 'alphago-lee-4',
          at: 78,
          hook: 'Three games down, one man against the machine. Where do you find a move it has not thought of?',
          action: 'Play move 78',
        },
      },
      {
        heading: 'After AlphaGo',
        games: games('ke-jie-2017', 'alphago-self', 'shin-2023'),
        paras: [
          'In 2017 AlphaGo beat Ke Jie, then the top-ranked player, three games to none. That year AlphaGo Zero, which had learned only by playing against itself, beat the version that had faced Lee by 100 games to none. Lee retired in 2019. {5,6}',
          'Open programs followed, among them KataGo, and anyone can now have a game reviewed by something far stronger than any person. An early invasion at the 3-3 point, once thought bad, became professional practice. The programs are not perfect: researchers have built opponents that beat KataGo by luring it into serious blunders. {7,8,9}',
        ],
        pros: 'KataGo differs from AlphaGo Zero in estimating the score as well as the chance of winning, and in handling different komi, handicaps and board sizes. This site’s own engine learns by the same idea of self-play, on a much smaller scale. {8}',
      },
    ],
    sources: [
      ['British Go Association: Go-playing programs', 'https://www.britgo.org/node/5338'],
      ['IBM: the games that helped AI evolve', 'https://www.ibm.com/history/early-games'],
      ['Google DeepMind: AlphaGo', 'https://deepmind.google/research/projects/alphago'],
      ['Read19: AlphaGo’s move 37', 'https://read19.com/en/guides/alphago-move-37'],
      ['Google DeepMind: AlphaGo Zero', 'https://deepmind.google/blog/alphago-zero-starting-from-scratch/'],
      ['Daily Goban: Lee Sedol', 'https://www.dailygoban.com/players/lee-sedol/'],
      ['Google DeepMind: what AlphaGo changed', 'https://deepmind.google/blog/innovations-alphago/'],
      ['KataGo on GitHub', 'https://github.com/lightvector/KataGo'],
      ['Wang and others, “Adversarial policies beat superhuman Go AIs”', 'https://arxiv.org/abs/2211.00241'],
    ],
  },
]
