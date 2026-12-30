import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";

const root = path.resolve(process.cwd());
const content = JSON.parse(readFileSync(path.join(root, "database", "generation-9-content.json"), "utf8")) as Array<{
  nationalDex: number; slug: string; nameRu: string; nameEn: string; habitat: string;
  quote: { ru: string; en: string; source: { provider: string; type: string; status: string } };
}>;

const expectedNames = [
  [906, "Sprigatito", "Спригатито"],
  [907, "Floragato", "Флорагато"],
  [908, "Meowscarada", "Мяускарада"],
  [909, "Fuecoco", "Фуэкоко"],
  [910, "Crocalor", "Крокалор"],
  [911, "Skeledirge", "Скеледирж"],
  [912, "Quaxly", "Куаксли"],
  [913, "Quaxwell", "Куаксвелл"],
  [914, "Quaquaval", "Куаквавал"],
  [915, "Lechonk", "Лечонк"],
  [916, "Oinkologne", "Ойнколон"],
  [917, "Tarountula", "Тараунтула"],
  [918, "Spidops", "Спайдопс"],
  [919, "Nymble", "Нимбл"],
  [920, "Lokix", "Локикс"],
  [921, "Pawmi", "Поми"],
  [922, "Pawmo", "Помо"],
  [923, "Pawmot", "Помот"],
  [924, "Tandemaus", "Тандемаус"],
  [925, "Maushold", "Маусхолд"],
  [926, "Fidough", "Файдо"],
  [927, "Dachsbun", "Даксбан"],
  [928, "Smoliv", "Смолив"],
  [929, "Dolliv", "Доллив"],
  [930, "Arboliva", "Арболива"],
  [931, "Squawkabilly", "Сквакабилли"],
  [932, "Nacli", "Накли"],
  [933, "Naclstack", "Наклстак"],
  [934, "Garganacl", "Гарганакл"],
  [935, "Charcadet", "Чаркадет"],
  [936, "Armarouge", "Армаруж"],
  [937, "Ceruledge", "Серуледж"],
  [938, "Tadbulb", "Тадбалб"],
  [939, "Bellibolt", "Беллиболт"],
  [940, "Wattrel", "Ваттрел"],
  [941, "Kilowattrel", "Киловаттрел"],
  [942, "Maschiff", "Масчифф"],
  [943, "Mabosstiff", "Мабосстифф"],
  [944, "Shroodle", "Шрудл"],
  [945, "Grafaiai", "Графайай"],
  [946, "Bramblin", "Брамблин"],
  [947, "Brambleghast", "Брамблгаст"],
  [948, "Toedscool", "Тодскул"],
  [949, "Toedscruel", "Тодскрул"],
  [950, "Klawf", "Клоф"],
  [951, "Capsakid", "Капсакид"],
  [952, "Scovillain", "Сковиллен"],
  [953, "Rellor", "Реллор"],
  [954, "Rabsca", "Рабска"],
  [955, "Flittle", "Флиттл"],
  [956, "Espathra", "Эспатра"],
  [957, "Tinkatink", "Тинкатинк"],
  [958, "Tinkatuff", "Тинкатафф"],
  [959, "Tinkaton", "Тинкатон"],
  [960, "Wiglett", "Виглетт"],
  [961, "Wugtrio", "Вагтрио"],
  [962, "Bombirdier", "Бомбердир"],
  [963, "Finizen", "Финизен"],
  [964, "Palafin", "Палафин"],
  [965, "Varoom", "Варум"],
  [966, "Revavroom", "Реваврум"],
  [967, "Cyclizar", "Сайклизар"],
  [968, "Orthworm", "Ортворм"],
  [969, "Glimmet", "Глиммет"],
  [970, "Glimmora", "Глиммора"],
  [971, "Greavard", "Гриверд"],
  [972, "Houndstone", "Хаундстоун"],
  [973, "Flamigo", "Фламиго"],
  [974, "Cetoddle", "Сетоддл"],
  [975, "Cetitan", "Сетайтан"],
  [976, "Veluza", "Велуза"],
  [977, "Dondozo", "Дондозо"],
  [978, "Tatsugiri", "Тацугири"],
  [979, "Annihilape", "Аннаялейп"],
  [980, "Clodsire", "Клодсайр"],
  [981, "Farigiraf", "Фарижираф"],
  [982, "Dudunsparce", "Даданспарс"],
  [983, "Kingambit", "Кингамбит"],
  [984, "Great Tusk", "Великий Бивень"],
  [985, "Scream Tail", "Кричащий Хвост"],
  [986, "Brute Bonnet", "Свирепый Гриб"],
  [987, "Flutter Mane", "Волнистая Грива"],
  [988, "Slither Wing", "Ползущее Крыло"],
  [989, "Sandy Shocks", "Магнитные Вихри"],
  [990, "Iron Treads", "Железные Гусеницы"],
  [991, "Iron Bundle", "Железный Свёрток"],
  [992, "Iron Hands", "Железные Руки"],
  [993, "Iron Jugulis", "Железный Джугулис"],
  [994, "Iron Moth", "Железный Мотылёк"],
  [995, "Iron Thorns", "Железные Шипы"],
  [996, "Frigibax", "Фриджибакс"],
  [997, "Arctibax", "Арктибакс"],
  [998, "Baxcalibur", "Бакскалибур"],
  [999, "Gimmighoul", "Гиммигул"],
  [1000, "Gholdengo", "Голденго"],
  [1001, "Wo-Chien", "Во-Чиен"],
  [1002, "Chien-Pao", "Чиен-Пао"],
  [1003, "Ting-Lu", "Тинг-Лу"],
  [1004, "Chi-Yu", "Чи-Ю"],
  [1005, "Roaring Moon", "Ревущий Месяц"],
  [1006, "Iron Valiant", "Железный Воин"],
  [1007, "Koraidon", "Корайдон"],
  [1008, "Miraidon", "Мирайдон"],
  [1009, "Walking Wake", "Валкинг Ваке"],
  [1010, "Iron Leaves", "Ирон Леавес"],
  [1011, "Dipplin", "Дипплин"],
  [1012, "Poltchageist", "Полтчагеист"],
  [1013, "Sinistcha", "Синистча"],
  [1014, "Okidogi", "Окидоги"],
  [1015, "Munkidori", "Мункидори"],
  [1016, "Fezandipiti", "Фезандипити"],
  [1017, "Ogerpon", "Огерпон"],
  [1018, "Archaludon", "Арчалудон"],
  [1019, "Hydrapple", "Хидраппле"],
  [1020, "Gouging Fire", "Гоугинг Фире"],
  [1021, "Raging Bolt", "Рагинг Болт"],
  [1022, "Iron Boulder", "Ирон Боулдер"],
  [1023, "Iron Crown", "Ирон Кровн"],
  [1024, "Terapagos", "Терапагос"],
  [1025, "Pecharunt", "Печарунт"],
];

test("Generation IX editorial content contains exactly National Dex #906–1025", () => {
  assert.equal(content.length, 120);
  assert.deepEqual(content.map((entry) => entry.nationalDex), Array.from({ length: 120 }, (_, index) => index + 906));
});

test("Generation IX supplied bilingual names and canonical slugs are present and unique", () => {
  assert.deepEqual(content.map((entry) => [entry.nationalDex, entry.nameEn, entry.nameRu]), expectedNames);
  assert.equal(new Set(content.map((entry) => entry.slug)).size, 120);
  assert.equal(new Set(content.map((entry) => entry.nameRu)).size, 120);
});

test("Every Generation IX entry has a valid habitat and bilingual curated clue", () => {
  const habitats = new Set(["cave", "forest", "grassland", "mountain", "rare", "rough-terrain", "sea", "urban", "waters-edge"]);
  for (const entry of content) {
    assert.ok(habitats.has(entry.habitat), `invalid habitat for #${entry.nationalDex}`);
    assert.ok(entry.quote.ru.trim(), `missing Russian clue for #${entry.nationalDex}`);
    assert.ok(entry.quote.en.trim(), `missing English clue for #${entry.nationalDex}`);
    assert.deepEqual(entry.quote.source, { provider: "Pokedle", type: "curated-factual-clue", status: "curated" });
  }
});
