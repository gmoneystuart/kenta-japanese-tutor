// Section 11 (第11課) class vocabulary, plus the verbs, sentences and extras that go with it.
// A temporary deck: add it from the Cards tab, study it for the week, then remove it there.
//
// Word rows:     [word, reading, meaning, emoji, example, example in English, note]
// Sentence rows: [Japanese, reading, English, emoji, note]

const COLORS = [
  ['色', 'いろ', 'color', '🎨', '何色ですか？', 'What color is it?', ''],
  ['赤', 'あか', 'red', '🟥', '赤いシャツがある。', 'I have a red shirt.', 'Before a noun: 赤い〇〇'],
  ['オレンジ色', 'おれんじいろ', 'orange', '🟧', 'オレンジ色のセーターがない。', "I don't have an orange sweater.", 'Before a noun: オレンジ色の〇〇'],
  ['黄色', 'きいろ', 'yellow', '🟨', '黄色い帽子がある。', 'I have a yellow hat.', 'Before a noun: 黄色い〇〇'],
  ['緑', 'みどり', 'green', '🟩', '緑のコートがある。', 'I have a green coat.', 'Before a noun: 緑の〇〇'],
  ['青', 'あお', 'blue', '🟦', '空は青い。', 'The sky is blue.', 'Before a noun: 青い〇〇. A green traffic light is 青信号 (あおしんごう).'],
  ['紫', 'むらさき', 'purple', '🟪', '紫のスカートがある。', 'I have a purple skirt.', 'Before a noun: 紫の〇〇'],
  ['グレー', 'ぐれー', 'gray', '🩶', 'グレーのスーツがある。', 'I have a gray suit.', 'Before a noun: グレーの〇〇'],
  ['茶色', 'ちゃいろ', 'brown', '🟫', '茶色い靴がある。', 'I have brown shoes.', '茶 = tea, so "tea color". Before a noun: 茶色い〇〇'],
  ['黒', 'くろ', 'black', '⬛', '黒いズボンをはく。', 'I wear black pants.', 'Before a noun: 黒い〇〇'],
  ['白', 'しろ', 'white', '⬜', '白いシャツがない。', "I don't have a white shirt.", 'Before a noun: 白い〇〇'],
  ['ピンク', 'ぴんく', 'pink', '🩷', 'ピンクのワンピースがある。', 'I have a pink dress.', 'Before a noun: ピンクの〇〇'],
  ['銀', 'ぎん', 'silver', '🥈', '銀の指輪がある。', 'I have a silver ring.', 'Before a noun: 銀の〇〇'],
  ['金', 'きん', 'gold', '🥇', '金のネックレスがある。', 'I have a gold necklace.', 'Before a noun: 金の〇〇'],
];

const CLOTHES = [
  ['服', 'ふく', 'clothes', '👕👖', '服がたくさんある。', 'I have a lot of clothes.', ''],
  ['シャツ', 'しゃつ', 'shirt', '👔', 'シャツは白い。', 'My shirt is white.', ''],
  ['スーツ', 'すーつ', 'suit', '🕴️', 'スーツがない。', "I don't have a suit.", ''],
  ['セーター', 'せーたー', 'sweater', '🧶', 'セーターを着る。', 'I wear a sweater.', ''],
  ['ジャケット', 'じゃけっと', 'jacket', '🧥', '黒いジャケットがある。', 'I have a black jacket.', ''],
  ['コート', 'こーと', 'coat', '🧥', 'コートは長い。', 'My coat is long.', ''],
  ['パジャマ', 'ぱじゃま', 'pajamas', '🛌', 'パジャマは青い。', 'My pajamas are blue.', ''],
  ['スカート', 'すかーと', 'skirt', '💃', '赤いスカートをはく。', 'I wear a red skirt.', ''],
  ['ワンピース', 'わんぴーす', 'dress (one-piece)', '👗', '白いワンピースがある。', 'I have a white dress.', 'A dress, not a swimsuit.'],
  ['ズボン', 'ずぼん', 'pants, trousers', '👖', '黒いズボンをはく。', 'I wear black pants.', ''],
  ['パンツ', 'ぱんつ', 'underwear (also: pants)', '🩲', 'パンツを買いたい。', 'I want to buy underwear.', 'In Japan パンツ usually means underwear. ズボン is the safe word for trousers.'],
  ['靴', 'くつ', 'shoes', '👟', '家で靴を脱ぐ。', 'I take off my shoes at home.', ''],
  ['靴下', 'くつした', 'socks', '🧦', '靴下は白い。', 'My socks are white.', '靴 shoe + 下 below'],
  ['下', 'した', 'below, underneath', '⬇️', 'かばんはベッドの下にある。', 'The bag is under the bed.', ''],
  ['手袋', 'てぶくろ', 'gloves', '🧤', '手袋をはめる。', 'I put on gloves.', '手 hand + 袋 bag (ふくろ becomes ぶくろ)'],
  ['手', 'て', 'hand', '✋', '手を洗う。', 'I wash my hands.', ''],
  ['袋', 'ふくろ', 'bag (plastic / paper)', '🛍️', '袋はいりますか？', 'Do you need a bag?', 'Cashiers ask this a lot. Answer: いいえ、大丈夫です。'],
  ['帽子', 'ぼうし', 'hat', '🧢', '帽子をかぶる。', 'I put on a hat.', ''],
  ['アクセサリー', 'あくせさりー', 'accessories', '💍📿', 'アクセサリーをつける。', 'I put on accessories.', ''],
  ['鞄', 'かばん', 'bag', '👜', 'かばんは茶色い。', 'My bag is brown.', 'Usually written かばん'],
  ['ネクタイ', 'ねくたい', 'necktie', '👔', 'ネクタイをしめる。', 'I put on a tie.', ''],
  ['ネックレス', 'ねっくれす', 'necklace', '📿', '金のネックレスをつける。', 'I put on a gold necklace.', ''],
  ['ピアス', 'ぴあす', 'pierced earrings (studs)', '💎', 'ピアスをつける。', 'I put in my earrings.', ''],
  ['イヤリング', 'いやりんぐ', 'clip-on / dangly earrings', '✨', '銀のイヤリングがある。', 'I have silver earrings.', ''],
  ['指輪', 'ゆびわ', 'ring', '💍', '指輪をはめる。', 'I put on a ring.', '指 finger + 輪 ring'],
  ['指', 'ゆび', 'finger', '☝️', '指が長い。', 'My fingers are long.', ''],
  ['眼鏡', 'めがね', 'glasses', '👓', 'めがねをかける。', 'I put on my glasses.', 'Usually written めがね'],
  ['袖', 'そで', 'sleeve', '🥼', 'シャツの袖が長い。', 'The shirt sleeves are long.', ''],
  ['袖なし', 'そでなし', 'sleeveless', '🎽', '袖なしの服がある。', 'I have sleeveless clothes.', '～なし = without'],
  ['～なし', 'なし', 'without ~', '🚫', 'コーヒー、砂糖なしで。', 'Coffee, no sugar.', ''],
  ['半袖', 'はんそで', 'short sleeves', '👕', '夏は半袖を着る。', 'In summer I wear short sleeves.', '半 = half'],
  ['半', 'はん', 'half', '🌓', '三時半です。', "It's 3:30.", ''],
  ['長袖', 'ながそで', 'long sleeves', '🧥', '冬は長袖を着る。', 'In winter I wear long sleeves.', '長 = long'],
  ['長い', 'ながい', 'long', '📏', 'スカートが長い。', 'The skirt is long.', ''],
];

// Japanese uses a different "wear" verb depending on where the item goes.
const WEAR_VERBS = [
  ['着る', 'きる', 'to wear (upper body / whole body)', '👕', 'セーターを着る。', 'I wear a sweater.', 'For シャツ, セーター, コート, ワンピース, パジャマ. Polite: 着ます'],
  ['はく', 'はく', 'to wear (legs and feet)', '👖', '靴下をはく。', 'I put on socks.', 'For ズボン, スカート, 靴, 靴下. Kanji 穿く / 履く. Polite: はきます'],
  ['かぶる', 'かぶる', 'to wear on the head', '🧢', '帽子をかぶる。', 'I put on a hat.', 'For 帽子. Polite: かぶります'],
  ['かける', 'かける', 'to put on (glasses); to pour on (sauce)', '👓', 'めがねをかける。', 'I put on my glasses.', 'Also: 醤油をかける (pour soy sauce on). Polite: かけます'],
  ['つける', 'つける', 'to put on (accessories)', '📿', 'ネックレスをつける。', 'I put on a necklace.', 'For ネックレス, ピアス, イヤリング, アクセサリー. Polite: つけます'],
  ['はめる', 'はめる', 'to put on (gloves, a ring)', '🧤', '手袋をはめる。', 'I put on gloves.', 'Things your fingers slide into. Polite: はめます'],
  ['しめる', 'しめる', 'to tie on (necktie, belt)', '👔', 'ネクタイをしめる。', 'I put on a tie.', 'Kanji 締める. Polite: しめます'],
  ['脱ぐ', 'ぬぐ', 'to take off (clothes, shoes)', '🦶', '家で靴を脱ぐ。', 'I take off my shoes at home.', 'Opposite of 着る and はく. Polite: 脱ぎます'],
  ['外す', 'はずす', 'to take off (glasses, accessories)', '👓', 'めがねを外す。', 'I take off my glasses.', 'Opposite of かける, つける, はめる. Polite: 外します'],
  ['着替える', 'きがえる', 'to change clothes', '🔄', 'パジャマに着替える。', 'I change into pajamas.', 'Polite: 着替えます'],
  ['似合う', 'にあう', 'to look good on (someone)', '😍', 'その色、似合うね！', 'That color looks good on you!', 'Polite: 似合いますね！'],
  ['買う', 'かう', 'to buy', '🛍️', '新しい靴を買いたい。', 'I want to buy new shoes.', 'Polite: 買います'],
];

const FOOD = [
  ['食べ物', 'たべもの', 'food', '🍱', '好きな食べ物は何ですか？', "What's your favorite food?", '食べる (eat) + 物 (thing)'],
  ['飲み物', 'のみもの', 'drinks', '🥤', '飲み物はお茶です。', 'My drink is tea.', '飲む (drink) + 物 (thing)'],
  ['肉', 'にく', 'meat', '🥩', '肉が好きです。', 'I like meat.', ''],
  ['チキン', 'ちきん', 'chicken', '🍗', 'チキンを食べる。', 'I eat chicken.', 'Also 鶏肉 (とりにく)'],
  ['豚肉', 'ぶたにく', 'pork', '🐖', '豚肉は美味しい。', 'Pork is delicious.', '豚 pig + 肉 meat. Also ポーク'],
  ['ポーク', 'ぽーく', 'pork', '🥓', 'ポークカレーをください。', 'Pork curry, please.', ''],
  ['牛肉', 'ぎゅうにく', 'beef', '🐄', '牛肉を買う。', 'I buy beef.', '牛 cow + 肉 meat. Also ビーフ'],
  ['ビーフ', 'びーふ', 'beef', '🥩', 'ビーフカレーをください。', 'Beef curry, please.', ''],
  ['魚', 'さかな', 'fish', '🐟', '魚が好きです。', 'I like fish.', ''],
  ['卵', 'たまご', 'egg(s)', '🥚', '朝ご飯は卵とパン。', 'Breakfast is eggs and bread.', ''],
  ['ご飯', 'ごはん', 'rice; meal', '🍚', 'ご飯を食べる。', 'I eat rice. / I have a meal.', ''],
  ['朝ご飯', 'あさごはん', 'breakfast', '🌅🍳', '朝ご飯を食べましたか？', 'Did you eat breakfast?', '朝 = morning'],
  ['昼ご飯', 'ひるごはん', 'lunch', '☀️🍱', '昼ご飯はラーメンです。', 'Lunch is ramen.', '昼 = noon'],
  ['晩ご飯', 'ばんごはん', 'dinner', '🌙🍛', '晩ご飯を作る。', 'I make dinner.', '晩 = evening'],
  ['麺', 'めん', 'noodles', '🍜', '麺が好きです。', 'I like noodles.', ''],
  ['パン', 'ぱん', 'bread', '🍞', 'パンを買う。', 'I buy bread.', ''],
  ['果物', 'くだもの', 'fruit', '🍎🍇', '果物を食べる。', 'I eat fruit.', ''],
  ['野菜', 'やさい', 'vegetables', '🥦🥕', '野菜が好きです。', 'I like vegetables.', ''],
  ['塩', 'しお', 'salt', '🧂', '塩をください。', 'Salt, please.', ''],
  ['醤油', 'しょうゆ', 'soy sauce', '🫗', '醤油はありますか？', 'Is there soy sauce?', ''],
  ['砂糖', 'さとう', 'sugar', '🍬', '砂糖なしでお願いします。', 'No sugar, please.', ''],
  ['水', 'みず', 'water', '💧', '水をください。', 'Water, please.', 'At restaurants, free ice water is お冷 (おひや).'],
  ['お酒', 'おさけ', 'alcohol (often: rice wine)', '🍶', 'お酒を飲む。', 'I drink alcohol.', ''],
  ['お茶', 'おちゃ', 'green tea', '🍵', 'お茶をください。', 'Green tea, please.', ''],
  ['紅茶', 'こうちゃ', 'black tea', '🫖', '紅茶を飲む。', 'I drink black tea.', '紅 = crimson + 茶 = tea'],
  ['コーヒー', 'こーひー', 'coffee', '☕', 'コーヒーを飲む。', 'I drink coffee.', ''],
  ['美味しい', 'おいしい', 'delicious', '😋', 'このラーメン、美味しい！', 'This ramen is delicious!', 'Usually written おいしい'],
  ['お箸', 'おはし', 'chopsticks', '🥢', 'お箸をください。', 'Chopsticks, please.', ''],
  ['フォーク', 'ふぉーく', 'fork', '🍴', 'フォークはありますか？', 'Do you have a fork?', ''],
  ['いただきます', 'いただきます', 'Thank you for the food (said before eating)', '🙏', 'いただきます！', "Let's eat!", 'Pair with ご馳走様でした after the meal.'],
  ['ご馳走様でした', 'ごちそうさまでした', 'Thank you for the meal (said at the end)', '🙏🍽️', 'ご馳走様でした！', 'Thank you for the meal!', 'Usually written ごちそうさまでした'],
  ['おしぼり', 'おしぼり', 'wet towel (to wipe hands before eating)', '💦', 'おしぼりをください。', 'A wet towel, please.', ''],
  ['ティッシュ', 'てぃっしゅ', 'tissues', '🤧', 'ティッシュはありますか？', 'Do you have tissues?', ''],
  ['お摘み', 'おつまみ', 'bar snack, appetizer', '🥜', 'ビールとおつまみをください。', 'A beer and some snacks, please.', 'Usually written おつまみ. At an izakaya, the small dish you get automatically is お通し (おとおし), a table charge.'],
  ['たこ焼き', 'たこやき', 'octopus balls', '🐙', '大阪のたこ焼きは美味しい。', "Osaka's takoyaki is delicious.", 'たこ octopus + 焼き grilled'],
  ['お好み焼き', 'おこのみやき', 'okonomiyaki (savory pancake)', '🥞', 'お好み焼きを作る。', 'I make okonomiyaki.', 'お好み = "as you like it" + 焼き grilled'],
];

const FOOD_VERBS = [
  ['食べる', 'たべる', 'to eat', '🍽️', '朝ご飯を食べる。', 'I eat breakfast.', 'Polite: 食べます'],
  ['飲む', 'のむ', 'to drink', '🥤', 'お茶を飲む。', 'I drink green tea.', 'Polite: 飲みます'],
  ['作る', 'つくる', 'to make, to cook', '👨‍🍳', '晩ご飯を作る。', 'I make dinner.', 'Polite: 作ります'],
  ['好き', 'すき', 'liked; to like', '❤️', '魚が好きです。', 'I like fish.', 'The thing you like takes が, not を.'],
  ['嫌い', 'きらい', 'disliked; to dislike', '🙅', '野菜が嫌いです。', "I don't like vegetables.", 'Softer: 好きじゃないです'],
];

// Extras: shopping and eating-out words that pair with this section.
const EXTRAS = [
  ['いくら', 'いくら', 'how much (price)', '💴', 'このシャツはいくらですか？', 'How much is this shirt?', ''],
  ['サイズ', 'さいず', 'size', '📐', 'Mサイズはありますか？', 'Do you have a medium?', ''],
  ['大きい', 'おおきい', 'big', '🐘', 'もっと大きいサイズはありますか？', 'Do you have a bigger size?', ''],
  ['小さい', 'ちいさい', 'small', '🐭', 'この靴は小さい。', 'These shoes are small.', ''],
  ['新しい', 'あたらしい', 'new', '✨', '新しい服を買いたい。', 'I want to buy new clothes.', ''],
  ['色違い', 'いろちがい', 'same item in a different color', '🎨', '色違いはありますか？', 'Do you have this in another color?', '色 color + 違い difference'],
  ['試着', 'しちゃく', 'trying on (clothes)', '🪞', '試着してもいいですか？', 'Can I try this on?', 'The fitting room is 試着室 (しちゃくしつ).'],
  ['甘い', 'あまい', 'sweet', '🍰', 'このコーヒーは甘い。', 'This coffee is sweet.', ''],
  ['辛い', 'からい', 'spicy', '🌶️', 'このカレーは辛い！', 'This curry is spicy!', ''],
  ['しょっぱい', 'しょっぱい', 'salty', '🧂', 'この魚はしょっぱい。', 'This fish is salty.', ''],
];

const GRAMMAR = [
  ['～がある', 'がある', 'I have ~ / there is ~ (non-living things)', '✅📦', 'シャツがある。', 'I have a shirt.', 'For people and animals use いる. Polite: あります'],
  ['～がない', 'がない', "I don't have ~ / there isn't ~", '❌📦', 'スーツがない。', "I don't have a suit.", 'Polite: ありません'],
  ['～に行きたいですが…', 'にいきたいですが', 'I want to go to ~ … (can you help?)', '🗺️', '駅に行きたいですが…', 'I want to go to the station…', 'Trailing が… politely asks for help without finishing the sentence.'],
  ['梅田駅に行きたいですが…', 'うめだえきにいきたいですが', 'I want to go to Umeda Station…', '🚉', '', '', ''],
];

const SENTENCES = [
  ['シャツがある。シャツは青。', 'しゃつがある。しゃつはあお。', 'I have a shirt. My shirt is blue.', '👕', 'From class'],
  ['何色ですか？', 'なにいろですか', 'What color is it?', '🎨', 'Answer: 赤です。'],
  ['赤いシャツを着ています。', 'あかいしゃつをきています', "I'm wearing a red shirt.", '👕', '～ています = wearing it right now'],
  ['黒い靴をはいています。', 'くろいくつをはいています', "I'm wearing black shoes.", '👞', 'Shoes use はく, not 着る'],
  ['帽子をかぶっています。', 'ぼうしをかぶっています', "I'm wearing a hat.", '🧢', ''],
  ['めがねをかけています。', 'めがねをかけています', "I'm wearing glasses.", '👓', ''],
  ['家で靴を脱ぎます。', 'いえでくつをぬぎます', 'I take off my shoes at home.', '🏠', ''],
  ['その服、似合いますね！', 'そのふく、にあいますね', 'Those clothes look good on you!', '😍', 'A nice compliment'],
  ['袋はいりますか？ いいえ、大丈夫です。', 'ふくろはいりますか。いいえ、だいじょうぶです', 'Do you need a bag? No, I\'m fine.', '🛍️', 'At the register'],
  ['これをください。', 'これをください', 'This one, please.', '👉', ''],
  ['朝ご飯は何を食べますか？', 'あさごはんはなにをたべますか', 'What do you eat for breakfast?', '🍳', ''],
  ['肉と野菜を食べます。', 'にくとやさいをたべます', 'I eat meat and vegetables.', '🥩🥦', ''],
  ['魚は好きですが、肉は好きじゃないです。', 'さかなはすきですが、にくはすきじゃないです', "I like fish, but I don't like meat.", '🐟', 'は contrasts the two'],
  ['醤油をかけますか？', 'しょうゆをかけますか', 'Do you put soy sauce on it?', '🫗', 'かける = pour on'],
  ['このお好み焼き、美味しい！', 'このおこのみやき、おいしい', 'This okonomiyaki is delicious!', '🥞', ''],
];

const words = (group, rows) => rows.map(([word, reading, meaning, emoji, example, exampleEn, note]) =>
  ({ group, kind: 'word', word, reading, meaning, emoji, example, exampleEn, note }));
const sentences = (group, rows) => rows.map(([word, reading, meaning, emoji, note]) =>
  ({ group, kind: 'sentence', word, reading, meaning, emoji, note }));

export const SECTION11 = {
  id: 'section11',
  title: 'Section 11 vocabulary',
  blurb: 'Colors, clothes and food from class, plus the verbs, sentences and shopping words that go with them.',
  newPerDay: 30,
  items: [
    ...words('Colors', COLORS),
    ...words('Clothes', CLOTHES),
    ...words('Wearing verbs', WEAR_VERBS),
    ...words('Food and drink', FOOD),
    ...words('Eating verbs', FOOD_VERBS),
    ...words('ある / ない and phrases', GRAMMAR),
    ...sentences('Sentences', SENTENCES),
    ...words('Extras: shopping and taste', EXTRAS),
  ],
};
