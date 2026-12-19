/**
 * Подхватываем .env из папки server или корня проекта (встроено в Node 20.12+).
 * Импортируется первым в main.ts — до чтения конфигурации базы.
 */
for (const file of ['.env', '../.env']) {
  try {
    (process as any).loadEnvFile?.(file);
    break;
  } catch {
    /* файла нет — пропускаем */
  }
}
