// Тесты работают на SQLite в памяти — ничего не пишут на диск
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret';
process.env.ALLOW_SIGNUP = 'true';
