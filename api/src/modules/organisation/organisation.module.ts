import { Module } from '@nestjs/common';
import { LogosController, TheOrganisationsLogoController } from './the-organisations-logo.controller';

@Module({ controllers: [TheOrganisationsLogoController, LogosController] })
export class OrganisationModule {}
