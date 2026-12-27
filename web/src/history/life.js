// Shusaku's life in chapters, in our own words. Facts from John Power,
// "Invincible: The Games of Shusaku" (Kiseido), including its chronology.
import { CHAPTERS } from '../stories.js'

const { telling } = CHAPTERS.find((each) => each.id === 'shusaku')
const told = (...titles) => titles.flatMap((title) => {
  const at = telling.findIndex((each) => each.title === title)
  const carried = telling[at + 1]?.title === '' ? telling[at + 1].text : []
  return [...telling[at].text, ...carried]
})

const SHUSAKU_126 = { record: 'shusaku-126', at: 127, hook: 'The professionals watching thought Gennan was still ahead. A doctor who barely knew the game said Black would win. How could he tell? Gennan’s ears had turned bright red.', action: 'See the move' }
const SHUSAKU_245 = { record: 'shusaku-245', at: 125, hook: 'His first game with the house’s name on it, against a famously fierce opponent. How often was he behind? By KataGo’s count, not once.', action: 'Watch the debut' }
const SHUSAKU_270 = { record: 'shusaku-270', at: 140, hook: 'Players of the day thought Showa was winning this one through the middle. Then, with a single stone, White gave away 8 points.', action: 'Find the slip' }
const SHUSAKU_358 = { record: 'shusaku-358', at: 95, hook: 'Close to 19 points behind, and the perfect castle record looked finished. So how did he win by one?', action: 'See the comeback' }
const SHUSAKU_469 = { record: 'shusaku-469', at: 71, hook: 'Eighteen castle wins behind him and White to play, with no points for going second. Watch where the nineteenth turns his way.', action: 'Watch the last one' }

// A chapter is a run of paragraphs, with a game placed where the story reaches it.
export const LIFE = [
  { from: 1829, to: 1837, years: '1829 to 1837', title: 'A child on an island', blocks: [
    ...told('The child in the cupboard', 'He would not come to the festival'),
    'At six he was playing in front of Lord Asano of Mihara and taking lessons from the abbot Hoshin. At seven he sat down against Ito Showa, the man who would later face him before the shogun. That November, aged eight, he left for Edo to join the Honinbo, the most powerful of the four Go houses.',
  ] },
  { from: 1838, to: 1845, years: '1838 to 1845', title: 'A new name in Edo', blocks: [
    'He had his 1 dan diploma in 1839, from the Meijin, Honinbo Jowa. It was one of Jowa’s last acts in office: the next day he was forced to retire, once it came out how he had taken the title from Gennan Inseki. A year later the boy went home for the first time and was granted a stipend by Lord Asano.',
    'In 1841, back in Edo, he was given the name he is known by, taken from Josaku, the head of the house, and Shuwa, who would follow him. The ranks came quickly: 2 dan that September, 3 dan the next summer, 4 dan in the autumn of 1843. It was then that he began to play, with Black, the arrangement of corner moves still called the Shusaku opening.',
    'On his second journey home, in 1844, he beat Ito Showa in three games out of four at Nagoya.',
  ] },
  { from: 1846, to: 1846, years: '1846', title: 'The ears', portrait: true, blocks: [
    ...told('The man the Honinbo feared', 'A bad first day', 'The ears'),
    SHUSAKU_126,
  ] },
  { from: 1847, to: 1849, years: '1846 to 1849', title: 'Heir to the Honinbo', blocks: [
    ...told('No'),
    'The formalities were completed in the winter of 1848, by which time he was 6 dan. The next autumn he pushed Ota Yuzo, who had been ahead of him since he was a boy, back to even terms.',
    ...told('Locked in for the shogun'),
    SHUSAKU_245,
  ] },
  { from: 1850, to: 1853, years: '1850 to 1853', title: 'Before the shogun', blocks: [
    ...told('The man who had to play him four times', 'Ko after ko'),
    SHUSAKU_270,
    'In 1851 he travelled to Matsuyo to play twenty games with Sekiyama Sendayu, and won them thirteen to seven. Then came the longest contest of his life.',
    ...told('“I can’t say”', 'One point'),
    SHUSAKU_358,
  ] },
  { from: 1854, to: 1861, years: '1854 to 1861', title: 'Unbeaten at the castle', blocks: [
    'His promotion to 7 dan was celebrated with a party in the summer of 1854. The years that followed were broken ones. Earthquakes cut short the castle games of 1854 and called off those of 1855.',
    told('The black ships')[0],
    'Ota Yuzo, his great rival, died at an inn in Echigo in 1856. Yasui Sanchi died in 1858, and Gennan and Sekiyama the year after. In 1857 Shusaku went home for the fourth and last time.',
    'Outside the castle he could be beaten. Ebizawa Kenzo, taking two stones, won a ten-game match by seven to three in 1859, and in 1861 Shuho, a pupil of his own house, outscored him over ten games with Black.',
    ...told('Nineteen'),
    SHUSAKU_469,
  ] },
  { from: 1862, to: 1862, years: '1862', title: 'The nurse', blocks: [
    ...told('The nurse'),
    'A fire at Edo Castle cancelled that year’s ceremony, though its games had already been played. Five years later a memorial stone to him was raised in his home province.',
  ] },
]
