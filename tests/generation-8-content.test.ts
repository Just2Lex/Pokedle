import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";

const root = path.resolve(process.cwd());
const content = JSON.parse(readFileSync(path.join(root, "database", "generation-8-content.json"), "utf8")) as Array<{
  nationalDex: number; slug: string; nameRu: string; nameEn: string; habitat: string;
  quote: { ru: string; en: string; source: { provider: string; type: string; status: string } };
}>;

const expectedNames = [
  ["grookey", "Груки", 810, "Grookey"],
  ["thwackey", "Тваки", 811, "Thwackey"],
  ["rillaboom", "Риллабум", 812, "Rillaboom"],
  ["scorbunny", "Скорбанни", 813, "Scorbunny"],
  ["raboot", "Рабут", 814, "Raboot"],
  ["cinderace", "Синдерэйс", 815, "Cinderace"],
  ["sobble", "Соббл", 816, "Sobble"],
  ["drizzile", "Дриззайл", 817, "Drizzile"],
  ["inteleon", "Интелеон", 818, "Inteleon"],
  ["skwovet", "Сквовет", 819, "Skwovet"],
  ["greedent", "Гридент", 820, "Greedent"],
  ["rookidee", "Рукиди", 821, "Rookidee"],
  ["corvisquire", "Корвисквайр", 822, "Corvisquire"],
  ["corviknight", "Корвинайт", 823, "Corviknight"],
  ["blipbug", "Блипбаг", 824, "Blipbug"],
  ["dottler", "Доттлер", 825, "Dottler"],
  ["orbeetle", "Орбитл", 826, "Orbeetle"],
  ["nickit", "Никит", 827, "Nickit"],
  ["thievul", "Тивул", 828, "Thievul"],
  ["gossifleur", "Госсифлёр", 829, "Gossifleur"],
  ["eldegoss", "Эльдегосс", 830, "Eldegoss"],
  ["wooloo", "Вулу", 831, "Wooloo"],
  ["dubwool", "Дабвул", 832, "Dubwool"],
  ["chewtle", "Чутл", 833, "Chewtle"],
  ["drednaw", "Дрэдно", 834, "Drednaw"],
  ["yamper", "Ямпер", 835, "Yamper"],
  ["boltund", "Болтанд", 836, "Boltund"],
  ["rolycoly", "Роликоли", 837, "Rolycoly"],
  ["carkol", "Каркол", 838, "Carkol"],
  ["coalossal", "Коалоссал", 839, "Coalossal"],
  ["applin", "Апплин", 840, "Applin"],
  ["flapple", "Флаппл", 841, "Flapple"],
  ["appletun", "Апплтун", 842, "Appletun"],
  ["silicobra", "Силикобра", 843, "Silicobra"],
  ["sandaconda", "Сандаконда", 844, "Sandaconda"],
  ["cramorant", "Краморант", 845, "Cramorant"],
  ["arrokuda", "Аррокуда", 846, "Arrokuda"],
  ["barraskewda", "Барраскюда", 847, "Barraskewda"],
  ["toxel", "Токсел", 848, "Toxel"],
  ["toxtricity", "Токстрисити", 849, "Toxtricity"],
  ["sizzlipede", "Сиззлипед", 850, "Sizzlipede"],
  ["centiskorch", "Сентискорч", 851, "Centiskorch"],
  ["clobbopus", "Клоббопус", 852, "Clobbopus"],
  ["grapploct", "Грапплокт", 853, "Grapploct"],
  ["sinistea", "Синисти", 854, "Sinistea"],
  ["polteageist", "Полтигейст", 855, "Polteageist"],
  ["hatenna", "Хатенна", 856, "Hatenna"],
  ["hattrem", "Хаттрем", 857, "Hattrem"],
  ["hatterene", "Хаттерин", 858, "Hatterene"],
  ["impidimp", "Импидимп", 859, "Impidimp"],
  ["morgrem", "Моргрем", 860, "Morgrem"],
  ["grimmsnarl", "Гриммснарл", 861, "Grimmsnarl"],
  ["obstagoon", "Обстагун", 862, "Obstagoon"],
  ["perrserker", "Перрсеркер", 863, "Perrserker"],
  ["cursola", "Курсола", 864, "Cursola"],
  ["sirfetchd", "Сирфетчд", 865, "Sirfetch'd"],
  ["mr-rime", "Мистер Райм", 866, "Mr. Rime"],
  ["runerigus", "Рунеригус", 867, "Runerigus"],
  ["milcery", "Милсери", 868, "Milcery"],
  ["alcremie", "Алкреми", 869, "Alcremie"],
  ["falinks", "Фалинкс", 870, "Falinks"],
  ["pincurchin", "Пинкурчин", 871, "Pincurchin"],
  ["snom", "Сном", 872, "Snom"],
  ["frosmoth", "Фросмот", 873, "Frosmoth"],
  ["stonjourner", "Стонджорнер", 874, "Stonjourner"],
  ["eiscue", "Айскью", 875, "Eiscue"],
  ["indeedee", "Индиди", 876, "Indeedee"],
  ["morpeko", "Морпеко", 877, "Morpeko"],
  ["cufant", "Куфант", 878, "Cufant"],
  ["copperajah", "Коппераджа", 879, "Copperajah"],
  ["dracozolt", "Дракозолт", 880, "Dracozolt"],
  ["arctozolt", "Арктозолт", 881, "Arctozolt"],
  ["dracovish", "Драковиш", 882, "Dracovish"],
  ["arctovish", "Арктовиш", 883, "Arctovish"],
  ["duraludon", "Дюралюдон", 884, "Duraludon"],
  ["dreepy", "Дрипи", 885, "Dreepy"],
  ["drakloak", "Драклоак", 886, "Drakloak"],
  ["dragapult", "Драгапульт", 887, "Dragapult"],
  ["zacian", "Зэйшиан", 888, "Zacian"],
  ["zamazenta", "Земазента", 889, "Zamazenta"],
  ["eternatus", "Этернатус", 890, "Eternatus"],
  ["kubfu", "Кабфу", 891, "Kubfu"],
  ["urshifu", "Уршифу", 892, "Urshifu"],
  ["zarude", "Заруд", 893, "Zarude"],
  ["regieleki", "Реджилеки", 894, "Regieleki"],
  ["regidrago", "Реджидраго", 895, "Regidrago"],
  ["glastrier", "Гластрир", 896, "Glastrier"],
  ["spectrier", "Спектрир", 897, "Spectrier"],
  ["calyrex", "Калирекс", 898, "Calyrex"],
  ["wyrdeer", "Вирдир", 899, "Wyrdeer"],
  ["kleavor", "Кливор", 900, "Kleavor"],
  ["ursaluna", "Урсалуна", 901, "Ursaluna"],
  ["basculegion", "Баскулиджен", 902, "Basculegion"],
  ["sneasler", "Снизлер", 903, "Sneasler"],
  ["overqwil", "Оверквил", 904, "Overqwil"],
  ["enamorus", "Энаморус", 905, "Enamorus"],
] as const;

test("Generation VIII editorial content contains exactly National Dex #810–905", () => {
  assert.equal(content.length, 96);
  assert.deepEqual(content.map((entry) => entry.nationalDex), Array.from({ length: 96 }, (_, index) => index + 810));
});

test("Generation VIII canonical slugs and supplied bilingual names are present and unique", () => {
  assert.deepEqual(content.map((entry) => [entry.slug, entry.nameRu, entry.nationalDex, entry.nameEn]), expectedNames);
  assert.equal(new Set(content.map((entry) => entry.slug)).size, 96);
  assert.equal(new Set(content.map((entry) => entry.nameRu)).size, 96);
});

test("Every Generation VIII entry has a valid habitat and bilingual curated clue", () => {
  const habitats = new Set(["cave", "forest", "grassland", "mountain", "rare", "rough-terrain", "sea", "urban", "waters-edge"]);
  for (const entry of content) {
    assert.ok(habitats.has(entry.habitat), `invalid habitat for #${entry.nationalDex}`);
    assert.ok(entry.quote.ru.trim(), `missing Russian clue for #${entry.nationalDex}`);
    assert.ok(entry.quote.en.trim(), `missing English clue for #${entry.nationalDex}`);
    assert.deepEqual(entry.quote.source, { provider: "Pokedle", type: "curated-factual-clue", status: "curated" });
  }
});
