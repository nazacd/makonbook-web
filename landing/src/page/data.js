// What the page says that is the same in every language: where the buttons
// go, the school's contacts, branches, prices and published results. The
// school's figures are SAT MAKON's own, as sat-makon.uz publishes them; change
// them here when the school does.

export const APP = 'https://sat.makonbook.uz';
export const SIGN_UP = `${APP}/sign-up`;
export const SIGN_IN = `${APP}/sign-in`;
// Where the page will live (dev.makonbook.uz until it moves, deploy/DEPLOY.md):
// canonical and hreflang links must be absolute.
export const SITE = 'https://makonbook.uz';

export const LANGS = [
  { code: 'en', path: '/', label: 'EN', name: 'English', og: 'en_US' },
  { code: 'uz', path: '/uz/', label: 'UZ', name: 'Oʻzbekcha', og: 'uz_UZ' },
  { code: 'ru', path: '/ru/', label: 'RU', name: 'Русский', og: 'ru_RU' },
];

export const CONTACT = {
  phone: '+998 55 511 16 00', // no-break spaces: it never wraps
  tel: '+998555111600',
  bot: { handle: '@makonadminbot', url: 'https://t.me/makonadminbot' },
  telegram: { handle: '@sat_makon', url: 'https://t.me/sat_makon' },
  instagram: { handle: '@sat_makon_uz', url: 'https://www.instagram.com/sat_makon_uz' },
  youtube: { handle: '@sat_makon_uz', url: 'https://youtube.com/@sat_makon_uz' },
  site: { label: 'sat-makon.uz', url: 'https://sat-makon.uz' },
};

// The branches; their names are in each language's words (branches.*).
export const BRANCHES = [
  { key: 'novza', map: 'https://yandex.uz/maps/-/CPSf6Tmj' },
  { key: 'minor', map: 'https://yandex.uz/maps/-/CTSDjC0I' },
  { key: 'bukhara', map: 'https://yandex.uz/maps/?pt=64.43023,39.76359&z=17&l=map' },
  { key: 'guliston', map: 'https://maps.app.goo.gl/F7xSBxxiSqXPbN5i9' },
  { key: 'navoiy', map: 'https://maps.app.goo.gl/F6LmXdmfCEARyRbg9' },
];

// A month's fee in so'm, by format (classes.formats.* names them).
export const PRICES = [
  { key: 'group', tiers: [{ key: 'one', price: 1_000_000 }, { key: 'two', price: 1_900_000, popular: true }] },
  { key: 'small', tiers: [{ key: 'mini', price: 2_500_000 }, { key: 'pair', price: 3_000_000 }] },
  { key: 'solo', tiers: [{ key: 'solo', price: 3_500_000 }] },
];

// The digital SAT's international dates (the same list as the app's
// app/src/lib/satDates.ts): update both each year. Past dates are left out
// when the page is built, and again in the browser.
export const SAT_DATES = ['2026-12-05', '2027-03-13', '2027-05-01', '2027-06-05'];

// The SAT of 3 October 2026: SAT MAKON's students with 1500 or more.
export const OCTOBER = [
  ['Boburbek Xudayberdiyev', 1590],
  ['Tair Shamuratov', 1560],
  ['Daniel Uram', 1550],
  ['Darina Taibekova', 1550],
  ['Abubakr Mahmudov', 1540],
  ['Iroda Gapparova', 1540],
  ['Muhammad Yusuf Meliqoʻziyev', 1540],
  ['Nikita Berozin', 1540],
  ['Tolganay Ryskhozha', 1540],
  ['Doniyor B. Rustamov', 1530],
  ['Sabina Alikulova', 1520],
  ['Abdulloh Abdurahimov', 1510],
  ['Muhammadaziz Numonov', 1500],
  ['Nurymkhan Berkin', 1500],
];

// Students' stories (their words are in each language's stories.*): the
// score they started from, the one they reached and where they went.
export const STORIES = [
  { key: 'madiyar', name: 'Madiyar N.', from: 1380, to: 1560, uni: 'MIT' },
  { key: 'taisiia', name: 'Taisiia S.', from: 1420, to: 1590, uni: 'Columbia' },
  { key: 'maral', name: 'Maral Y.', from: 1100, to: 1530, uni: 'UChicago' },
  { key: 'dilnoza', name: 'Dilnoza T.', from: 1310, to: 1540, uni: 'NYU' },
  { key: 'aiym', name: 'Aiym A.', from: 1260, to: 1570, uni: 'Cornell' },
  { key: 'damira', name: 'Damira O.', from: 1240, to: 1500, uni: 'NYU Abu Dhabi' },
];

// The school's result posts (public/school/results), highest first.
export const RESULTS = [
  { file: 'taisiia-protasova', name: 'Taisiia Protasova', score: 1590 },
  { file: 'mark-sarafa', name: 'Mark Sarafa', score: 1580 },
  { file: 'aiym-aidargaliyeva', name: 'Aiym Aidargaliyeva', score: 1570 },
  { file: 'madiyar-nassipkali', name: 'Madiyar Nassipkali', score: 1560 },
  { file: 'javohirmirzo-toshov', name: 'Javohirmirzo Toshov', score: 1560 },
  { file: 'vu-thai-hung', name: 'Vu Thai Hung', score: 1560 },
  { file: 'dinara-kameledenova', name: 'Dinara Kameledenova', score: 1540 },
  { file: 'sogdiana-assatova', name: 'Sogdiana Assatova', score: 1540 },
  { file: 'maral-yermek', name: 'Maral Yermek', score: 1530 },
  { file: 'aisha-yergali', name: 'Aisha Yergali', score: 1530 },
  { file: 'aisha-zholdasbayeva', name: 'Aisha Zholdasbayeva', score: 1530 },
  { file: 'shirinabonu-toraqulova', name: 'Shirinabonu Toʻraqulova', score: 1530 },
  { file: 'shohjahon-khudoyberdiev', name: 'Shohjahon Khudoyberdiev', score: 1510 },
  { file: 'damira-tokbergen', name: 'Damira Tokbergen', score: 1510 },
  { file: 'samira-orgebassova', name: 'Samira Orgebassova', score: 1500 },
  { file: 'jaleel-gabitov', name: 'Jaleel Gabitov', score: 1500 },
  { file: 'muhammadmirzo-ochilov', name: 'Muhammadmirzo Ochilov', score: 1500 },
];

// The teachers (public/school/teachers), with the scores their posts show:
// total, math and english are SAT scores; role is the post's own label.
export const TEACHERS = [
  { file: 'farrukh', name: 'Farrukh', total: 1600 },
  { file: 'jamoliddin', name: 'Jamoliddin', total: 1600 },
  { file: 'sunnatillo-abduhakimov', name: 'Sunnatillo Abduhakimov', math: 800 },
  { file: 'ahmad', name: 'Ahmad', math: 800 },
  { file: 'xasan', name: 'Xasan', math: 800 },
  { file: 'alisher-mavlonov', name: 'Alisher Mavlonov', total: 1530, math: 800 },
  { file: 'atabek-nizamatdinov', name: 'Atabek Nizamatdinov', math: 800 },
  { file: 'javohir-rahimjanov', name: 'Javohir Rahimjanov', total: 1510, english: 730 },
  { file: 'xurshid-sobirjonov', name: 'Xurshid Sobirjonov', english: 790 },
  { file: 'shahzoda-ozodova', name: 'Shahzoda Ozodova', english: 750 },
  { file: 'sunnatjon-azizbekov', name: 'Sunnatjon Azizbekov', english: 740 },
  { file: 'ziyoda-sagdiyeva', name: 'Ziyoda Sagʻdiyeva', english: 740 },
  { file: 'dilnoza-ulugbekovna', name: 'Dilnoza Ulugbekovna', math: 800, role: 'teacher' },
  { file: 'sarvar-xolturayev', name: 'Sarvar Xolturayev', math: 800, role: 'teacher' },
  { file: 'berdaq-jaksimuratov', name: 'Berdaq Jaksimuratov', math: 800, role: 'teacher' },
  { file: 'maqsudbek-xolboyev', name: 'Maqsudbek Xolboyev', math: 800, role: 'support' },
  { file: 'munisa-rustamova', name: 'Munisa Rustamova', math: 800, role: 'support' },
  { file: 'bobur-faxriddinov', name: 'Bobur Faxriddinov', english: 740, role: 'support' },
  { file: 'sabina-habibova', name: 'Sabina Habibova', english: 740, role: 'support' },
];

// The decree the school's page links to for the SAT's standing in Uzbekistan.
export const DECREE = 'https://lex.uz/uz/docs/-5370812?ONDATE=10.08.2024';
export const SAT_REGISTRATION = 'https://satsuite.collegeboard.org/sat/registration';

// The hero's film (public/hero): a still first, then the loop where the
// connection allows it (src/main.js). Until it is made, the hero is type alone.
export const HERO = {
  video: false,
  poster: '',
  sources: [],
};
