import type { Config } from 'jest';

/* Every run in UTC, the zone GitHub's runners and the servers use. On 6 December a test passed on a Mac in West
   Africa Time and failed on GitHub, so a local run said less than it seemed to. Set here, before Jest starts its
   workers, so every worker inherits it. */
process.env.TZ = 'UTC';

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  /* Every *.spec.ts except a *.case.spec.ts, which its folder's group files run (tools/merge-specs/merge.mjs). A case
     file keeps the .spec.ts ending so the build, and every check that tells tests from product code by name, treat it
     as a test. It is left out here rather than in testPathIgnorePatterns, which a --testPathIgnorePatterns on the
     command line replaces. To run one case file: npx jest <folder>.cases -t '<its file name without .case.spec.ts>' */
  testRegex: '(?<!\\.case)\\.spec\\.ts$',
  transform: {
    '^.+\\.ts$': ['ts-jest', { diagnostics: false, isolatedModules: true }],
  },
  collectCoverageFrom: ['src/**/*.ts', '!src/**/*.module.ts', '!src/main.ts'],
  coverageDirectory: './coverage',
  testEnvironment: 'node',
  /* Every test is run on the same day, whatever day it is. */
  setupFiles: ['<rootDir>/../tools/the-tests-day.js'],
  /* Jest's default is 5 seconds a test. On 6 December 42 passing tests took over 4 seconds on a 10-core Mac, and
     the year-end journey (real Word files) failed at random in full runs. GitHub's 2-core runner is slower again.
     A limit only says how long a test may take; it changes nothing a test checks. */
  testTimeout: 30_000,
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@common/(.*)$': '<rootDir>/src/common/$1',
    '^@modules/(.*)$': '<rootDir>/src/modules/$1',
    '^@config/(.*)$': '<rootDir>/src/config/$1',
  },
};

export default config;
