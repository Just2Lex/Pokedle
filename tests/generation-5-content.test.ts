import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";

const root = path.resolve(process.cwd());
const content = JSON.parse(readFileSync(path.join(root, "database", "generation-5-content.json"), "utf8")) as Array<{
  nationalDex: number;
  slug: string;
  nameRu: string;
  nameEn: string;
  habitat: string;
  quote: {
    ru: string;
    en: string;
    source: { provider: string; type: string; status: string };
  };
}>;

const expectedNames = [
  ["victini", "Виктини", 494],
  ["snivy", "Снайви", 495],
  ["servine", "Сервайн", 496],
  ["serperior", "Серпериор", 497],
  ["tepig", "Тепиг", 498],
  ["pignite", "Пигнайт", 499],
  ["emboar", "Эмбор", 500],
  ["oshawott", "Ошавотт", 501],
  ["dewott", "Девотт", 502],
  ["samurott", "Самуротт", 503],
  ["patrat", "Патрат", 504],
  ["watchog", "Уочхог", 505],
  ["lillipup", "Лиллипап", 506],
  ["herdier", "Хардиер", 507],
  ["stoutland", "Стаутлэнд", 508],
  ["purrloin", "Пуррлойн", 509],
  ["liepard", "Лайпард", 510],
  ["pansage", "Пансейдж", 511],
  ["simisage", "Симисейдж", 512],
  ["pansear", "Пансир", 513],
  ["simisear", "Симисир", 514],
  ["panpour", "Панпур", 515],
  ["simipour", "Симипур", 516],
  ["munna", "Мунна", 517],
  ["musharna", "Мушарна", 518],
  ["pidove", "Пидав", 519],
  ["tranquill", "Транквилл", 520],
  ["unfezant", "Унфезант", 521],
  ["blitzle", "Блитцл", 522],
  ["zebstrika", "Зебстрика", 523],
  ["roggenrola", "Роггенрола", 524],
  ["boldore", "Болдор", 525],
  ["gigalith", "Гигалит", 526],
  ["woobat", "Вубат", 527],
  ["swoobat", "Свубат", 528],
  ["drilbur", "Дрилбур", 529],
  ["excadrill", "Экскадрилл", 530],
  ["audino", "Одино", 531],
  ["timburr", "Тимбёрр", 532],
  ["gurdurr", "Гурдурр", 533],
  ["conkeldurr", "Конкельдар", 534],
  ["tympole", "Тимпоул", 535],
  ["palpitoad", "Палпитоуд", 536],
  ["seismitoad", "Сейсмитоуд", 537],
  ["throh", "Трох", 538],
  ["sawk", "Суок", 539],
  ["sewaddle", "Севаддл", 540],
  ["swadloon", "Свадлун", 541],
  ["leavanny", "Ливанни", 542],
  ["venipede", "Венипид", 543],
  ["whirlipede", "Вирлипид", 544],
  ["scolipede", "Сколипид", 545],
  ["cottonee", "Коттони", 546],
  ["whimsicott", "Вимсикотт", 547],
  ["petilil", "Петилил", 548],
  ["lilligant", "Лиллигант", 549],
  ["basculin", "Баскулин", 550],
  ["sandile", "Сэндайл", 551],
  ["krokorok", "Крокорок", 552],
  ["krookodile", "Крукодайл", 553],
  ["darumaka", "Дарумака", 554],
  ["darmanitan", "Дарманитан", 555],
  ["maractus", "Марактус", 556],
  ["dwebble", "Двеббл", 557],
  ["crustle", "Крастл", 558],
  ["scraggy", "Скрэгги", 559],
  ["scrafty", "Скрафти", 560],
  ["sigilyph", "Сигилиф", 561],
  ["yamask", "Ямаск", 562],
  ["cofagrigus", "Кофагригус", 563],
  ["tirtouga", "Тиртуга", 564],
  ["carracosta", "Карракоста", 565],
  ["archen", "Аркен", 566],
  ["archeops", "Аркеопс", 567],
  ["trubbish", "Траббиш", 568],
  ["garbodor", "Гарбодор", 569],
  ["zorua", "Зоруа", 570],
  ["zoroark", "Зороарк", 571],
  ["minccino", "Минччино", 572],
  ["cinccino", "Чинччино", 573],
  ["gothita", "Гофита", 574],
  ["gothorita", "Гофорита", 575],
  ["gothitelle", "Гофителль", 576],
  ["solosis", "Солосис", 577],
  ["duosion", "Дуожн", 578],
  ["reuniclus", "Реюниклюс", 579],
  ["ducklett", "Даклетт", 580],
  ["swanna", "Суанна", 581],
  ["vanillite", "Ваниллайт", 582],
  ["vanillish", "Ваниллиш", 583],
  ["vanilluxe", "Ваниллюкс", 584],
  ["deerling", "Дирлинг", 585],
  ["sawsbuck", "Сосбак", 586],
  ["emolga", "Эмолга", 587],
  ["karrablast", "Каррабласт", 588],
  ["escavalier", "Эскавальер", 589],
  ["foongus", "Фунгус", 590],
  ["amoonguss", "Амунгус", 591],
  ["frillish", "Фриллиш", 592],
  ["jellicent", "Джеллисент", 593],
  ["alomomola", "Аломомола", 594],
  ["joltik", "Джолтик", 595],
  ["galvantula", "Галвантула", 596],
  ["ferroseed", "Ферросид", 597],
  ["ferrothorn", "Ферроторн", 598],
  ["klink", "Клинк", 599],
  ["klang", "Кланг", 600],
  ["klinklang", "Клинкланг", 601],
  ["tynamo", "Тинамо", 602],
  ["eelektrik", "Электрик", 603],
  ["eelektross", "Электросс", 604],
  ["elgyem", "Элгием", 605],
  ["beheeyem", "Бехийем", 606],
  ["litwick", "Литвик", 607],
  ["lampent", "Лампент", 608],
  ["chandelure", "Шанделюр", 609],
  ["axew", "Эксью", 610],
  ["fraxure", "Фрэкшур", 611],
  ["haxorus", "Хаксорус", 612],
  ["cubchoo", "Кабчу", 613],
  ["beartic", "Бертик", 614],
  ["cryogonal", "Криогонал", 615],
  ["shelmet", "Шелмет", 616],
  ["accelgor", "Акселгор", 617],
  ["stunfisk", "Станфиск", 618],
  ["mienfoo", "Минфу", 619],
  ["mienshao", "Миншао", 620],
  ["druddigon", "Драддигон", 621],
  ["golett", "Голетт", 622],
  ["golurk", "Голарк", 623],
  ["pawniard", "Поуниард", 624],
  ["bisharp", "Бишарп", 625],
  ["bouffalant", "Буффалант", 626],
  ["rufflet", "Раффлет", 627],
  ["braviary", "Бревиари", 628],
  ["vullaby", "Виллаби", 629],
  ["mandibuzz", "Мандибазз", 630],
  ["heatmor", "Хитмор", 631],
  ["durant", "Дюрант", 632],
  ["deino", "Дейно", 633],
  ["zweilous", "Цвайлос", 634],
  ["hydreigon", "Хайдрайгон", 635],
  ["larvesta", "Ларвеста", 636],
  ["volcarona", "Волкарона", 637],
  ["cobalion", "Кобалион", 638],
  ["terrakion", "Терракион", 639],
  ["virizion", "Вирижион", 640],
  ["tornadus", "Торнадус", 641],
  ["thundurus", "Тандурус", 642],
  ["reshiram", "Реширам", 643],
  ["zekrom", "Зекром", 644],
  ["landorus", "Ландорус", 645],
  ["kyurem", "Курем", 646],
  ["keldeo", "Кельдио", 647],
  ["meloetta", "Мелоэтта", 648],
  ["genesect", "Дженесект", 649]
] as const;

test("Generation V editorial content contains exactly National Dex #494–649", () => {
  assert.equal(content.length, 156);
  assert.deepEqual(content.map((entry) => entry.nationalDex), Array.from({ length: 156 }, (_, index) => index + 494));
});

test("Generation V canonical slugs and supplied bilingual names are present and unique", () => {
  assert.equal(new Set(content.map((entry) => entry.slug)).size, 156);
  assert.equal(new Set(content.map((entry) => entry.nameEn.toLocaleLowerCase("en"))).size, 156);
  assert.deepEqual(content.map((entry) => [entry.slug, entry.nameRu, entry.nationalDex]), expectedNames);
  for (const entry of content) {
    assert.match(entry.slug, /^[a-z0-9-]+$/);
    assert.ok(entry.nameRu.trim(), `Missing Russian name for #${entry.nationalDex}`);
    assert.ok(entry.nameEn.trim(), `Missing English name for #${entry.nationalDex}`);
  }
});

test("Every Generation V Pokémon has a supported Pokedle habitat classification", async () => {
  const habitats = JSON.parse(readFileSync(path.join(root, "database", "habitats.json"), "utf8")) as string[];
  for (const entry of content) {
    assert.ok(habitats.includes(entry.habitat), `Unsupported habitat ${entry.habitat} for #${entry.nationalDex}`);
  }
});

test("Every Generation V Pokémon has bilingual factual clues with Pokedle metadata", () => {
  for (const entry of content) {
    assert.ok(entry.quote.ru.trim(), `Missing Russian clue for #${entry.nationalDex}`);
    assert.ok(entry.quote.en.trim(), `Missing English clue for #${entry.nationalDex}`);
    assert.deepEqual(entry.quote.source, {
      provider: "Pokedle",
      type: "curated-factual-clue",
      status: "curated",
    });
  }
});
