"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.STAFF_COLORS = exports.PRESETS = exports.pick = void 0;
const L = (ru, uk, en) => [ru, uk, en];
const pick = (v, locale) => v[locale === 'uk' ? 1 : locale === 'en' ? 2 : 0];
exports.pick = pick;
const week = (open, close, weekendOpen = open, weekendClose = close, sundayOff = false) => [
    ...Array.from({ length: 5 }, () => ({ open, close, off: false })),
    { open: weekendOpen, close: weekendClose, off: false },
    { open: weekendOpen, close: weekendClose, off: sundayOff },
];
const bookingModules = { schedule: true, pos: true, kitchen: false, loyalty: true, onlineBooking: true };
const foodModules = { schedule: false, pos: true, kitchen: true, loyalty: true, onlineBooking: false };
exports.PRESETS = {
    barbershop: {
        label: L('Барбершоп', 'Барбершоп', 'Barbershop'),
        modules: bookingModules,
        hours: week('10:00', '21:00', '10:00', '20:00'),
        staffPosition: L('Барбер', 'Барбер', 'Barber'),
        demoStaff: L(['Артём', 'Дмитрий', 'Олег'], ['Артем', 'Дмитро', 'Олег'], ['Artem', 'Dmytro', 'Oleh']),
        categories: [
            {
                name: L('Стрижки', 'Стрижки', 'Haircuts'),
                kind: 'service',
                items: [
                    { name: L('Мужская стрижка', 'Чоловіча стрижка', 'Men’s haircut'), price: 550, duration: 45 },
                    { name: L('Стрижка машинкой', 'Стрижка машинкою', 'Clipper cut'), price: 350, duration: 30 },
                    { name: L('Детская стрижка', 'Дитяча стрижка', 'Kids’ haircut'), price: 400, duration: 40 },
                    { name: L('Fade', 'Fade', 'Fade'), price: 600, duration: 60 },
                ],
            },
            {
                name: L('Борода', 'Борода', 'Beard'),
                kind: 'service',
                items: [
                    { name: L('Моделирование бороды', 'Моделювання бороди', 'Beard trim'), price: 350, duration: 30 },
                    { name: L('Королевское бритьё', 'Королівське гоління', 'Royal shave'), price: 450, duration: 40 },
                    { name: L('Камуфляж седины', 'Камуфляж сивини', 'Grey blending'), price: 400, duration: 30 },
                ],
            },
            {
                name: L('Комплексы', 'Комплекси', 'Combos'),
                kind: 'service',
                items: [
                    { name: L('Стрижка + борода', 'Стрижка + борода', 'Haircut + beard'), price: 800, duration: 75 },
                    { name: L('Отец + сын', 'Батько + син', 'Father + son'), price: 850, duration: 80 },
                ],
            },
            {
                name: L('Косметика', 'Косметика', 'Products'),
                kind: 'product',
                items: [
                    { name: L('Помада для укладки', 'Помада для укладання', 'Styling pomade'), price: 450, stock: 12, cost: 260 },
                    { name: L('Масло для бороды', 'Олія для бороди', 'Beard oil'), price: 380, stock: 8, cost: 200 },
                    { name: L('Шампунь для волос', 'Шампунь для волосся', 'Hair shampoo'), price: 520, stock: 6, cost: 300 },
                ],
            },
        ],
    },
    spa: {
        label: L('SPA-салон', 'SPA-салон', 'Spa'),
        modules: bookingModules,
        hours: week('09:00', '21:00'),
        staffPosition: L('Мастер', 'Майстер', 'Specialist'),
        demoStaff: L(['Марина', 'Елена', 'Ирина'], ['Марина', 'Олена', 'Ірина'], ['Maryna', 'Olena', 'Iryna']),
        categories: [
            {
                name: L('Массаж', 'Масаж', 'Massage'),
                kind: 'service',
                items: [
                    { name: L('Классический массаж, 60 мин', 'Класичний масаж, 60 хв', 'Classic massage, 60 min'), price: 1200, duration: 60 },
                    { name: L('Релакс-массаж, 90 мин', 'Релакс-масаж, 90 хв', 'Relaxing massage, 90 min'), price: 1650, duration: 90 },
                    { name: L('Массаж спины, 30 мин', 'Масаж спини, 30 хв', 'Back massage, 30 min'), price: 700, duration: 30 },
                    { name: L('Стоун-терапия', 'Стоун-терапія', 'Hot stone therapy'), price: 1500, duration: 75 },
                ],
            },
            {
                name: L('Уход за лицом', 'Догляд за обличчям', 'Facials'),
                kind: 'service',
                items: [
                    { name: L('Чистка лица', 'Чистка обличчя', 'Facial cleansing'), price: 1100, duration: 60 },
                    { name: L('Увлажняющий уход', 'Зволожувальний догляд', 'Hydrating facial'), price: 950, duration: 45 },
                ],
            },
            {
                name: L('SPA-программы', 'SPA-програми', 'Spa programmes'),
                kind: 'service',
                items: [
                    { name: L('Программа «Для двоих»', 'Програма «Для двох»', 'Couples programme'), price: 3500, duration: 120 },
                    { name: L('Обёртывание', 'Обгортання', 'Body wrap'), price: 1300, duration: 60 },
                ],
            },
            {
                name: L('Косметика', 'Косметика', 'Products'),
                kind: 'product',
                items: [
                    { name: L('Масло для массажа', 'Олія для масажу', 'Massage oil'), price: 600, stock: 10, cost: 320 },
                    { name: L('Крем для лица', 'Крем для обличчя', 'Face cream'), price: 850, stock: 5, cost: 450 },
                ],
            },
        ],
    },
    beauty: {
        label: L('Салон красоты', 'Салон краси', 'Beauty salon'),
        modules: bookingModules,
        hours: week('09:00', '20:00', '10:00', '18:00', true),
        staffPosition: L('Мастер', 'Майстер', 'Specialist'),
        demoStaff: L(['Анна', 'Ольга', 'Светлана'], ['Анна', 'Ольга', 'Світлана'], ['Anna', 'Olha', 'Svitlana']),
        categories: [
            {
                name: L('Ногти', 'Нігті', 'Nails'),
                kind: 'service',
                items: [
                    { name: L('Маникюр', 'Манікюр', 'Manicure'), price: 500, duration: 60 },
                    { name: L('Маникюр + гель-лак', 'Манікюр + гель-лак', 'Manicure + gel polish'), price: 750, duration: 90 },
                    { name: L('Педикюр', 'Педикюр', 'Pedicure'), price: 850, duration: 90 },
                ],
            },
            {
                name: L('Брови и ресницы', 'Брови та вії', 'Brows and lashes'),
                kind: 'service',
                items: [
                    { name: L('Коррекция бровей', 'Корекція брів', 'Brow shaping'), price: 300, duration: 30 },
                    { name: L('Ламинирование ресниц', 'Ламінування вій', 'Lash lift'), price: 700, duration: 60 },
                    { name: L('Наращивание ресниц', 'Нарощування вій', 'Lash extensions'), price: 950, duration: 120 },
                ],
            },
            {
                name: L('Волосы', 'Волосся', 'Hair'),
                kind: 'service',
                items: [
                    { name: L('Женская стрижка', 'Жіноча стрижка', 'Women’s haircut'), price: 650, duration: 60 },
                    { name: L('Окрашивание', 'Фарбування', 'Colouring'), price: 1800, duration: 150 },
                ],
            },
        ],
    },
    cafe: {
        label: L('Кафе', 'Кафе', 'Café'),
        modules: foodModules,
        hours: week('08:00', '22:00', '09:00', '23:00'),
        staffPosition: L('Официант', 'Офіціант', 'Waiter'),
        demoStaff: L(['Катя', 'Максим', 'Влад'], ['Катя', 'Максим', 'Влад'], ['Kateryna', 'Maksym', 'Vlad']),
        categories: [
            {
                name: L('Завтраки', 'Сніданки', 'Breakfast'),
                kind: 'product',
                items: [
                    { name: L('Сырники со сметаной', 'Сирники зі сметаною', 'Syrniki with sour cream'), price: 165, cost: 55 },
                    { name: L('Омлет с овощами', 'Омлет з овочами', 'Vegetable omelette'), price: 145, cost: 45 },
                    { name: L('Брускетта с лососем', 'Брускета з лососем', 'Salmon bruschetta'), price: 210, cost: 95 },
                ],
            },
            {
                name: L('Супы', 'Супи', 'Soups'),
                kind: 'product',
                items: [
                    { name: L('Борщ с пампушками', 'Борщ з пампушками', 'Borscht with pampushky'), price: 135, cost: 40 },
                    { name: L('Крем-суп из грибов', 'Крем-суп з грибів', 'Mushroom cream soup'), price: 140, cost: 45 },
                ],
            },
            {
                name: L('Горячее', 'Гаряче', 'Mains'),
                kind: 'product',
                items: [
                    { name: L('Паста карбонара', 'Паста карбонара', 'Pasta carbonara'), price: 220, cost: 75 },
                    { name: L('Куриное филе гриль', 'Куряче філе гриль', 'Grilled chicken breast'), price: 245, cost: 90 },
                    { name: L('Бургер с говядиной', 'Бургер з яловичиною', 'Beef burger'), price: 265, cost: 110 },
                ],
            },
            {
                name: L('Салаты', 'Салати', 'Salads'),
                kind: 'product',
                items: [
                    { name: L('Цезарь с курицей', 'Цезар з куркою', 'Chicken Caesar'), price: 195, cost: 70 },
                    { name: L('Греческий', 'Грецький', 'Greek salad'), price: 170, cost: 60 },
                ],
            },
            {
                name: L('Десерты', 'Десерти', 'Desserts'),
                kind: 'product',
                items: [
                    { name: L('Чизкейк', 'Чизкейк', 'Cheesecake'), price: 115, cost: 40 },
                    { name: L('Тирамису', 'Тірамісу', 'Tiramisu'), price: 125, cost: 45 },
                ],
            },
            {
                name: L('Напитки', 'Напої', 'Drinks'),
                kind: 'product',
                items: [
                    { name: L('Лимонад', 'Лимонад', 'Lemonade'), price: 85, cost: 20 },
                    { name: L('Капучино', 'Капучино', 'Cappuccino'), price: 70, cost: 18 },
                    { name: L('Чай в чайнике', 'Чай у чайнику', 'Pot of tea'), price: 80, cost: 12 },
                ],
            },
        ],
    },
    coffee: {
        label: L('Кофейня', 'Кав’ярня', 'Coffee shop'),
        modules: foodModules,
        hours: week('07:30', '21:00', '08:30', '21:00'),
        staffPosition: L('Бариста', 'Бариста', 'Barista'),
        demoStaff: L(['Соня', 'Тарас'], ['Соня', 'Тарас'], ['Sofiia', 'Taras']),
        categories: [
            {
                name: L('Кофе', 'Кава', 'Coffee'),
                kind: 'product',
                items: [
                    { name: L('Эспрессо', 'Еспресо', 'Espresso'), price: 45, cost: 10 },
                    { name: L('Американо', 'Американо', 'Americano'), price: 50, cost: 10 },
                    { name: L('Капучино', 'Капучино', 'Cappuccino'), price: 65, cost: 16 },
                    { name: L('Латте', 'Лате', 'Latte'), price: 70, cost: 18 },
                    { name: L('Флэт уайт', 'Флет вайт', 'Flat white'), price: 75, cost: 20 },
                    { name: L('Раф ванильный', 'Раф ванільний', 'Vanilla raf'), price: 85, cost: 24 },
                ],
            },
            {
                name: L('Не кофе', 'Не кава', 'Not coffee'),
                kind: 'product',
                items: [
                    { name: L('Какао', 'Какао', 'Cocoa'), price: 60, cost: 15 },
                    { name: L('Матча латте', 'Матча лате', 'Matcha latte'), price: 90, cost: 28 },
                    { name: L('Чай', 'Чай', 'Tea'), price: 45, cost: 6 },
                ],
            },
            {
                name: L('Выпечка', 'Випічка', 'Bakery'),
                kind: 'product',
                items: [
                    { name: L('Круассан', 'Круасан', 'Croissant'), price: 55, cost: 20, stock: 20 },
                    { name: L('Синнабон', 'Синабон', 'Cinnamon roll'), price: 75, cost: 25, stock: 12 },
                    { name: L('Сэндвич с курицей', 'Сендвіч з куркою', 'Chicken sandwich'), price: 110, cost: 45, stock: 10 },
                ],
            },
            {
                name: L('Десерты', 'Десерти', 'Desserts'),
                kind: 'product',
                items: [
                    { name: L('Чизкейк', 'Чизкейк', 'Cheesecake'), price: 95, cost: 35, stock: 8 },
                    { name: L('Брауни', 'Брауні', 'Brownie'), price: 70, cost: 22, stock: 10 },
                ],
            },
        ],
    },
    gym: {
        label: L('Спортзал', 'Спортзал', 'Gym'),
        modules: { schedule: true, pos: true, kitchen: false, loyalty: false, onlineBooking: true, memberships: true, classes: true },
        hours: week('07:00', '22:00', '09:00', '20:00'),
        staffPosition: L('Тренер', 'Тренер', 'Trainer'),
        demoStaff: L(['Максим', 'Андрей', 'Юлия'], ['Максим', 'Андрій', 'Юлія'], ['Maksym', 'Andrii', 'Yuliia']),
        categories: [
            {
                name: L('Абонементы', 'Абонементи', 'Memberships'),
                kind: 'membership',
                items: [
                    { name: L('Безлимит, 1 месяц', 'Безліміт, 1 місяць', 'Unlimited, 1 month'), price: 900, validDays: 30, visits: null, freezeDays: 7 },
                    { name: L('Безлимит, 3 месяца', 'Безліміт, 3 місяці', 'Unlimited, 3 months'), price: 2400, validDays: 90, visits: null, freezeDays: 14 },
                    { name: L('Безлимит, год', 'Безліміт, рік', 'Unlimited, 1 year'), price: 8000, validDays: 365, visits: null, freezeDays: 30 },
                    { name: L('12 тренировок', '12 тренувань', '12 visits'), price: 700, validDays: 45, visits: 12, freezeDays: 7 },
                    { name: L('8 тренировок', '8 тренувань', '8 visits'), price: 520, validDays: 30, visits: 8, freezeDays: 0 },
                    { name: L('Студенческий безлимит', 'Студентський безліміт', 'Student unlimited'), price: 700, validDays: 30, visits: null, freezeDays: 0 },
                    { name: L('Разовое посещение', 'Разове відвідування', 'Single visit'), price: 120, validDays: 1, visits: 1, freezeDays: 0 },
                ],
            },
            {
                name: L('Персональные тренировки', 'Персональні тренування', 'Personal training'),
                kind: 'service',
                items: [
                    { name: L('Персональная тренировка', 'Персональне тренування', 'Personal training session'), price: 500, duration: 60 },
                    { name: L('Сплит-тренировка на двоих', 'Спліт-тренування на двох', 'Partner training (2 people)'), price: 750, duration: 60 },
                    { name: L('Составление программы', 'Складання програми', 'Training plan'), price: 400, duration: 45 },
                ],
            },
            {
                name: L('Бар', 'Бар', 'Bar'),
                kind: 'product',
                items: [
                    { name: L('Вода 0,5 л', 'Вода 0,5 л', 'Water 0.5 L'), price: 25, stock: 48, cost: 10 },
                    { name: L('Изотоник', 'Ізотонік', 'Sports drink'), price: 55, stock: 24, cost: 28 },
                    { name: L('Протеиновый батончик', 'Протеїновий батончик', 'Protein bar'), price: 75, stock: 20, cost: 40 },
                    { name: L('Протеиновый коктейль', 'Протеїновий коктейль', 'Protein shake'), price: 90, cost: 35 },
                    { name: L('Аренда полотенца', 'Оренда рушника', 'Towel rental'), price: 30 },
                ],
            },
        ],
    },
    other: {
        label: L('Другое', 'Інше', 'Other'),
        modules: { schedule: true, pos: true, kitchen: false, loyalty: true, onlineBooking: false },
        hours: week('09:00', '19:00', '10:00', '16:00', true),
        staffPosition: L('Сотрудник', 'Працівник', 'Staff member'),
        demoStaff: L(['Сотрудник 1', 'Сотрудник 2'], ['Працівник 1', 'Працівник 2'], ['Staff 1', 'Staff 2']),
        categories: [
            { name: L('Услуги', 'Послуги', 'Services'), kind: 'service', items: [{ name: L('Консультация', 'Консультація', 'Consultation'), price: 500, duration: 60 }] },
            { name: L('Товары', 'Товари', 'Products'), kind: 'product', items: [] },
        ],
    },
};
exports.STAFF_COLORS = ['#3D6FD9', '#E0812B', '#2F9E6B', '#B84FC2', '#D64545', '#1F9BB0', '#8A6D3B', '#5B5FC7'];
//# sourceMappingURL=presets.js.map