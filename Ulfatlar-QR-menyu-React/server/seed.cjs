// Birinchi ishga tushirishda data/db.json shu ma'lumotlardan yaratiladi.
// Admin: login "admin", parol "admin123" — kirgandan keyin Sozlamalardan almashtiring.
const img = (id) => `https://images.unsplash.com/${id}?w=900&q=70&auto=format&fit=crop`;

const categories = [
  { id: 'c_kabob', order: 1, name: { uz: 'Kaboblar', ru: 'Шашлыки', en: 'Kebabs' }, image: img('photo-1555939594-58d7cb561ad1') },
  { id: 'c_milliy', order: 2, name: { uz: 'Milliy taomlar', ru: 'Национальные блюда', en: 'National dishes' }, image: img('photo-1504674900247-0877df9cc836') },
  { id: 'c_steyk', order: 3, name: { uz: 'Steyklar', ru: 'Стейки', en: 'Steaks' }, image: img('photo-1544025162-d76694265947') },
  { id: 'c_salat', order: 4, name: { uz: 'Salatlar', ru: 'Салаты', en: 'Salads' }, image: img('photo-1512621776951-a57141f2eefd') },
  { id: 'c_shorva', order: 5, name: { uz: "Sho'rvalar", ru: 'Супы', en: 'Soups' }, image: img('photo-1547592180-85f173990554') },
  { id: 'c_ichimlik', order: 6, name: { uz: 'Ichimliklar', ru: 'Напитки', en: 'Drinks' }, image: img('photo-1544145945-f90425340c7e') },
  { id: 'c_choy', order: 7, name: { uz: 'Choylar', ru: 'Чаи', en: 'Teas' }, image: img('photo-1556679343-c7306c1976bc') },
  { id: 'c_desert', order: 8, name: { uz: 'Desertlar', ru: 'Десерты', en: 'Desserts' }, image: img('photo-1563805042-7684c019e1cb') },
];

let n = 0;
const P = (categoryId, uz, ru, en, price, image, extra = {}) => ({
  id: `p_seed${++n}`, categoryId, name: { uz, ru, en },
  desc: extra.desc || { uz: '', ru: '', en: '' }, price, image: image ? img(image) : '',
  available: true, popular: !!extra.popular, weight: extra.weight || '', createdAt: Date.now() - n * 1000,
});

const products = [
  P('c_kabob', "Qo'y go'shti kabob", 'Шашлык из баранины', 'Lamb kebab', 28000, 'photo-1529692236671-f1f6cf9683ba', { popular: true, weight: '1 six', desc: { uz: "Ko'mirda pishirilgan yumshoq qo'y go'shti, piyoz va ko'kat bilan", ru: 'Нежная баранина на углях с луком и зеленью', en: 'Tender charcoal-grilled lamb with onion and herbs' } }),
  P('c_kabob', 'Jigar kabob', 'Шашлык из печени', 'Liver kebab', 22000, 'photo-1603360946369-dc9bb6258143', { weight: '1 six' }),
  P('c_kabob', 'Assorti kabob', 'Ассорти шашлык', 'Kebab platter', 145000, 'photo-1555939594-58d7cb561ad1', { popular: true, weight: '4 kishilik', desc: { uz: "Qo'y, mol, tovuq va lyulya kaboblari to'plami", ru: 'Баранина, говядина, курица и люля', en: 'Lamb, beef, chicken and lula kebabs' } }),
  P('c_milliy', "To'y oshi", 'Свадебный плов', 'Wedding plov', 45000, 'photo-1633945274405-b6c8069047b0', { popular: true, weight: '400 g', desc: { uz: "Sariq sabzi, no'xat, mayiz va qazi bilan", ru: 'С жёлтой морковью, нутом, изюмом и казы', en: 'With yellow carrot, chickpeas, raisins and kazy' } }),
  P('c_milliy', 'Manti', 'Манты', 'Manti', 35000, 'photo-1534422298391-e4f8c172dddb', { weight: '5 dona' }),
  P('c_milliy', "Lag'mon", 'Лагман', 'Lagman', 38000, 'photo-1569718212165-3a8278d5f624', { weight: '450 g' }),
  P('c_steyk', 'Ribay steyk', 'Стейк Рибай', 'Ribeye steak', 185000, 'photo-1546964124-0cce460f38ef', { popular: true, weight: '300 g', desc: { uz: 'Marmar mol go‘shti, grilda sabzavotlar bilan', ru: 'Мраморная говядина с овощами гриль', en: 'Marbled beef with grilled vegetables' } }),
  P('c_steyk', 'Tovuq steyk', 'Куриный стейк', 'Chicken steak', 65000, 'photo-1598103442097-8b74394b95c6', { weight: '250 g' }),
  P('c_salat', 'Sezar salati', 'Салат Цезарь', 'Caesar salad', 42000, 'photo-1550304943-4f24f54ddde9', { weight: '280 g' }),
  P('c_salat', 'Achchiq-chuchuk', 'Ачичук', 'Achichuk', 18000, 'photo-1540189549336-e6e99c3679fe', { weight: '300 g' }),
  P('c_shorva', "Mastava", 'Мастава', 'Mastava', 30000, 'photo-1547592180-85f173990554', { weight: '400 ml' }),
  P('c_shorva', "Qo'y sho'rva", 'Шурпа', 'Lamb shurpa', 36000, 'photo-1604152135912-04a022e23696', { weight: '450 ml' }),
  P('c_ichimlik', 'Limonad (uy)', 'Домашний лимонад', 'House lemonade', 25000, 'photo-1621263764928-df1444c5e859', { weight: '1 L' }),
  P('c_ichimlik', 'Mineral suv', 'Минеральная вода', 'Mineral water', 8000, 'photo-1564419320461-6870880221ad', { weight: '0.5 L' }),
  P('c_choy', "Ko'k choy", 'Зелёный чай', 'Green tea', 6000, 'photo-1556679343-c7306c1976bc', { weight: 'choynak' }),
  P('c_choy', 'Mevali choy', 'Фруктовый чай', 'Fruit tea', 28000, 'photo-1576092768241-dec231879fc3', { popular: true, weight: '1 L' }),
  P('c_desert', 'Muzqaymoq', 'Мороженое', 'Ice cream', 22000, 'photo-1563805042-7684c019e1cb', { weight: '3 shar' }),
  P('c_desert', 'Chizkeyk', 'Чизкейк', 'Cheesecake', 32000, 'photo-1533134242443-d4fd215305ad', { weight: '150 g' }),
];

module.exports = {
  settings: {
    name: 'Ulfatlar', tagline: 'Restaurant', established: '2010', currency: "so'm",
    about: {
      uz: "Ulfatlar restorani ko'p yillik tarixga ega bo'lib, har bir mehmon o'zini alohida his qiladigan shinam maskan.",
      ru: 'Ресторан «Ulfatlar» имеет многолетнюю историю — уютное место, где каждый гость чувствует себя особенным.',
      en: 'Ulfatlar has a long history — a cozy place where every guest feels special.',
    },
    phone: '+998 90 000 00 00', address: 'Toshkent sh.', hours: '10:00 – 23:00', tables: 12,
  },
  admin: { username: 'admin', password: 'admin123' },
  banners: [
    img('photo-1414235077428-338989a2e8c0'),
    img('photo-1555939594-58d7cb561ad1'),
    img('photo-1544025162-d76694265947'),
    img('photo-1517248135467-4c7edcad34c4'),
  ],
  categories, products, orders: [], orderSeq: 1000,
};
