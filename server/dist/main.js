"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("./env");
require("reflect-metadata");
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const fs_1 = require("fs");
const path_1 = require("path");
const app_module_1 = require("./app.module");
const setup_app_1 = require("./setup-app");
async function bootstrap() {
    if (!process.env.DATABASE_URL && !process.env.DB_PATH)
        (0, fs_1.mkdirSync)((0, path_1.join)(process.cwd(), 'data'), { recursive: true });
    if (!process.env.JWT_SECRET)
        common_1.Logger.warn('JWT_SECRET не задан — используется тестовый ключ. Задайте его в продакшене.', 'Bootstrap');
    const app = await core_1.NestFactory.create(app_module_1.AppModule);
    (0, setup_app_1.configureApp)(app);
    const port = Number(process.env.PORT) || 3000;
    await app.listen(port);
    common_1.Logger.log(`CRM запущена: http://localhost:${port}`, 'Bootstrap');
}
bootstrap();
//# sourceMappingURL=main.js.map