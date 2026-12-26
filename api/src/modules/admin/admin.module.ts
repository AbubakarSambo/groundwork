import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { ApiAccessService } from '../public-api/api-access.service';
import { AdminController, OtpGuard } from './admin.controller';
import { EmailModule } from '../email/email.module';
import { BillingModule } from '../billing/billing.module';
import { SuitesModule } from '../suites/suites.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [EmailModule, BillingModule, AuthModule, SuitesModule],
  controllers: [AdminController],
  providers: [AdminService, OtpGuard, ApiAccessService],
  exports: [AdminService],
})
export class AdminModule {}
