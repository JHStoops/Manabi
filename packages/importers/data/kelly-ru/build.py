#!/usr/bin/env python3
"""Makes the A1 to C2 word lists from the Kelly list. See README.md for the rules.

python3 -I build.py --kelly ru_m3.xls --cache slim.jsonl --frequencies lemma-frequencies.tsv

The last two are written by ../wiktionary-ru/build.py. Needs the xlrd package.
"""
import argparse
import collections
import json
import os
import re
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
# A verb's partner of the other aspect joins the list when it is used this often in a million words.
PARTNER_USE = 8

# Where Wiktionary has both spellings, ё is right except here.
WITH_E = 'все перед небо крест бытие афера падеж далеко ведро рубеж издалека'.split()

DROP = {
    'forms of a listed word': """его ее их ней им ту та эта тебе ей нас те мне эти себе тем тобой чего чего-либо со об
        люди дети закрыто извините туфли следует должно тапочки сандалии кроссовки субтитры чипсы апартаменты специи координаты предки
        сбережения сведения амбиции затраты коммуникации соболезнования убеждения активы издержки очертания руины заросли полномочия антитела
        объятия слушания средства боже хватит основное среднее многое важнейший величайший новейший наименьший проездом|друг другу|друг с другом|кое|е|оно""",
    'one of two spellings': 'белоруссия шоппинг мэйл е-мэйл онлайн антитрестовский языковый девятисотый',
    'sentence frames': 'с ... до ...|и ... и|или ... или|ни ... ни|одна вторая|одна третья|что именно|как бы ни|и особенно|в случае',
    'names, except of places': """христос аллах будда венера|иисус христос|рождество христово|господь бог|кока-кола пепси-кола мерседес нтв скайп
        аська тора госдума мгу европарламент""",
    'abbreviations of offices, firms and units': """кпрф кпсс оао ооо зао рао ук цк рсфср пк дк кпк ит двд нм нии жкх га мид мвд фсб кгб аэс ндс егэ ран
        кг км см мм мл млн т.е.|и т.д.""",
    'rough or upsetting, as for Japanese and Spanish': """жопа обосраться пизда сиська хуй срать сука говно дерьмо сволочь гомик шлюха онанизм сперма
        негр гомосексуализм порнографический эрогенный совокупляться мошонка испражнения педофил изнасилование изнасиловать самоубийство оргазм влагалище
        пенис женоподобный мужеподобный тварь идиот недоразвитость девка гитлеровец предохраняться предохранение проститутка проституция|половое сношение|заниматься любовью
        |кончать жизнь самоубийством|спать с кем-либо""",
    'rare words': 'автофокус авитаминоз визировать прищемлять вымещать побивать оттянуться слизистая софт индикация фокусировать выкачивать женат',
    'computer words of the 2000s, and words made only for the list': """файлообменник залогиниться авторизоваться телевикторина веб-кошелек пейджер кпк дисковод
        автоинспектор выматывающий растаможить|делать апгрейд|в скверном положении|испытывать жажду|испытывать стресс""",
}

NAMES = """Россия Москва США Европа Франция Америка Украина Китай Петербург Италия Азия Африка Беларусь Германия РФ ТВ СМС СМИ СНГ СССР ООН
    ЕС ВИЧ СПИД ВВП ДНК Евросоюз Коран Марс Кремль Русь""".split()
# Spelled or completed by hand: a rule cannot tell все (all of them) from всё (everything).
RESPELL = {'новый год': 'Новый год', 'день победы': 'День Победы', 'советский союз': 'Советский Союз', 'лет назад': 'лет назад',
    'все в порядке': 'всё в порядке', 'все время': 'всё время', 'все равно': 'всё равно', 'все же': 'всё же', 'в свое время': 'в своё время',
    'в связи': 'в связи с', 'в отличие': 'в отличие от', 'в большинстве': 'в большинстве случаев',
    'свекр': 'свёкор', 'почтенный': 'почтенный', 'совершенный': 'совершенный', 'съемная квартира': 'съёмная квартира', 'междугородний': 'междугородный'}

MOVE = {
    'A1': """с но за по о до под уже ещё потом почти весь каждый самый сам свой первый второй третий всегда никогда иногда часто вместе ничего никто если
        поэтому|потому что|который тоже туда оттуда отсюда домой утром теперь зачем чей смотреть посмотреть увидеть звонить слово летать лететь вставать садиться
        тётя река море лес кафе ресторан газета журнал поезд вокзал налево направо прямо цветок дерево театр музей парк мост центр интересный весёлый
        гостиница конечно|может быть|немного рядом через после между над перед ставить взять ехать гора звать деревня""",
    'A2': """обычно изучать рисовать лечь озеро инженер пора жаль также даже некоторый скучный злой открытый закрытый свободный занятый багаж родственник
        знакомый художник церковь ладно ну везти против слишком|только что|к сожалению""",
    'B1': """запрещаться адресат кроме однако именно ведь зато снова затем вообще лишь более менее пусть возможно действительно возможность система
        полностью проект область положение мнение совершенно данные пожалуй|как только|так как|таким образом|вряд ли|кроме того|как раз|если бы
        |время от времени|в конце концов|прежде всего""",
    'B2': 'поскольку вроде вновь видимо впрочем разумеется вовсе накануне нечто некто порой угодно суть успех степень|всё же|между тем|так называемый',
}

# Common words the Kelly list does not have, because it holds one word of a pair or a family.
ADD = {
    'A1': """здравствуйте днём вечером ночью зимой летом весной осенью овощи родители отчество рад холодно тепло интересно вкусно по-русски по-английски
        немецкий пойти поехать прийти приехать встать дать люди дети туфли сапоги выпить написать""",
    'A2': """про нужный готовый согласный никуда по-немецки медленно страшно скучно грустно удобно неправильно невозможно внимательно бесплатно россиянка
        итальянец штаны виноватый повторить московский смартфон планшет блогер печенье соцсеть ага эй ах неудобный столько вегетарианец принести
        кроссовки тапочки""",
    'B1': """хоть спустя иной уснуть греческий турецкий корейский канадский мексиканский мальчишка красавица ролик некого нечего злиться тащить растить
        отдельно срочно подробно недостаточно известно наличные обязанный геометрия пропасть хоккеист чемпионка стыдно браслет палочка минеральный
        охотничий шляпа ох ошибочный чипсы субтитры специи""",
    'B2': """причём насчёт столь сова капать резиновый мигрант трансляция спасатель полуфинал гонщик марафон посреди намерен виновный внезапно ежегодно
        значительно официально буквально удивительно конкретно начальство римский сибирский осадки ураган детка координаты предки затраты сведения""",
    'C1': """свыше некий таков склонный схожий упорный грузовой памятный похитить опровергнуть учредить разгромить перемирие резиденция кузнец шахтёр
        крупнейший заметно совместно увы полномочия издержки очертания активы заросли объятия""",
    'C2': """ибо нежели дабы таковой близ возложить изъять ополчение выкуп преимущественный следственный силовой элитный капитальный торг""",
}
NOT_PARTNERS = {'взрыть', 'пахать', 'почтить', 'стечь', 'связать', 'помять', 'смешать', 'обучить', 'прожить', 'побить', 'сдержать', 'понести', 'нести', 'услать'}


def words(text):
    """The words of a table above: phrases stand between bars."""
    out = []
    for i, part in enumerate(re.split(r'\|', text)):
        part = ' '.join(part.split())
        if part:
            out += [part] if i % 2 or '|' in text and part.count(' ') and part in PHRASES else part.split()
    return out


PHRASES = set()


def fold(word):
    return word.replace('ё', 'е').lower()


def bare(form):
    return unicodedata.normalize('NFC', unicodedata.normalize('NFD', form).replace('\u0301', ''))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--kelly', required=True)
    parser.add_argument('--cache', required=True)
    parser.add_argument('--frequencies', required=True)
    args = parser.parse_args()
    import xlrd
    sheet = xlrd.open_workbook(args.kelly).sheet_by_index(0)
    rows = [(str(sheet.cell_value(i, 0)).strip(), str(sheet.cell_value(i, 1)).upper()) for i in range(1, sheet.nrows)]
    PHRASES.update(w.lower() for w, _ in rows if ' ' in w)
    PHRASES.update(w for w in RESPELL.values() if ' ' in w)

    spelled, partners = collections.defaultdict(set), collections.defaultdict(set)
    for line in open(args.cache, encoding='utf8'):
        e = json.loads(line)
        spelled[fold(e['w'])].add(e['w'])
        if e['p'] == 'verb':
            for form, tags in e['f']:
                if tags in (['perfective'], ['imperfective'], ['imperfective', 'suppletive'], ['perfective', 'suppletive']):
                    partners[e['w']].add(re.sub('[*^]', '', bare(form)))
    single = {}
    for w, _ in rows:
        for part in w.split():
            known = {s for s in spelled.get(fold(part), ()) if s == s.lower()}
            with_yo = [s for s in known if 'ё' in s]
            if with_yo and not (part in WITH_E and part in known):
                single[part] = with_yo[0]
    single |= {'все': 'все', 'еще': 'ещё', 'идет': 'идёт', 'счет': 'счёт', 'учетом': 'учётом', 'жесткий': 'жёсткий'}
    names = {n.lower(): n for n in NAMES}

    def spell(w):
        w = w.lower()
        if w in RESPELL:
            return RESPELL[w]
        return names.get(w) or ' '.join(single.get(p, p) for p in w.split())

    level, dropped = {}, collections.defaultdict(list)
    reason = {fold(w): why for why, text in DROP.items() for w in words(text)}
    for w, given in rows:
        why = reason.get(fold(w))
        if why:
            dropped[why].append(w)
            continue
        level.setdefault(spell(w), given)
    level.setdefault('всё', 'A1')
    listed = len(level)
    for table in (ADD, MOVE):
        for to, text in table.items():
            for w in words(text):
                w = w if 'ё' in w or w in RESPELL.values() else spell(w)
                if table is MOVE and w not in level:
                    print('not listed, cannot move:', w)
                level[w] = to
    use = {}
    for line in open(args.frequencies, encoding='utf8'):
        w, n = line.rstrip('\n').split('\t')
        use[w] = float(n)
    added = 0
    for verb, others in partners.items():
        if verb in level or verb in NOT_PARTNERS or use.get(verb, 0) < PARTNER_USE:
            continue
        found = [level[o] for o in others if o in level]
        if found:
            level[verb] = min(found)
            added += 1
    order = {w: i for i, (w, _) in enumerate((spell(w), l) for w, l in rows)}
    for name in LEVELS:
        out = sorted((w for w, l in level.items() if l == name), key=lambda w: (-use.get(w, 0), order.get(w, 1e9), w))
        with open(os.path.join(HERE, f'{name}-words.tsv'), 'w', encoding='utf8') as f:
            f.write('\n'.join(out) + '\n')
        print(name, len(out))
    print(listed, 'from Kelly,', added, 'aspect partners,', len(level), 'in all')
    for why, found in dropped.items():
        print(f'- {why} ({len(found)}):', ', '.join(found))
    print('not in Wiktionary:', '; '.join(w for w in level if not spelled.get(fold(w))))


if __name__ == '__main__':
    main()
