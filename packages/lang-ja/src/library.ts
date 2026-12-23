import type { LibraryFields } from '@manabi/core';
import { toHiragana } from './answer';
import { convertInput } from './convertInput';
import { itemSchemas } from './itemSchemas';

/**
 * FR-075, FR-092: width and case folded, katakana folded to hiragana (so すい finds 水's スイ), and
 * the okurigana dot and affix dash of KANJIDIC2 readings dropped (so たべる finds た.べる).
 */
export const searchKey = (text: string): string =>
  toHiragana(text.normalize('NFKC').toLowerCase()).replace(/[.-]/g, '').trim();

/** FR-263: a dictionary search as typed, and read as romaji (shika is しか, hon is ほん). */
export function searchForms(text: string): string[] {
  // The closing apostrophe ends a final n, which live input leaves open for a vowel.
  const kana = convertInput(`${text.normalize('NFKC').toLowerCase().trim()}'`, 'romaji').replace(
    /'$/,
    '',
  );
  const forms = [searchKey(text)];
  if (forms[0] !== '' && !/[a-z']/.test(kana)) forms.push(searchKey(kana));
  return [...new Set(forms)].filter(Boolean);
}

const NONE: LibraryFields = { terms: [], strokeCount: null, radical: null };

export function libraryFields({ type, data }: { type: string; data: unknown }): LibraryFields {
  const fields = (
    terms: string[],
    strokeCount: number | null = null,
    radical: string | null = null,
  ) => ({
    terms: [...new Set(terms.map(searchKey).filter(Boolean))],
    strokeCount,
    radical,
  });
  if (type === 'kana') {
    const kana = itemSchemas.kana.safeParse(data);
    return kana.success ? fields([kana.data.character, kana.data.romaji]) : NONE;
  }
  if (type === 'kanji') {
    const kanji = itemSchemas.kanji.safeParse(data);
    if (!kanji.success) return NONE;
    const k = kanji.data;
    // KANJIDIC2's classical radical is the first component (packages/importers kanjidic2.ts).
    return fields(
      [k.character, ...k.meanings, ...k.onReadings, ...k.kunReadings],
      k.strokeCount,
      k.components[0] ?? null,
    );
  }
  if (type === 'word') {
    const word = itemSchemas.word.safeParse(data);
    if (!word.success) return NONE;
    const w = word.data;
    return fields([w.written, w.reading, ...w.senses.flatMap((s) => s.meanings)]);
  }
  if (type === 'grammar') {
    const grammar = itemSchemas.grammar.safeParse(data);
    if (!grammar.success) return NONE;
    return fields([grammar.data.pattern, ...(grammar.data.meaning ? [grammar.data.meaning] : [])]);
  }
  return NONE;
}

/**
 * FR-248: common radicals (`libraryFields` stores KANJIDIC2's classical radical in its kanji form,
 * so 海's is 水) with their Japanese names and English meanings.
 * shortcut: the radicals common in N5 to N3 kanji only; add rows when a course's families need more.
 */
const RADICALS: Record<string, [name: string, meaning: string]> = {
  一: ['いち', 'one'],
  人: ['にんべん', 'person'],
  儿: ['ひとあし', 'legs'],
  八: ['はち', 'eight'],
  冖: ['わかんむり', 'cover'],
  冫: ['にすい', 'ice'],
  刀: ['りっとう', 'knife'],
  力: ['ちから', 'power'],
  十: ['じゅう', 'ten'],
  厂: ['がんだれ', 'cliff'],
  又: ['また', 'again'],
  口: ['くちへん', 'mouth'],
  囗: ['くにがまえ', 'enclosure'],
  土: ['つちへん', 'earth'],
  夕: ['ゆうべ', 'evening'],
  大: ['だい', 'big'],
  女: ['おんなへん', 'woman'],
  子: ['こへん', 'child'],
  宀: ['うかんむり', 'roof'],
  寸: ['すん', 'measure'],
  小: ['しょう', 'small'],
  尸: ['しかばね', 'corpse'],
  山: ['やまへん', 'mountain'],
  工: ['たくみへん', 'craft'],
  巾: ['はばへん', 'cloth'],
  广: ['まだれ', 'building'],
  廴: ['えんにょう', 'stretch'],
  弓: ['ゆみへん', 'bow'],
  彡: ['さんづくり', 'hair'],
  彳: ['ぎょうにんべん', 'going'],
  心: ['りっしんべん', 'heart'],
  戈: ['ほこづくり', 'halberd'],
  手: ['てへん', 'hand'],
  攴: ['ぼくづくり', 'strike'],
  文: ['ぶん', 'writing'],
  斤: ['おのづくり', 'axe'],
  方: ['ほうへん', 'direction'],
  日: ['ひへん', 'sun'],
  月: ['つきへん', 'moon'],
  木: ['きへん', 'tree'],
  欠: ['あくび', 'lack'],
  止: ['とめる', 'stop'],
  歹: ['がつへん', 'death'],
  毛: ['け', 'fur'],
  气: ['きがまえ', 'steam'],
  水: ['さんずい', 'water'],
  火: ['ひへん', 'fire'],
  牛: ['うしへん', 'cow'],
  犬: ['けものへん', 'animal'],
  玉: ['おうへん', 'jewel'],
  田: ['たへん', 'rice field'],
  疒: ['やまいだれ', 'sickness'],
  白: ['しろ', 'white'],
  皿: ['さら', 'dish'],
  目: ['めへん', 'eye'],
  石: ['いしへん', 'stone'],
  示: ['しめすへん', 'altar'],
  禾: ['のぎへん', 'grain'],
  穴: ['あなかんむり', 'hole'],
  立: ['たつへん', 'stand'],
  竹: ['たけかんむり', 'bamboo'],
  米: ['こめへん', 'rice'],
  糸: ['いとへん', 'thread'],
  羊: ['ひつじ', 'sheep'],
  老: ['おいかんむり', 'old'],
  耳: ['みみへん', 'ear'],
  肉: ['にくづき', 'meat'],
  舟: ['ふねへん', 'boat'],
  艸: ['くさかんむり', 'grass'],
  虫: ['むしへん', 'insect'],
  衣: ['ころもへん', 'clothing'],
  見: ['みる', 'see'],
  角: ['つのへん', 'horn'],
  言: ['ごんべん', 'words'],
  貝: ['かいへん', 'shell'],
  走: ['そうにょう', 'run'],
  足: ['あしへん', 'foot'],
  車: ['くるまへん', 'vehicle'],
  辵: ['しんにょう', 'road'],
  邑: ['おおざと', 'village'],
  酉: ['とりへん', 'sake jar'],
  金: ['かねへん', 'metal'],
  門: ['もんがまえ', 'gate'],
  阜: ['こざとへん', 'hill'],
  隹: ['ふるとり', 'bird'],
  雨: ['あめかんむり', 'rain'],
  頁: ['おおがい', 'head'],
  食: ['しょくへん', 'food'],
  馬: ['うまへん', 'horse'],
  魚: ['うおへん', 'fish'],
  鳥: ['とり', 'bird'],
};

export function componentInfo(component: string): { name: string; meaning: string } | undefined {
  const row = Object.hasOwn(RADICALS, component) ? RADICALS[component] : undefined;
  return row && { name: row[0], meaning: row[1] };
}
