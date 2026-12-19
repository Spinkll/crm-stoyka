"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.I18nExceptionFilter = void 0;
exports.langOf = langOf;
exports.tr = tr;
exports.validationExceptionFactory = validationExceptionFactory;
const common_1 = require("@nestjs/common");
const UK = {
    'Введите пароль': 'Введіть пароль',
    'Владельца может изменить только он сам': 'Власника може змінити лише він сам',
    'Возврат возможен только для оплаченного заказа': 'Повернення можливе лише для оплаченого замовлення',
    'Выберите тип заведения': 'Оберіть тип закладу',
    'Добавьте хотя бы одну позицию': 'Додайте хоча б одну позицію',
    'Заказ не найден': 'Замовлення не знайдено',
    'Заказ отменён': 'Замовлення скасовано',
    'Заказ уже оплачен': 'Замовлення вже оплачено',
    'Запись не найдена': 'Запис не знайдено',
    'Запись отменена': 'Запис скасовано',
    'Запись уже оплачена': 'Запис уже оплачено',
    'Запись уже оплачена. Чтобы отменить — сделайте возврат чека.': 'Запис уже оплачено. Щоб скасувати — оформіть повернення чека.',
    'Категория не найдена': 'Категорію не знайдено',
    'Клиент не найден': 'Клієнта не знайдено',
    'Клиент с этим телефоном уже есть: {name}': 'Клієнт із цим телефоном уже є: {name}',
    'Название заведения — минимум 2 символа': 'Назва закладу — щонайменше 2 символи',
    'Назначать администраторов может только владелец': 'Призначати адміністраторів може лише власник',
    'Не найдено': 'Не знайдено',
    'Неверный email или пароль': 'Невірний email або пароль',
    'Недостаточно прав для этого действия': 'Недостатньо прав для цієї дії',
    'Некорректная дата': 'Некоректна дата',
    'Некорректный период': 'Некоректний період',
    'Нельзя отключить этого пользователя': 'Не можна вимкнути цього користувача',
    'Нечего оплачивать': 'Немає чого оплачувати',
    'Онлайн-запись для этого заведения не найдена': 'Онлайн-запис для цього закладу не знайдено',
    'Оплаченный заказ нельзя изменить': 'Оплачене замовлення не можна змінити',
    'Оплаченный заказ отменяется через возврат': 'Оплачене замовлення скасовується через повернення',
    'Пароль — минимум 6 символов': 'Пароль — щонайменше 6 символів',
    'По записи есть чек — её можно только отменить через возврат': 'За записом є чек — його можна лише скасувати через повернення',
    'Позиция каталога не найдена': 'Позицію каталогу не знайдено',
    'Позиция не найдена': 'Позицію не знайдено',
    'Пользователь с таким email уже зарегистрирован': 'Користувач із таким email уже зареєстрований',
    'Укажите дату и сумму': 'Вкажіть дату й суму',
    'Занятие не найдено': 'Заняття не знайдено',
    'Смена уже открыта': 'Зміну вже відкрито',
    'Занятие уже началось': 'Заняття вже почалося',
    'Вы уже записаны на это занятие': 'Ви вже записані на це заняття',
    'Свободных мест не осталось': 'Вільних місць не залишилося',
    'Сначала откройте смену': 'Спочатку відкрийте зміну',
    'Открытой смены нет': 'Відкритої зміни немає',
    'Укажите название, дату и время': 'Вкажіть назву, дату й час',
    'На занятии уже отмечены посетители — его можно только отменить': 'На занятті вже відмічені відвідувачі — його можна лише скасувати',
    'Занятие отменено': 'Заняття скасовано',
    'Клиент уже записан на это занятие': 'Клієнт уже записаний на це заняття',
    'Мест нет: все {n} заняты': 'Місць немає: усі {n} зайняті',
    'Абонемент продаётся только клиенту — выберите клиента': 'Абонемент продається лише клієнту — оберіть клієнта',
    'Абонемент не найден': 'Абонемент не знайдено',
    'Заморозить можно только действующий абонемент': 'Заморозити можна лише чинний абонемент',
    'Можно заморозить не больше чем на {n} дн.': 'Можна заморозити не більше ніж на {n} дн.',
    'Абонемент не заморожен': 'Абонемент не заморожений',
    'Клиент уже отмечен сегодня в {time}': 'Клієнта вже відмічено сьогодні о {time}',
    'Абонемент заморожен до {date}': 'Абонемент заморожено до {date}',
    'Абонемент начнёт действовать {date}': 'Абонемент почне діяти {date}',
    'Посещения по абонементу закончились': 'Відвідування за абонементом закінчилися',
    'Абонемент закончился {date}': 'Абонемент закінчився {date}',
    'У клиента нет абонемента': 'У клієнта немає абонемента',
    'Регистрация новых заведений закрыта': 'Реєстрацію нових закладів закрито',
    'Проверьте поле «{field}»': 'Перевірте поле «{field}»',
    'Сессия истекла, войдите снова': 'Сесія завершилася, увійдіть знову',
    'Сотрудник не найден': 'Працівника не знайдено',
    'Требуется вход в систему': 'Потрібно увійти в систему',
    'У мастера уже есть запись на {time} — выберите другое время': 'У майстра вже є запис на {time} — оберіть інший час',
    'Укажите ваше имя': 'Вкажіть ваше ім’я',
    'Укажите имя': 'Вкажіть ім’я',
    'Укажите имя клиента': 'Вкажіть ім’я клієнта',
    'Укажите имя сотрудника': 'Вкажіть ім’я працівника',
    'Укажите корректный email': 'Вкажіть коректний email',
    'Укажите мастера, услугу, дату и время': 'Вкажіть майстра, послугу, дату й час',
    'Укажите период: from и to в формате YYYY-MM-DD': 'Вкажіть період: from і to у форматі YYYY-MM-DD',
    'Укажите телефон': 'Вкажіть телефон',
    'Услуга не найдена': 'Послугу не знайдено',
    'Чтобы завершить запись, проведите оплату': 'Щоб завершити запис, проведіть оплату',
    'Это время уже занято — выберите другое': 'Цей час уже зайнятий — оберіть інший',
    'Этот email уже используется': 'Цей email уже використовується',
};
const EN = {
    'Введите пароль': 'Enter your password',
    'Владельца может изменить только он сам': 'Only the owner can edit the owner’s profile',
    'Возврат возможен только для оплаченного заказа': 'Only paid orders can be refunded',
    'Выберите тип заведения': 'Choose a business type',
    'Добавьте хотя бы одну позицию': 'Add at least one item',
    'Заказ не найден': 'Order not found',
    'Заказ отменён': 'The order is cancelled',
    'Заказ уже оплачен': 'The order is already paid',
    'Запись не найдена': 'Appointment not found',
    'Запись отменена': 'The appointment is cancelled',
    'Запись уже оплачена': 'The appointment is already paid',
    'Запись уже оплачена. Чтобы отменить — сделайте возврат чека.': 'The appointment is already paid. To cancel it, refund the receipt.',
    'Категория не найдена': 'Category not found',
    'Клиент не найден': 'Client not found',
    'Клиент с этим телефоном уже есть: {name}': 'A client with this phone number already exists: {name}',
    'Название заведения — минимум 2 символа': 'The business name needs at least 2 characters',
    'Назначать администраторов может только владелец': 'Only the owner can make someone an administrator',
    'Не найдено': 'Not found',
    'Неверный email или пароль': 'Wrong email or password',
    'Недостаточно прав для этого действия': 'You don’t have permission to do this',
    'Некорректная дата': 'Invalid date',
    'Некорректный период': 'Invalid period',
    'Нельзя отключить этого пользователя': 'This user can’t be deactivated',
    'Нечего оплачивать': 'Nothing to pay for',
    'Онлайн-запись для этого заведения не найдена': 'Online booking for this business was not found',
    'Оплаченный заказ нельзя изменить': 'A paid order can’t be changed',
    'Оплаченный заказ отменяется через возврат': 'To cancel a paid order, refund it',
    'Пароль — минимум 6 символов': 'The password needs at least 6 characters',
    'По записи есть чек — её можно только отменить через возврат': 'This appointment has a receipt; cancel it with a refund instead',
    'Позиция каталога не найдена': 'Catalogue item not found',
    'Позиция не найдена': 'Item not found',
    'Пользователь с таким email уже зарегистрирован': 'A user with this email is already registered',
    'Укажите дату и сумму': 'Enter a date and an amount',
    'Занятие не найдено': 'Class not found',
    'Смена уже открыта': 'A shift is already open',
    'Занятие уже началось': 'The class has already started',
    'Вы уже записаны на это занятие': 'You’re already booked for this class',
    'Свободных мест не осталось': 'No spots left',
    'Сначала откройте смену': 'Open a shift first',
    'Открытой смены нет': 'There is no open shift',
    'Укажите название, дату и время': 'Enter a name, date and time',
    'На занятии уже отмечены посетители — его можно только отменить': 'Attendance has already been marked for this class; you can only cancel it',
    'Занятие отменено': 'The class is cancelled',
    'Клиент уже записан на это занятие': 'This client is already booked for the class',
    'Мест нет: все {n} заняты': 'The class is full: all {n} spots are taken',
    'Абонемент продаётся только клиенту — выберите клиента': 'Memberships can only be sold to a client. Choose a client.',
    'Абонемент не найден': 'Membership not found',
    'Заморозить можно только действующий абонемент': 'Only an active membership can be frozen',
    'Можно заморозить не больше чем на {n} дн.': 'It can be frozen for {n} days at most',
    'Абонемент не заморожен': 'The membership isn’t frozen',
    'Клиент уже отмечен сегодня в {time}': 'Already checked in today at {time}',
    'Абонемент заморожен до {date}': 'The membership is frozen until {date}',
    'Абонемент начнёт действовать {date}': 'The membership starts on {date}',
    'Посещения по абонементу закончились': 'No visits left on the membership',
    'Абонемент закончился {date}': 'The membership expired on {date}',
    'У клиента нет абонемента': 'This client has no membership',
    'Регистрация новых заведений закрыта': 'New business sign-ups are closed',
    'Проверьте поле «{field}»': 'Check the “{field}” field',
    'Сессия истекла, войдите снова': 'Your session has expired, please log in again',
    'Сотрудник не найден': 'Staff member not found',
    'Требуется вход в систему': 'Please log in',
    'У мастера уже есть запись на {time} — выберите другое время': 'This specialist already has an appointment at {time}. Choose another time.',
    'Укажите ваше имя': 'Enter your name',
    'Укажите имя': 'Enter a name',
    'Укажите имя клиента': 'Enter the client’s name',
    'Укажите имя сотрудника': 'Enter the staff member’s name',
    'Укажите корректный email': 'Enter a valid email',
    'Укажите мастера, услугу, дату и время': 'Choose a specialist, service, date and time',
    'Укажите период: from и to в формате YYYY-MM-DD': 'Set the period: from and to as YYYY-MM-DD',
    'Укажите телефон': 'Enter a phone number',
    'Услуга не найдена': 'Service not found',
    'Чтобы завершить запись, проведите оплату': 'Take payment to complete the appointment',
    'Это время уже занято — выберите другое': 'This time is already taken. Choose another one.',
    'Этот email уже используется': 'This email is already in use',
};
const DICTS = { ru: {}, uk: UK, en: EN };
function langOf(req) {
    const header = String(req?.headers?.['accept-language'] ?? '').toLowerCase();
    for (const part of header.split(',')) {
        const code = part.trim().slice(0, 2);
        if (code === 'uk' || code === 'en' || code === 'ru')
            return code;
    }
    return 'en';
}
const LOCALES = { ru: 'ru-RU', uk: 'uk-UA', en: 'en-GB' };
function formatParam(lang, v) {
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
        return new Intl.DateTimeFormat(LOCALES[lang], { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(v + 'T00:00:00Z'));
    }
    return String(v);
}
function tr(lang, key, params) {
    let s = DICTS[lang][key] ?? key;
    if (params)
        for (const [k, v] of Object.entries(params))
            s = s.split(`{${k}}`).join(formatParam(lang, v));
    return s;
}
let I18nExceptionFilter = class I18nExceptionFilter {
    catch(ex, host) {
        const ctx = host.switchToHttp();
        const res = ctx.getResponse();
        const status = ex.getStatus();
        const body = ex.getResponse();
        const lang = langOf(ctx.getRequest());
        const out = typeof body === 'string' ? { message: body } : { ...body };
        const params = out.params;
        delete out.params;
        const translate = (m) => (typeof m === 'string' ? tr(lang, m, params) : m);
        out.message = Array.isArray(out.message) ? out.message.map(translate) : translate(out.message);
        out.statusCode ??= status;
        res.status(status).json(out);
    }
};
exports.I18nExceptionFilter = I18nExceptionFilter;
exports.I18nExceptionFilter = I18nExceptionFilter = __decorate([
    (0, common_1.Catch)(common_1.HttpException)
], I18nExceptionFilter);
function validationExceptionFactory(errors) {
    const first = (list) => {
        for (const e of list) {
            const msg = e.constraints && Object.values(e.constraints)[0];
            if (msg)
                return { field: e.property, message: msg };
            const nested = e.children?.length ? first(e.children) : null;
            if (nested)
                return nested;
        }
        return null;
    };
    const f = first(errors);
    if (!f)
        return new common_1.BadRequestException('Проверьте поле «{field}»');
    if (/[А-Яа-яЁё]/.test(f.message))
        return new common_1.BadRequestException(f.message);
    return new common_1.BadRequestException({ message: 'Проверьте поле «{field}»', params: { field: f.field } });
}
//# sourceMappingURL=i18n.js.map