import { theLevelsToLog } from './prisma.service';

describe('What the database client prints (R78)', () => {
  it('prints warnings and errors only when PRISMA_LOG is warn, even in development', () => {
    expect(theLevelsToLog('warn', 'development')).toEqual(['warn', 'error']);
  });

  it('keeps today\'s levels when PRISMA_LOG is not set', () => {
    expect(theLevelsToLog(undefined, 'development')).toEqual(['query', 'info', 'warn', 'error']);
    expect(theLevelsToLog(undefined, 'production')).toEqual(['error']);
  });

  it('ignores a level it does not know', () => {
    expect(theLevelsToLog('loud', 'production')).toEqual(['error']);
  });
});
