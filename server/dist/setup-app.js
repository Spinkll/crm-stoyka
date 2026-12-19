"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.configureApp = configureApp;
const common_1 = require("@nestjs/common");
const i18n_1 = require("./common/i18n");
function configureApp(app) {
    app.setGlobalPrefix('api');
    app.enableCors({ origin: process.env.CORS_ORIGIN?.split(',') ?? true });
    app.useGlobalPipes(new common_1.ValidationPipe({
        whitelist: true,
        transform: true,
        transformOptions: { enableImplicitConversion: false },
        exceptionFactory: i18n_1.validationExceptionFactory,
    }));
    app.useGlobalFilters(new i18n_1.I18nExceptionFilter());
    return app;
}
//# sourceMappingURL=setup-app.js.map