import {defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        fileParallelism: false,
        //to run test files one at a time
    },
});

