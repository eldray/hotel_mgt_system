module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/test'],
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.ts
  },
  // See __mocks__/@prisma/client.ts — explicit mapping used instead of
  // Jest's automatic __mocks__ discovery because node_modules is hoisted
  // to the monorepo root by npm workspaces, not adjacent to this folder.
  moduleNameMapper: {
    '^@prisma/client$': '<rootDir>/__mocks__/@prisma/client.ts',
  },
};
: 'ts-jest',
  },
  // See __mocks__/@prisma/client.ts — explicit mapping used instead of
  // Jest's automatic __mocks__ discovery because node_modules is hoisted
  // to the monorepo root by npm workspaces, not adjacent to this folder.
  moduleNameMapper: {
    '^@prisma/client$': '<rootDir>/__mocks__/@prisma/client.ts',
  },
};
