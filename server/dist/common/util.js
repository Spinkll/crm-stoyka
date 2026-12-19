"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orFail = orFail;
exports.normalizePhone = normalizePhone;
exports.slugify = slugify;
const common_1 = require("@nestjs/common");
function orFail(value, message = 'Не найдено') {
    if (value === null || value === undefined)
        throw new common_1.NotFoundException(message);
    return value;
}
function normalizePhone(phone) {
    if (!phone)
        return null;
    const trimmed = phone.trim();
    const digits = trimmed.replace(/\D/g, '');
    if (!digits)
        return null;
    if (digits.length === 10 && digits.startsWith('0'))
        return '+38' + digits;
    if (digits.length === 12 && digits.startsWith('380'))
        return '+' + digits;
    if (digits.length === 11 && digits.startsWith('80'))
        return '+3' + digits;
    return (trimmed.startsWith('+') ? '+' : '') + digits;
}
function slugify(input) {
    const map = {
        а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ye', ё: 'e', ж: 'zh', з: 'z', и: 'y', і: 'i',
        ї: 'yi', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f',
        х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
    };
    return (input
        .toLowerCase()
        .split('')
        .map((c) => map[c] ?? c)
        .join('')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'business');
}
//# sourceMappingURL=util.js.map