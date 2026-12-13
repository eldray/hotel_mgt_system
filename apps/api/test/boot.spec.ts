import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';

// This does NOT call app.init() (so PrismaService.onModuleInit / $connect
// never fires, avoiding the need for a real DB connection or the blocked
// query-engine binary) — it only resolves the Nest dependency-injection
// graph, which is exactly where a "provider not available in this
// module's context" wiring bug would surface.
describe('Nest DI graph', () => {
  it('resolves every module/provider/controller dependency without error', async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    expect(moduleRef).toBeDefined();
  });
});
