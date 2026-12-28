/*
 * The verb groups grammar page: static content, no API calls.
 * Explanations are English with Finnish parts in braces, e.g. "Drop {-a/-ä}". See `segments`.
 */

export const PERSONS = ["minä", "sinä", "hän", "me", "te", "he"];

/** shared by all groups, one paragraph per entry */
export const INTRO = [
  "Every Finnish verb belongs to one of six groups. The ending of the infinitive tells you the group, and the group tells you how to build the stem.",
  "Present tense: stem + {-n}, {-t}, a long vowel, {-mme}, {-tte}, {-vat/-vät} (for {minä}, {sinä}, {hän}, {me}, {te}, {he}).",
  "Negative: {en}, {et}, {ei}, {emme}, {ette}, {eivät} + the {minä} form without {-n}: {puhun → en puhu}.",
];

export const VERB_GROUPS = [
  {
    number: 1,
    endings: "a vowel + {-a/-ä}",
    stemRule: "Drop {-a/-ä}: {puhua → puhu-}.",
    gradation:
      "Strong grade in the infinitive and in {hän} and {he}, weak grade in {minä}, {sinä}, {me} and {te}: {ottaa → otan, hän ottaa}.",
    example: "puhua",
    meaning: "to speak",
    present: ["puhun", "puhut", "puhuu", "puhumme", "puhutte", "puhuvat"],
    negative: "en puhu",
    past: "puhuin",
    pastRule: "Add {-i-} to the stem: {puhu- → puhuin}.",
    pastParticiple: "puhunut",
    pastParticipleRule: "Add {-nut/-nyt} to the stem: {puhu- → puhunut}.",
    moreExamples: ["ottaa", "lukea", "kirjoittaa"],
    note: null,
  },
  {
    number: 2,
    endings: "{-da/-dä}",
    stemRule: "Drop {-da/-dä}: {syödä → syö-}.",
    gradation: null,
    example: "syödä",
    meaning: "to eat",
    present: ["syön", "syöt", "syö", "syömme", "syötte", "syövät"],
    negative: "en syö",
    past: "söin",
    pastRule:
      "Add {-i-} to the stem. {uo}, {yö} and {ie} lose their first vowel: {juoda → join, syödä → söin, viedä → vein}.",
    pastParticiple: "syönyt",
    pastParticipleRule: "Add {-nut/-nyt} to the stem: {syö- → syönyt}.",
    moreExamples: ["juoda", "saada", "voida", "käydä"],
    note: "{hän} gets no long vowel: {hän syö}. {tehdä} and {nähdä} are irregular: {teen, tein, tehnyt} and {näen, näin, nähnyt}.",
  },
  {
    number: 3,
    endings: "{-la/-lä}, {-na/-nä}, {-ra/-rä}, {-sta/-stä}",
    stemRule: "Drop the ending and add {-e}: {tulla → tule-, mennä → mene-, purra → pure-, nousta → nouse-}.",
    gradation: "Weak grade in the infinitive, strong grade in the stem: {ajatella → ajattelen}.",
    example: "tulla",
    meaning: "to come",
    present: ["tulen", "tulet", "tulee", "tulemme", "tulette", "tulevat"],
    negative: "en tule",
    past: "tulin",
    pastRule: "Replace the {-e} of the stem with {-i-}: {tule- → tulin}.",
    pastParticiple: "tullut",
    pastParticipleRule:
      "The {n} of {-nut/-nyt} becomes the consonant of the ending: {tullut, mennyt, purrut, noussut}.",
    moreExamples: ["mennä", "purra", "nousta", "opiskella"],
    note: null,
  },
  {
    number: 4,
    endings: "{-ata/-ätä}, {-ota/-ötä}, {-uta/-ytä}",
    stemRule: "Drop {-ta/-tä} and add {-a/-ä}: {haluta → halua-, pelata → pelaa-}.",
    gradation: "Weak grade in the infinitive, strong grade in the stem: {tavata → tapaan, pelätä → pelkään}.",
    example: "haluta",
    meaning: "to want",
    present: ["haluan", "haluat", "haluaa", "haluamme", "haluatte", "haluavat"],
    negative: "en halua",
    past: "halusin",
    pastRule: "Replace the last vowel of the stem with {-si-}: {halua- → halusin, pelaa- → pelasin}.",
    pastParticiple: "halunnut",
    pastParticipleRule: "Drop {-ta/-tä} and add {-nnut/-nnyt}: {halunnut, pelannut}.",
    moreExamples: ["pelata", "tavata", "osata"],
    note: "Stems that end in {-aa/-ää} don't get a longer vowel in {hän}: {hän pelaa}.",
  },
  {
    number: 5,
    endings: "{-ita/-itä}",
    stemRule: "Drop {-ta/-tä} and add {-tse}: {tarvita → tarvitse-}.",
    gradation: null,
    example: "tarvita",
    meaning: "to need",
    present: ["tarvitsen", "tarvitset", "tarvitsee", "tarvitsemme", "tarvitsette", "tarvitsevat"],
    negative: "en tarvitse",
    past: "tarvitsin",
    pastRule: "Replace the {-e} of the stem with {-i-}: {tarvitse- → tarvitsin}.",
    pastParticiple: "tarvinnut",
    pastParticipleRule: "Drop {-ta/-tä} and add {-nnut/-nnyt}: {tarvinnut}.",
    moreExamples: ["valita", "häiritä"],
    note: null,
  },
  {
    number: 6,
    endings: "{-eta/-etä}",
    stemRule: "Drop {-ta/-tä} and add {-ne}: {vanheta → vanhene-}.",
    gradation: "Weak grade in the infinitive, strong grade in the stem: {lämmetä → lämpenen, paeta → pakenen}.",
    example: "vanheta",
    meaning: "to grow old",
    present: ["vanhenen", "vanhenet", "vanhenee", "vanhenemme", "vanhenette", "vanhenevat"],
    negative: "en vanhene",
    past: "vanhenin",
    pastRule: "Replace the {-e} of the stem with {-i-}: {vanhene- → vanhenin}.",
    pastParticiple: "vanhennut",
    pastParticipleRule: "Drop {-ta/-tä} and add {-nnut/-nnyt}: {vanhennut}.",
    moreExamples: ["lämmetä", "paeta"],
    note: "Not every {-eta/-etä} verb is in group 6. Some are in group 4 ({katketa → katkean}), so the ending alone doesn't decide.",
  },
];

/**
 * Splits an explanation into its English and Finnish parts:
 * "Drop {-a/-ä}." -> [{ text: "Drop ", fi: false }, { text: "-a/-ä", fi: true }, { text: ".", fi: false }]
 */
export function segments(text) {
  return text
    .split(/[{}]/)
    .map((part, i) => ({ text: part, fi: i % 2 === 1 }))
    .filter((s) => s.text !== "");
}

/**
 * Presentation model of the verb groups page. The selected group follows the URL hash (via nav).
 * @param {{ group: () => number }} nav
 */
export function createVerbGroupsModel(nav) {
  const selected = () => VERB_GROUPS[nav.group() - 1];
  const isSelected = (number) => nav.group() === number;

  return { intro: INTRO, persons: PERSONS, groups: VERB_GROUPS, selected, isSelected };
}
