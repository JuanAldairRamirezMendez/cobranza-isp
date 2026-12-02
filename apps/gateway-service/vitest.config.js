"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("vitest/config");
exports.default = (0, config_1.defineConfig)({
    test: {
        globals: true,
        root: './',
        include: ['**/*.spec.ts'],
        fileParallelism: false,
        sequence: { shuffle: false, hooks: 'list' },
        pool: 'threads',
        poolOptions: { threads: { singleThread: true } },
        env: {
            NODE_ENV: 'test',
        },
    },
});
//# sourceMappingURL=vitest.config.js.map