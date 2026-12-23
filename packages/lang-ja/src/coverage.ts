import type { Tile } from '@manabi/core';
import { wordDataSchema } from './itemSchemas';

// FR-235 (#147): which wanted word a sentence's tile counts as in the coverage check.

// #101: words that sentences write in kanji. Their reading in kana is another word (たまに is not 玉,
// おい！ is not 老い, どうだい is not 台) or part of one (どろぼう, めちゃ), so kana does not count as them.
// From reading the N3 words' links in the Tatoeba import of 2026-12-22.
const KANJI_ONLY = new Set([
  ...[
    '不利',
    '台',
    '玉',
    '老い',
    '毒',
    '誘う',
    '痛む',
    '分ける',
    '癖',
    '使用',
    '恋',
    '便り',
    '従う',
  ],
  ...['場', '幕', '除く', '棒', '泥', '霧', '茶', '便'],
  ...['胃', '濃い', '豆', '腐る', '過ごす', '象'],
  ...['題', '案', '解く', '解ける', '向く'],
  ...['差', '王', '際', '鬼', '愛', '減る'],
  // #102: 足をすくわれた is not 救う, おとりください not 劣る, パパにつかまれ not 捕まる.
  ...['救う', '劣る', '捕まる'],
  // もっともだ is 尤も (natural), かなわない 敵う, 手におえない 負える, めんどっちい 面倒, わりい 悪い.
  ...['最も', '優れる', '叶う', '終える', '面', '割る'],
  // #491: 歩きにくい is not 憎い, たいそう元気 not 体操, 種をまく not 巻く, やきもち not 餅, むせた not 蒸す, こげ茶 not
  // 焦げる, 火をたく not 炊く, メイ not 姪, 声を荒げた not 下駄, and 愛おしい not 惜しい.
  ...['憎い', '体操', '巻く', '餅', '蒸す', '焦げる', '炊く', '剥く', '姪', '下駄', '惜しい'],
  // トムはね not 跳ねる, 一番のり not 糊, カッコいい not 括弧, ようし！ not 要旨, ラン (orchid) not 欄, 声がかれた not 枯れる.
  ...['跳ねる', '糊', '括弧', '要旨', '欄', '枯れる'],
  // #492: トムんち not 散る, イケてる not 照る, テラス (terrace) not 照らす, ヤカン (kettle) not 夜間, 空想にふける not 更ける,
  // しんとする not 芯, ケイコ (a name) not 稽古, and ほっておく not 彫る.
  ...['散る', '照る', '照らす', '夜間', '更ける', '芯', '稽古', '彫る'],
  // 彼女にはやる仕事がある (she has work to do) has no はやる.
  'はやる',
  // #492: 思ってたより (than I thought) not 頼り, そろばん (abacus) not 剃る, ほっておく not 掘る, つまんない not 積む, and
  // つまらぬ (trivial) not 詰まる.
  ...['頼り', '剃る', '掘る', '積む', '詰まる'],
  // #492: うみ (pus) not 有無, あまりいない (not many) not 余る, 目くばせ (wink) not 配る, いいこと尽くめだった not 目立つ,
  // にもかかわらず (despite) not 関わる, and 髪をとく and 髪をとかす (comb) not 溶く and 溶かす.
  ...['有無', '余る', '配る', '目立つ', '関わる', '溶く', '溶かす'],
  // #494: おい！ (hey) not 甥, うみ (pus) not 産む, 空想にふける not 老ける, モモ (peach) not 腿, カビ (mold) not 華美, くらだない
  // not 蔵, ハグ (hug) not 剥ぐ, ひび (crack) not 日々, 攻撃をかわす (dodge) not 交わす, and ようし！ (all right) not 用紙.
  ...['甥', '産む', '老ける', '腿', '華美', '蔵', '剥ぐ', '日々', '交わす', '用紙'],
  // #494: チョウ (butterfly) not 腸, シカ (deer) not 歯科, ごく (very) not 語句, マサル (a name) not 勝る, 見といで not 研ぐ,
  // もたれる (lean) not 垂れる, まっていた (waited) not 舞う, タンパ (Tampa) not 短波, and あせも (heat rash) not 焦る.
  ...['腸', '歯科', '語句', '勝る', '研ぐ', '垂れる', '舞う', '短波', '焦る'],
  // #494: げっぷ (burp) not 月賦, どうしようもない not 仕様, なまり (accent) not 鉛, メモリ (memory) not 目盛り, やだ (no!)
  // not 矢, and ゾウ (elephant) not 像.
  ...['月賦', '仕様', '鉛', '目盛り', '矢', '像'],
  // #495: どうしようもない (it cannot be helped), not 私用.
  ...['私用'],
  // #495: きり (end, limit) not 桐, お (oh) not 尾, さよう(なら) not 作用, やみ (stopping) not 闇, ふう (way, manner)
  // not 封, and とく (to comb) not 説く.
  ...['桐', '尾', '作用', '闇', '封', '説く'],
  // #495: やきもち (jealousy) not 持ち, こっ(から) not 凝る, さい (dice) not 差異, へる (to get
  // hungry) not 経る, and そり (sled) not 反り.
  ...['持ち', '凝る', '差異', '経る', '反り'],
  // #497: 遊びにこい (come!) not 鯉, みぞれ (sleet) not 溝, かんしゃく (temper) not 勺, しんとする (to be silent) not 秦,
  // だらける (to be lazy) not 堕落, あまのじゃく (contrary) not 尼, インフル (flu) not 韻, リン (a name) not 厘, ツボ (sense
  // of humour) not 坪, モモ (thigh) not 桃, and 三日ばしか (measles) not 鹿.
  ...['鯉', '溝', '勺', '秦', '堕落', '尼', '韻', '厘', '坪', '桃', '鹿'],
]);

/**
 * A wanted word's forms: written, read, and the other spellings its item has (ご飯 for 御飯). A
 * KANJI_ONLY word has those with kanji only (流行る for はやる).
 */
export function wantedForms(word: { written: string; reading: string }, data?: unknown): string[] {
  const spellings = wordDataSchema.safeParse(data).data?.spellings ?? [];
  const forms = [word.written, word.reading, ...spellings];
  return [...new Set(KANJI_ONLY.has(word.written) ? forms.filter((f) => KANJI.test(f)) : forms)];
}

// A godan potential verb's last kana before る, and its dictionary ending: 話せる → 話す.
const POTENTIAL: Record<string, string> = {
  え: 'う',
  け: 'く',
  げ: 'ぐ',
  せ: 'す',
  て: 'つ',
  ね: 'ぬ',
  べ: 'ぶ',
  め: 'む',
  れ: 'る',
};

// Owner decision on #147: ichidan verbs that are words of their own, not potentials of the godan
// verb they look like (切れる "run out", not "can cut" 切る).
// shortcut: common pairs only, authors fix rarer ones in the sentence editor; add a pair here
// once authors report fixing it.
const NOT_POTENTIAL = new Set([
  ...['切れる', '売れる', '取れる', '知れる', '折れる', '割れる', '破れる', '入れる'],
  ...['抜ける', '溶ける', '解ける', '焼ける', '欠ける', '砕ける', '裂ける', '開ける', '空ける'],
  ...['明ける', '向ける', '付ける', '届ける', '続ける', '片付ける', '見付ける', '建てる'],
  ...['立てる', '育てる', '揃える', '並べる', '浮かべる', '伝える', '間違える', '痛める'],
  ...['緩める', '休める', '含める', '進める', '沈める', '止める'],
  // From the N3 words (#100): 飽きる, かぶる, 刈る and 家具 are not in these.
  ...['あきれる', 'かぶれる', 'かれる', 'かげる'],
]);

// Words the #446 rules below would take for another one: お前 "you" is not a polite 前, and カエル
// "frog" is not 帰る. From reading every link the rules made in the Tatoeba import of 2026-12-22,
// and again with the N3 words (#100): ジム "gym" is not 事務, and the たん of してたんだ is not 単に.
const OWN_WORDS = new Set([
  ...['お前', 'お釣り', 'お化け', 'お陰', 'あまりに', 'ろくに', '未だに', 'いやに'],
  ...['カエル', 'クモ', 'クビ', 'イカ', 'イヤ', 'ホン', 'シ', 'タメ', 'オタク', 'コショウ'],
  ...['タトエバ', 'お袋', 'たん', 'かに', 'とうに', 'しまいに', 'わたち'],
  ...['ジム', 'ダン', 'シャベル', 'ワン', 'マス', 'キレ', 'カッコウ', 'サイ', 'カン', 'サツ'],
  ...['イタ', 'キジ', 'ハサン', 'ヒョウ', 'ギン'],
  // #102: 主な "main" is not the adverb 主に. #495: 真 and 誠 "truth" are not the adverb 誠に.
  ...['主', '真', '誠'],
]);
const KATAKANA_WORD = /^[ァ-ヶー]+$/;
const KANJI = /\p{Script=Han}/u;

/**
 * A tile's forms, most likely first: its base form, then the listed word it may be a form of. The
 * caller takes the first that is a wanted word, so an unlisted guess does no harm.
 */
export function tileForms(tile: Tile): string[] {
  const { base, surface, reading } = tile;
  // #446: "please" (下さい), which kuromoji reads as a form of 下さる. It goes first, or listing
  // くださる at a later level (#100) would take every ～てください sentence there.
  // #102: 度 after a verb is たび (every time), not ど (degree).
  if (base === '度' && reading === 'たび') return ['たび'];
  const forms = surface === 'ください' || surface === '下さい' ? ['ください', base] : [base];
  const add = (form: string) => {
    if (form && !forms.includes(form)) forms.push(form);
  };
  // A verb that may be a godan potential (kuromoji gives 話せる its own base form): 話す.
  const ending =
    base.endsWith('る') && !NOT_POTENTIAL.has(base) ? POTENTIAL[base.at(-2) ?? ''] : undefined;
  if (ending && base.length > 2) add(base.slice(0, -2) + ending);
  if (OWN_WORDS.has(base)) return forms;
  // A noun with する (電話する), a group of people (私たち), a polite お or ご (お昼, お会いする).
  if (base.length > 2 && base.endsWith('する')) add(base.slice(0, -2));
  if (/.(たち|達)$/.test(base)) add(base.replace(/(たち|達)$/, ''));
  if (/^[おご]/.test(base) && KANJI.test(base[1] ?? '')) {
    add(base.slice(1));
  }
  // An adverb with or without its に: すぐ for the listed すぐに, 本当に for 本当.
  if (base.endsWith('に')) add(base.slice(0, -1));
  else if (!/[るいだ]$/.test(base)) add(`${base}に`);
  // A word listed in hiragana but written in katakana: タバコ for たばこ.
  if (KATAKANA_WORD.test(base)) add(reading);
  return forms;
}
