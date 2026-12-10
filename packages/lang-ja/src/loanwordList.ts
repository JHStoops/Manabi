// #425, FR-255: loanwords from English (外来語, gairaigo) for the loanword practice mode. Japanese
// knowledge, so it lives in the plugin, not in core, api or web, and not in the content pack: like
// counters and numbers, the mode is not tied to path items.
//
// One line per word: `katakana | meanings | other spellings | English it was made from`.
// - meanings: accepted English answers separated by `;`, the usual one first (shown in choices and
//   prompts).
// - other spellings: accepted katakana variants (コンピュータ for コンピューター), `;`-separated; may be
//   empty.
// - made from: only for words whose meaning moved away from the English they came from (false
//   friends and made-in-Japan English, 和製英語): マンション is a condominium, not a mansion.
// Words borrowed from other languages (パン, アルバイト, テーマ) are left out.

/** A category: distractors come from the same one, so choices stay plausible. */
export const LOANWORD_CATEGORIES = {
  food: `
コーヒー | coffee
ジュース | juice
ミルク | milk
ビール | beer
ワイン | wine
ウイスキー | whisky; whiskey | ウィスキー
コーラ | cola; coke
ソーダ | soda
レモン | lemon
オレンジ | orange
バナナ | banana
メロン | melon
トマト | tomato
ポテト | potato; fries
キャベツ | cabbage
レタス | lettuce
キウイ | kiwi; kiwi fruit
ケーキ | cake
クッキー | cookie; cookies; biscuit
チョコレート | chocolate | チョコ
アイスクリーム | ice cream
キャンディー | candy; sweets | キャンディ
ガム | chewing gum; gum
サラダ | salad
スープ | soup
サンドイッチ | sandwich | サンドウィッチ
ハンバーガー | hamburger; burger
ハンバーグ | hamburger steak; hamburg steak
ステーキ | steak
ベーコン | bacon
ハム | ham
ソーセージ | sausage
チーズ | cheese
バター | butter
ジャム | jam
カレー | curry
ライス | rice
ドーナツ | donut; doughnut
パイ | pie
ゼリー | jelly
ホットケーキ | pancake; pancakes; hotcake
フルーツ | fruit
ジンジャーエール | ginger ale
ミネラルウォーター | mineral water
アイスコーヒー | iced coffee; ice coffee
ミルクティー | milk tea
レモンティー | lemon tea
ナイフ | knife
フォーク | fork
スプーン | spoon
カップ | cup
グラス | glass
ボトル | bottle
メニュー | menu
レストラン | restaurant
ランチ | lunch
ディナー | dinner
デザート | dessert
ドレッシング | dressing; salad dressing
ケチャップ | ketchup
ソース | sauce
シリアル | cereal
ポップコーン | popcorn
スナック | snack; snacks
ナッツ | nuts
アーモンド | almond; almonds
ピーナッツ | peanut; peanuts
チキン | chicken
ビーフ | beef
ポーク | pork
シーフード | seafood
ワッフル | waffle
マフィン | muffin
ベーグル | bagel
シナモン | cinnamon
バニラ | vanilla
ミント | mint
ストロベリー | strawberry
ブルーベリー | blueberry
グレープフルーツ | grapefruit
パイナップル | pineapple
アボカド | avocado
ブロッコリー | broccoli
セロリ | celery
コーン | corn
ペッパー | pepper
ガーリック | garlic
ポテトチップス | potato chips; crisps
`,
  home: `
テーブル | table
ベッド | bed
ソファー | sofa; couch | ソファ
カーテン | curtain; curtains
ドア | door
キッチン | kitchen
トイレ | toilet; restroom; bathroom
シャワー | shower
タオル | towel
シャンプー | shampoo
ベランダ | balcony; veranda
エレベーター | elevator; lift | エレベータ
エスカレーター | escalator | エスカレータ
テレビ | television; tv
ラジオ | radio
ランプ | lamp
ライト | light
スイッチ | switch
ドライヤー | hair dryer; dryer; hairdryer
アイロン | iron; clothes iron
ハンガー | hanger; coat hanger
クッション | cushion
マット | mat
カーペット | carpet; rug
ポスト | mailbox; postbox; post box
テープ | tape
ブラシ | brush
バケツ | bucket
スリッパ | slippers; slipper
アパート | apartment; apartment building
リビング | living room
ダイニング | dining room
ベッドルーム | bedroom
ミラー | mirror
ティッシュ | tissue; tissues
トイレットペーパー | toilet paper
オーブン | oven
トースター | toaster
フライパン | frying pan; pan
ポット | kettle; pot
ロッカー | locker
ガレージ | garage
エアコン | air conditioner; air conditioning; ac
リモコン | remote control; remote
`,
  clothes: `
シャツ | shirt
スカート | skirt
ドレス | dress
コート | coat
ジャケット | jacket
セーター | sweater; jumper
ネクタイ | necktie; tie
ベルト | belt
ソックス | socks
ブーツ | boots
サンダル | sandals; sandal
スニーカー | sneakers; trainers; sneaker
ハット | hat
キャップ | cap
ポケット | pocket
バッグ | bag
ハンカチ | handkerchief | ハンカチーフ
パジャマ | pajamas; pyjamas
ジーンズ | jeans
パンツ | pants; trousers; underpants; underwear
ユニフォーム | uniform
スーツ | suit
ブラウス | blouse
ファッション | fashion
サイズ | size
アクセサリー | jewelry; jewellery; accessories; accessory
ネックレス | necklace
イヤリング | earrings; earring
リング | ring
サングラス | sunglasses
ジッパー | zipper; zip
レインコート | raincoat
ハイヒール | high heels; heels; high heel
ストッキング | stockings; tights; pantyhose
エプロン | apron
スカーフ | scarf
グローブ | baseball glove; glove
`,
  tech: `
コンピューター | computer | コンピュータ
パソコン | personal computer; pc; computer
ノートパソコン | laptop; laptop computer; notebook computer
インターネット | internet
メール | email; e-mail; mail
スマホ | smartphone; smart phone | スマートフォン
アプリ | app; application; apps
ソフト | software
ゲーム | game; video game
キーボード | keyboard
マウス | mouse
プリンター | printer | プリンタ
スクリーン | screen
モニター | monitor | モニタ
データ | data
ファイル | file
フォルダ | folder | フォルダー
パスワード | password
ログイン | login; log in
ダウンロード | download
アップロード | upload
クリック | click
コピー | copy
プログラム | program; programme
デジタル | digital
バッテリー | battery
ケーブル | cable
チャンネル | channel | チャネル
ビデオ | video
オンライン | online
サーバー | server | サーバ
ネットワーク | network
セキュリティ | security | セキュリティー
ブログ | blog
チャット | chat
メッセージ | message
タブレット | tablet
カメラ | camera
デジカメ | digital camera
ロボット | robot
エンジニア | engineer
テクノロジー | technology
システム | system
アカウント | account
アイコン | icon
リンク | link
スピーカー | speaker; speakers
イヤホン | earphones; earbuds | イヤフォン
ヘッドホン | headphones | ヘッドフォン
マイク | microphone; mic
メモリ | memory | メモリー
キーワード | keyword
エラー | error
バグ | bug
アップデート | update
インストール | install; installation
`,
  leisure: `
スポーツ | sports; sport
サッカー | soccer; football
テニス | tennis
ゴルフ | golf
バスケットボール | basketball | バスケ
バレーボール | volleyball | バレー
ラグビー | rugby
ボクシング | boxing
スキー | skiing; ski
スケート | skating; skate
サーフィン | surfing
ジョギング | jogging
マラソン | marathon
ダンス | dance; dancing
ヨガ | yoga
プール | swimming pool; pool
ボール | ball
チーム | team
ゴール | goal
スコア | score
コーチ | coach
キャンプ | camping; camp
ピクニック | picnic
ハイキング | hiking; hike
ドライブ | drive; a drive
パーティー | party | パーティ
コンサート | concert
ギター | guitar
ピアノ | piano
ドラム | drums; drum
バンド | band
ミュージック | music
ロック | rock; rock music
ジャズ | jazz
ドラマ | drama; tv drama; tv series
アニメ | anime; animation; cartoon; cartoons
ニュース | news
ファン | fan
チケット | ticket
ホビー | hobby
パズル | puzzle
ジム | gym
トレーニング | training; workout
スタジアム | stadium
チャンピオン | champion
メダル | medal
オリンピック | olympics; olympic games
ホームラン | home run
バット | bat
ラケット | racket; racquet
ビーチ | beach
リゾート | resort
ムービー | movie
シアター | theater; theatre
アート | art
デザイン | design
ストーリー | story
ヒーロー | hero
アイドル | pop idol; idol
`,
  places: `
バス | bus
タクシー | taxi; cab
トラック | truck; lorry
バイク | motorcycle; motorbike; bike
ボート | boat
ヨット | yacht; sailboat
ヘリコプター | helicopter | ヘリ
エンジン | engine
タイヤ | tire; tyre
ガソリン | gasoline; petrol; gas
ブレーキ | brake; brakes
ドライバー | driver; screwdriver
ホテル | hotel
デパート | department store
スーパー | supermarket
コンビニ | convenience store
カフェ | cafe; coffee shop
バー | bar
ビル | building; office building
タワー | tower
ホール | hall
センター | center; centre
オフィス | office
ロビー | lobby
エントランス | entrance
パーキング | parking; parking lot; car park
ターミナル | terminal
ゲート | gate
チェックイン | check-in; check in
パスポート | passport
ツアー | tour
ガイド | guide
マップ | map
ルート | route
トンネル | tunnel
キャンパス | campus
タウン | town
ショッピング | shopping
モール | shopping mall; mall
マーケット | market
ショップ | shop
カウンター | counter
レジ | cash register; register; checkout
セール | sale
クレジットカード | credit card
レシート | receipt
クーポン | coupon
プレゼント | present; gift
コインランドリー | laundromat; launderette; coin laundry
`,
  work: `
テスト | test; exam
クラス | class
レッスン | lesson
ペン | pen
ボールペン | ballpoint pen; ball-point pen; ballpen
プリント | handout; printout; print
レポート | report; paper; essay
ミーティング | meeting
プロジェクト | project
スケジュール | schedule
プラン | plan
アイデア | idea | アイディア
チャンス | chance; opportunity
ビジネス | business
マネージャー | manager | マネジャー
スタッフ | staff
パート | part-time job; part-time work; part-time
ボス | boss
リーダー | leader
メンバー | member
グループ | group
スピーチ | speech
プレゼン | presentation | プレゼンテーション
ファックス | fax
キャリア | career
スキル | skill; skills
ボーナス | bonus
カレンダー | calendar
デスク | desk
チェック | check
サイン | signature; autograph; sign
メモ | memo; note
リスト | list
プロ | professional; pro
アマチュア | amateur
インタビュー | interview
レベル | level
グラフ | graph; chart
クイズ | quiz
ヒント | hint
スタート | start
ペース | pace
タイム | time
リスク | risk
コスト | cost
マーケティング | marketing
セミナー | seminar
コンテスト | contest; competition
ストレス | stress
キャンセル | cancel; cancellation
クラブ | club
ルール | rule; rules
`,
  everyday: `
ナンバー | number
ペット | pet
カラー | color; colour
ピンク | pink
ブルー | blue
グリーン | green
グレー | gray; grey | グレイ
ブラック | black
ホワイト | white
レッド | red
イエロー | yellow
ゴールド | gold
シルバー | silver
パープル | purple
ブラウン | brown
ハンサム | handsome
ラッキー | lucky
ハッピー | happy
ベスト | best
ナイス | nice
クール | cool
ホット | hot
アイス | ice
タイプ | type
スタイル | style; figure
イメージ | image
キャラクター | character
グッズ | goods; merchandise
パワー | power
スピード | speed
ボランティア | volunteer
ペア | pair
セット | set
トップ | top
ラスト | last
ワースト | worst
ナンバーワン | number one
ゼロ | zero
パーセント | percent; per cent
ダース | dozen
ベビー | baby
ママ | mom; mum; mama; mommy
パパ | dad; papa; daddy
ボーイフレンド | boyfriend
ガールフレンド | girlfriend
ゲスト | guest
ホスト | host
レディー | lady | レディ
ドクター | doctor
ナース | nurse
カード | card
クリスマス | christmas
バレンタインデー | valentine's day; valentines day
ハロウィン | halloween | ハロウィーン
イベント | event
アドバイス | advice
ヘルプ | help
サポート | support
チャレンジ | challenge; attempt; try
トラブル | trouble; problem
ショック | shock
リラックス | relax; relaxation
ダイエット | diet; dieting
カロリー | calorie; calories
マスク | mask; face mask
ベル | bell
サイレン | siren
ノック | knock
ジョーク | joke
ユーモア | humor; humour
センス | sense; taste; sense of style
ムード | mood
ロマンチック | romantic | ロマンティック
シンプル | simple
ユニーク | unique; unusual
フレッシュ | fresh
フリー | free
ラッシュアワー | rush hour
アクセス | access
マナー | manners; etiquette
オーケー | okay; ok | オッケー
`,
  falseFriends: `
マンション | condominium; apartment building; condo; apartment | | mansion
サラリーマン | office worker; salaried worker; salaryman | | salary man
クレーム | complaint | | claim
コンセント | power outlet; outlet; socket; electrical outlet | | consent
ストーブ | heater; space heater | | stove
リンス | conditioner; hair conditioner | | rinse
レンジ | microwave; microwave oven | | range
ミキサー | blender | | mixer
ノート | notebook | | note
ハンドル | steering wheel | | handle
ガソリンスタンド | gas station; petrol station | | gasoline stand
トランプ | playing cards; cards | | trump
ワンピース | dress; one-piece dress | | one piece
トレーナー | sweatshirt | | trainer
パーカー | hoodie; hooded sweatshirt | | parka
シャープペンシル | mechanical pencil | シャーペン | sharp pencil
フライドポテト | french fries; fries; chips | | fried potato
スマート | slim; slender; stylish | | smart
ミス | mistake; error | | miss
ホームページ | website; web site; homepage; home page | | home page
カンニング | cheating; cheating on a test | | cunning
バイキング | buffet; all-you-can-eat buffet | | viking
ジェットコースター | roller coaster; rollercoaster | | jet coaster
ガードマン | security guard; guard | | guard man
ナイター | night game | | nighter
モーニングコール | wake-up call; wake up call | | morning call
オーダーメイド | custom-made; made to order; tailor-made | | order made
ベビーカー | stroller; baby stroller; pram; pushchair | | baby car
フロント | front desk; reception | | front
クーラー | air conditioner; air conditioning | | cooler
ペットボトル | plastic bottle; plastic drink bottle | | pet bottle
オートバイ | motorcycle; motorbike | | auto bicycle
キーホルダー | key ring; keyring; key chain; keychain | | key holder
シール | sticker; stickers | | seal
テンション | excitement; energy; energy level | | tension
ドンマイ | never mind; don't worry; don't worry about it | | don't mind
ワイシャツ | dress shirt; business shirt | | white shirt
アフターサービス | after-sales service; customer service | | after service
ゲームセンター | arcade; video arcade; game arcade | | game center
ガムテープ | packing tape; duct tape | | gum tape
マグカップ | mug | | mug cup
ベッドタウン | commuter town; bedroom community; suburb | | bed town
キャッチボール | playing catch; catch | | catch ball
アメリカンドッグ | corn dog | | american dog
スキンシップ | physical affection; physical contact; touching | | skinship
イメチェン | makeover; change of image | イメージチェンジ | image change
ソフトクリーム | soft serve; soft-serve ice cream; soft ice cream | | soft cream
フリーダイヤル | toll-free number | | free dial
バックミラー | rearview mirror; rear-view mirror | | back mirror
マイカー | private car; own car; one's own car | | my car
`,
} as const;

export type LoanwordCategory = keyof typeof LOANWORD_CATEGORIES;

export interface Loanword {
  kana: string;
  /** Accepted English answers, the usual one first. */
  meanings: readonly string[];
  /** Other accepted katakana spellings. */
  variants: readonly string[];
  /** False friends: the English the word was made from, when its meaning moved away. */
  from: string | null;
  category: LoanwordCategory;
}

const split = (field: string | undefined) =>
  (field ?? '')
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s !== '');

/** Every loanword, in list order. */
export const LOANWORDS: readonly Loanword[] = Object.entries(LOANWORD_CATEGORIES).flatMap(
  ([category, block]) =>
    block
      .split('\n')
      .map((line) => line.split('|').map((f) => f.trim()))
      .filter(([kana]) => kana)
      .map(([kana, meanings, variants, from]) => ({
        kana: kana!,
        meanings: split(meanings),
        variants: split(variants),
        from: from ? from : null,
        category: category as LoanwordCategory,
      })),
);
