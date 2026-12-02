"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("vitest/config");
exports.default = (0, config_1.defineConfig)({
    test: {
        globals: true,
        root: './',
        include: ['**/*.e2e-spec.ts'],
        fileParallelism: false,
        sequence: { shuffle: false, hooks: 'list' },
        pool: 'threads',
        poolOptions: { threads: { singleThread: true } },
        env: {
            NODE_ENV: 'test',
            DB_USER: process.env.DB_USER ?? 'app',
            DB_PASSWORD: process.env.DB_PASSWORD ?? 'test',
            DB_HOST_PORT: process.env.DB_HOST_PORT ?? '5435',
            JWT_SECRET: 'clave_de_pruebas_jwt_minimo_32_caracteres_000',
            JWT_EXPIRES_IN: '1h',
        },
    },
});
//# sourceMappingURL=vitest.config.e2e.js.map