for (const file of ['.env', '../.env']) {
    try {
        process.loadEnvFile?.(file);
        break;
    }
    catch {
    }
}
//# sourceMappingURL=env.js.map