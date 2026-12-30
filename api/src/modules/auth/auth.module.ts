import { Module } from '@nestjs/common';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { theJwtSecret } from './the-jwt-secret';
import { AuthController } from './auth.controller';
import { AuthCron } from './auth.cron';
import { AButtonThatSignsInController } from './a-button-that-signs-in.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { GoogleStrategy } from './strategies/google.strategy';
import { BillingModule } from '../billing/billing.module';

@Module({
  imports: [
    BillingModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService): JwtModuleOptions => ({
        secret: theJwtSecret(config),
        signOptions: {
          expiresIn: (config.get<string>('jwt.expiresIn') || '7d') as any,
        },
      }),
    }),
  ],
  controllers: [AuthController, AButtonThatSignsInController],
  providers: [AuthService, AuthCron, JwtStrategy, GoogleStrategy],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
