import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsEmail, IsEnum, IsInt, Min, Max, IsOptional, MaxLength, ValidateNested, IsArray, IsBoolean } from 'class-validator';
import { Type } from 'class-transformer';
import { GroundScenario, GroundMoment, Cadence, GroundMode } from '@prisma/client';

export class PreAddedParticipantDto {
  @ApiProperty({ example: 'ada@acme.com' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ example: 'Field officer' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  roleAsDescribed?: string;

  /** The name the lead gives this person, and the company they answer for when it is not this organisation (D-258A). */
  @ApiPropertyOptional({ example: 'Halima Said' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  displayName?: string;

  @ApiPropertyOptional({ example: 'Safi Cleaners' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  organisationGiven?: string;
}

/** Admin-initiated ground creation: the admin sets it up, a Lead is invited to
 * run it (become the initiator once they confirm). Distinct from the normal
 * self-serve CreateGroundDto, where the caller is always the initiator. */
export class CreateGroundForLeadDto {
  @ApiProperty({ example: 'eng-lead@acme.com' })
  @IsEmail()
  leadEmail: string;

  @ApiPropertyOptional({ example: 'Priya' })
  @IsOptional()
  @IsString()
  leadName?: string;

  @ApiPropertyOptional({
    description:
      "What the lead is responsible for, in the admin's words. Without this the lead is the one person the board cannot read: no remit means no contribution read and no role-tuned questions, which in a live run left the person who set the whole ground up showing as \"role not clearly defined\".",
  })
  @IsOptional()
  @IsString()
  leadRemit?: string;

  @ApiProperty({ example: 'Q3 engineering alignment' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  label: string;

  @ApiProperty({ enum: GroundScenario })
  @IsEnum(GroundScenario)
  scenario: GroundScenario;

  @ApiProperty({ enum: GroundMoment })
  @IsEnum(GroundMoment)
  moment: GroundMoment;

  // PRIVATE (alignment) or SHARED (delivery). Immutable after creation. Omit to
  // take the family default: sensing scenarios (pulse, drift, crisis, realign)
  // default PRIVATE because their whole value is that nobody sees who said what.
  @ApiPropertyOptional({ enum: GroundMode, description: 'Alignment (PRIVATE) or delivery (SHARED). Cannot be changed later. Defaults per scenario family.' })
  @IsOptional()
  @IsEnum(GroundMode)
  mode?: GroundMode;

  /** What the person setting it up typed. Read only for whether they asked for the answers to be kept apart, which makes it private (D-10-01). */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  leadsOwnWords?: string[];

  @ApiPropertyOptional({ example: 90 })
  @IsOptional()
  @IsInt()
  @Min(1)
  timelineDays?: number;

  @ApiPropertyOptional({ description: 'True when the check-in runs until the lead ends it. There is then no length and no planned last session.' })
  @IsOptional()
  @IsBoolean()
  runsUntilEnded?: boolean;

  @ApiPropertyOptional({ enum: Cadence })
  @IsOptional()
  @IsEnum(Cadence)
  cadence?: Cadence;

  @ApiPropertyOptional({ minimum: 0, maximum: 31 })
  @IsOptional()
  @IsInt()
  @Min(0)
  cadenceAnchorDay?: number;

  @ApiPropertyOptional({ type: [Number], description: 'Twice or more a week: the weekdays a weekly check-in meets on, 0=Sun..6=Sat.' })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  cadenceDays?: number[];

  /**
   * Which days this team works, 0=Sun..6=Sat. Empty or absent means nobody said, and the date
   * maths leaves every date where the cadence put it. Never defaulted to Monday-Friday: that is
   * not a fact about the world, it is one region's office week.
   */
  @IsOptional() @IsArray() @IsInt({ each: true }) @Min(0, { each: true }) @Max(6, { each: true })
  workingDays?: number[];

  @ApiPropertyOptional({ example: 'Review the codebase and development process this quarter.', description: "Admin-authored context - the lead can review and edit it before confirming" })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  brief?: string;

  /* The kind the set-up read, kept in the save when it is one of the kinds (theKindReadAtTheSetUp; D-356W). */
  @ApiPropertyOptional({ description: 'The kind of work the set-up read; kept only where it is one of the kinds' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  kindOfWork?: string;

  @ApiPropertyOptional({ description: 'Start date: when the first scheduled check-in opens (ISO)' })
  @IsOptional()
  @IsString()
  startsAt?: string;

  @ApiPropertyOptional({ description: 'End date: no new check-ins scheduled after this (ISO)' })
  @IsOptional()
  @IsString()
  endsAt?: string;

  @ApiPropertyOptional({ type: [PreAddedParticipantDto], description: 'Participants to add now (e.g. the whole team/cohort), invited immediately alongside the lead' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PreAddedParticipantDto)
  participants?: PreAddedParticipantDto[];
}
