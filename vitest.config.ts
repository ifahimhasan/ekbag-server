import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    fileParallelism: false,
    env: {
      CLIENT_URL: 'http://localhost:3000',
      MONGODB_URI: process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017',
      DB_NAME: 'ekbag_test',
      BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret',
      STRIPE_SECRET_KEY: 'sk_test_fake',
      GEMINI_API_KEY: '',
    },
  },
});
