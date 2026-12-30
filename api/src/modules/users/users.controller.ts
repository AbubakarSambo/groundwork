import { Inject, forwardRef, Controller, BadRequestException, Get, Post, Patch, Delete, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { HowCheckInsWorkDto } from './dto/how-check-ins-work.dto';
import { HowPeopleAreAddedDto } from './dto/how-people-are-added.dto';
import { GroundsService } from '../grounds/grounds.service';
import { isASubject } from './what-a-call-is-about';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { MyOwnRecordService } from '../people/my-own-record.service';
import { WhoIsWaitingAtTheDoorService } from '../participants/who-is-waiting-at-the-door.service';
import { CreateUserDto, UpdateUserDto } from './dto';
import { IsString, IsNotEmpty, MaxLength, MinLength, IsOptional, IsEmail, ValidateNested, IsEnum, IsBoolean } from 'class-validator';
import { CompanyStage } from '@prisma/client';
import { Type } from 'class-transformer';
import { TeamSizeSaidDto } from '../auth/dto/create-organisation.dto';
import { AsksForAProperSignIn, CurrentUser, CurrentUserData, Roles, Role, PaginationDto } from '../../common';

class RenameOrganizationDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  /**
   * THE REST OF "Create an organisation", for the organisation a first Google sign-in has just made
   * (U.3). Both optional: the Settings rename sends only the name.
   */
  @IsOptional() @IsEmail() @MaxLength(255) billingEmail?: string;
  @IsOptional() @ValidateNested() @Type(() => TeamSizeSaidDto) teamSize?: TeamSizeSaidDto;

  /** Moved here from PATCH /auth/me, which let anybody set it (U.3). No screen sets it today. */
  @IsOptional() @IsEnum(CompanyStage) companyStage?: CompanyStage;
}

/** Where somebody sits here (U.4). Each field optional: only what is sent changes, and a blank clears it. */
class WhereTheySitDto {
  @IsOptional() @IsString() @MaxLength(120) level?: string | null;
  @IsOptional() @IsString() @MaxLength(120) team?: string | null;
  @IsOptional() @IsString() @MaxLength(64) reportsToUserId?: string | null;
}

class JoiningByDomainDto {
  @IsBoolean() on!: boolean;
}

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly myRecord: MyOwnRecordService,
    private readonly door: WhoIsWaitingAtTheDoorService,
    /* Releasing a held invitation is the grounds service's job - it owns the participant row and
       the invite. This controller only decides who may ask for it. */
    @Inject(forwardRef(() => GroundsService)) private readonly grounds: GroundsService,
  ) {}

  /**
   * WHO IS WAITING TO BE LET INTO THIS ORGANISATION, AND THE ANSWER.
   *
   * On the users controller because this is the People page's own question - the list of who is in
   * your organisation and the list of who is asking to be are the same subject, and putting the
   * queue somewhere else is how it ends up on a screen nobody opens.
   *
   * ADMIN ONLY, and the service checks the organisation again rather than trusting this decorator:
   * a request id is a guessable-looking string and an admin of one company must not be able to
   * answer another company's queue by holding one.
   */
  @Get('waiting')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Who is waiting to be let into this organisation' })
  async waiting(@CurrentUser('organizationId') organizationId: string) {
    return this.door.waiting(organizationId);
  }

  /**
   * The other queue at the same door: people a lead has added to a check-in with no seat for them.
   * Kept a separate route rather than folded into the list above, because the two need different
   * answers - one is a judgement about a person, the other is a purchase.
   */
  @Get('waiting/seats')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'People on a check-in whose invitation is waiting for a seat' })
  async waitingForASeat(@CurrentUser('organizationId') organizationId: string) {
    /* People added to a check-in with no seat, and people invited by a paste with no seat (B-129). */
    return [...(await this.door.waitingForASeat(organizationId)), ...(await this.usersService.theInvitationsWaitingForASeat(organizationId))];
  }

  @Post('waiting/seats/release')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Send the invitations that were waiting for a seat, as far as there is room' })
  async releaseSeats(@CurrentUser('organizationId') organizationId: string) {
    const onCheckIns = await this.grounds.releaseAnyoneWaitingForASeat(organizationId);
    /* And then the people invited by a paste, with whatever room is left (B-129). */
    const invited = await this.usersService.releaseTheInvitationsWaiting(organizationId, await this.usersService.organisationName(organizationId));
    return { sent: onCheckIns.sent + invited.sent, stillWaiting: onCheckIns.stillWaiting + invited.stillWaiting };
  }

  /**
   * THE PERSON WAITING TO BE LET IN, ABOUT THEIR OWN REQUEST (U.3, "Almost in"). Any signed-in
   * person, because the person waiting is not an admin; each reads and reminds about their own only.
   * Before `waiting/:id/...` so the path is not read as an id.
   */
  @Get('me/waiting')
  @ApiOperation({ summary: 'My own request to be let into an organisation, if I am waiting' })
  async myWaiting(@CurrentUser('id') userId: string, @CurrentUser('organizationId') organizationId: string) {
    return this.door.myOwnRequest(userId, organizationId);
  }

  @Post('me/waiting/remind')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remind the admin who was asked. Once a day.' })
  async remindAboutMyWaiting(@CurrentUser('id') userId: string) {
    return this.door.remind(userId);
  }

  @Post('waiting/:id/approve')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Let somebody into the organisation. They can check in, and they hold a seat.' })
  async approveWaiting(
    @Param('id') id: string,
    @CurrentUser('organizationId') organizationId: string,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.door.approve(organizationId, id, adminUserId);
  }

  @Post('waiting/:id/decline')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Do not let somebody in. Their account stays; they cannot check in here.' })
  async declineWaiting(
    @Param('id') id: string,
    @CurrentUser('organizationId') organizationId: string,
    @CurrentUser('id') adminUserId: string,
    @Body() dto: { reason?: string },
  ) {
    return this.door.decline(organizationId, id, adminUserId, dto?.reason);
  }

  @Patch('organization')
  /* It can change where the bills go. */
  @AsksForAProperSignIn()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Rename the organization (admin only)' })
  async renameOrganization(
    @CurrentUser('organizationId') organizationId: string,
    @Body() dto: RenameOrganizationDto,
  ) {
    return this.usersService.renameOrganization(organizationId, dto.name, { billingEmail: dto.billingEmail, teamSize: dto.teamSize, companyStage: dto.companyStage });
  }

  /**
   * HOW CHECK-INS WORK HERE. Two settings, read and written by an admin.
   *
   * On the organisation rather than on a settings module of its own, next to the rename, because
   * that is what they are: facts about this organisation that only an admin may change.
   */
  /** "Who can join": anyone with this organisation's email domain (U.3). */
  @Get('organization/joining')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Says whether anyone with the organisation\'s email domain can join, and which domain' })
  async joining(@CurrentUser('organizationId') organizationId: string) {
    return this.usersService.joiningByDomain(organizationId);
  }

  @Patch('organization/joining')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Let anyone with the organisation\'s email domain join, or stop it' })
  async setJoining(
    @CurrentUser('organizationId') organizationId: string,
    @Body() dto: JoiningByDomainDto,
  ) {
    return this.usersService.setJoiningByDomain(organizationId, dto.on);
  }

  /**
   * AN ADMIN NAMES OR CHANGES THE DOMAIN (Hafsah, 30 September, item 3). The new domain is always
   * the requesting admin's own confirmed address's domain - see `UsersService.changeJoinDomain`.
   */
  @Patch('organization/joining/domain')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Name or change the domain people can join this organisation by, using your own confirmed address' })
  async changeJoiningDomain(
    @CurrentUser('organizationId') organizationId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.usersService.changeJoinDomain(organizationId, userId);
  }

  /** THE ORGANISATION'S OWN TIME ZONE (B-094): the day every board, report and Today sentence is written in. */
  @Get('organization/time-zone')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'The time zone this organisation reads its days in' })
  async theTimeZone(@CurrentUser('organizationId') organizationId: string) {
    return this.usersService.theTimeZone(organizationId);
  }

  @Patch('organization/time-zone')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Name the time zone this organisation reads its days in, or clear it' })
  async setTheTimeZone(@CurrentUser('organizationId') organizationId: string, @Body() body: { timeZone?: string | null }) {
    return this.usersService.setTheTimeZone(organizationId, body?.timeZone ?? null);
  }

  /** THE ORGANISATION'S OWN WORD FOR A BILL (Release 2): "fee note", or "invoice" where nobody has said. */
  @Get('organization/word-for-the-bill')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'The word this organisation uses for a bill, such as fee note or invoice' })
  async theWordForTheBill(@CurrentUser('organizationId') organizationId: string) {
    return this.usersService.theWordForTheBill(organizationId);
  }

  @Patch('organization/word-for-the-bill')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Name the word this organisation uses for a bill, or clear it back to invoice' })
  async setTheWordForTheBill(@CurrentUser('organizationId') organizationId: string, @Body() body: { word?: unknown }) {
    return this.usersService.setTheWordForTheBill(organizationId, body?.word ?? null);
  }

  /**
   * HOW PEOPLE ARE ADDED HERE (Hafsah, 21 November 2026): guests joining the organisation, and who can add people. Anybody
   * here may read it, with the roles they themselves may give, so People shows a member "Invite a colleague" only when the
   * server would let them; only an admin changes it.
   */
  @Get('organization/adding-people')
  @ApiOperation({ summary: 'Whether guests can join, who can add people, and the roles you may invite somebody as' })
  async howPeopleAreAdded(@CurrentUser() user: CurrentUserData) {
    return this.usersService.howPeopleAreAdded(user.organizationId, user.id);
  }

  @Patch('organization/adding-people')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Let guests join or not, and choose who can add people' })
  async setHowPeopleAreAdded(@CurrentUser() user: CurrentUserData, @Body() body: HowPeopleAreAddedDto) {
    return this.usersService.setHowPeopleAreAdded(user.organizationId, user.id, body);
  }

  /** THE TEAMS HERE (Hafsah, 21 November 2026): the team names in use, one spelling each, for the Team picker. Anybody who may set a team or invite. */
  @Get('organization/teams')
  @ApiOperation({ summary: 'The teams in this organisation, one spelling each, with how many people are on each' })
  async theTeams(@CurrentUser() user: CurrentUserData) {
    if (user.role === 'GUEST') return [];
    return this.usersService.theTeams(user.organizationId);
  }

  @Get('organization/check-ins')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Who may open a check-in here, and whether one waits for approval' })
  async howCheckInsWork(@CurrentUser('organizationId') organizationId: string) {
    return this.usersService.howCheckInsWork(organizationId);
  }

  @Patch('organization/check-ins')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Change who may open a check-in, or whether one waits' })
  async setHowCheckInsWork(
    @CurrentUser('organizationId') organizationId: string,
    /* A CLASS, not an inline type: Nest validates the former and silently accepts anything for the
       latter. See HowCheckInsWorkDto - a one-word typo used to answer 200 and change nothing. */
    @Body() body: HowCheckInsWorkDto,
  ) {
    return this.usersService.setHowCheckInsWork(organizationId, body);
  }

  /**
   * THE PEOPLE ALREADY HERE, FOR ADDING WITHOUT TYPING.
   *
   * A lead inviting colleagues to a check-in had to type every address in full, for people the
   * organisation already knows: "it recognises the people mentioned and suggests them, but then you
   * need to type every email out".
   *
   * U.4 (Hafsah, 26 September): name, role and team only, never an address, a load or a note, and
   * never the caller. A member sees the organisation's own people; a guest, or somebody still
   * waiting to be let in, sees only the people on their own check-ins here. See common/colleagues.ts.
   * A colleague is added to a check-in by id, and the server looks the address up.
   */
  @Get('colleagues')
  @ApiOperation({ summary: 'The people in your organisation, for adding to a check-in without typing their address' })
  async colleagues(@CurrentUser() user: CurrentUserData) {
    return this.usersService.colleaguesOf(user.organizationId, user.id);
  }

  @Get('me/leave')
  @ApiOperation({ summary: 'What leaving the organisation you are in would do, and whether you may leave it yet' })
  async whatLeavingMeans(@CurrentUser() user: CurrentUserData) {
    return this.usersService.whatLeavingMeans(user.id, user.organizationId);
  }

  @Post('me/leave')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Leave the organisation you are in; your sign-in and other organisations stay' })
  async leaveOrg(@CurrentUser() user: CurrentUserData) {
    return this.usersService.leaveOrg(user.id, user.organizationId);
  }

  /**
   * `GET /users/privacy-audit` IS DELETED, AND NOT BECAUSE IT WAS UNUSED. W13-14.
   *
   * The audit flagged it as an admin endpoint no page calls, and the plan said surface it or
   * drop it. Reading it decided the question: `getPrivacyAudit(userId)` took a user id straight
   * off the query string and **never checked that user was in the caller's organisation**. So
   * any org admin could ask whether an arbitrary user - in any company on the platform - has a
   * record, and across how many grounds.
   *
   * Thin data, but it is the wrong shape: a cross-organisation read reachable by every admin.
   * Wiring it to a page would have shipped that; the endpoint went instead. What it returned is
   * derivable from `GET /users` and a ground list, both properly scoped.
   */

  /**
   * EVERYTHING, WHICH IT WAS NOT.
   *
   * This export covered check-ins, record entries and grounds - all keyed through participants. Every
   * org-scoped record built since is keyed to a person's external id instead, so commitments,
   * contributions, findings, handoffs, onboarding and suggested conversations were all invisible to
   * it. Somebody exercising a subject-access request would have received a real-looking document
   * that omitted most of what the product knows about them, with nothing saying so - a wrong answer
   * to a legal question, signed.
   */
  @Get('me/export')
  @ApiOperation({ summary: 'Export all personal data for the current user (GDPR Article 15)' })
  async exportData(@CurrentUser('id') userId: string) {
    const [fromGrounds, fromOrg] = await Promise.all([
      this.usersService.exportData(userId),
      this.myRecord.orgScopedRecord(userId),
    ]);
    return { ...fromGrounds, organisationWide: fromOrg };
  }

  @Delete('me/data')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft-delete and anonymise personal data (GDPR Article 17)' })
  async eraseAccount(@CurrentUser('id') userId: string) {
    return this.usersService.eraseAccount(userId);
  }

  @Get()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'List users in the organization' })
  async findAll(@CurrentUser('organizationId') organizationId: string, @Query() pagination: PaginationDto, @CurrentUser('id') readerId: string) {
    return this.usersService.findAll(organizationId, pagination, readerId);
  }

  /**
   * PUT A WHOLE COMPANY ON, previewed first.
   *
   * `preview` is a query parameter rather than a second route so the two cannot drift apart: it is
   * the same call, stopping one step earlier.
   */
  /**
   * WHERE THE ROLLOUT HAS GOT TO. Read by the screen an admin lands on.
   *
   * Above `:id` deliberately - a route with a literal segment has to be declared before the one
   * with a parameter, or `rollout` is read as somebody's user id and comes back 404.
   */
  /**
   * ASK US TO TALK TO YOUR ENGINEERS.
   *
   * On the users controller because that is where an organisation's own admin actions already live
   * and it is already guarded as one. A module of its own for a single insert would be more files
   * saying the same thing.
   *
   * ONE OPEN REQUEST PER SUBJECT. Clicking the same one twice is somebody wondering whether the
   * first click worked, not two requests, and a queue with the same company in it four times is a
   * queue that gets read less carefully. Per SUBJECT rather than per organisation, because asking
   * about a coach and asking about an integration are two different calls.
   *
   * NOT GATED ON A SUBSCRIPTION. The services are for subscribers and our team says so on the call.
   * Gating the request stops the people deciding whether to subscribe from asking, which is the
   * conversation most likely to end in a subscription - and nothing here charges anybody, so an
   * unqualified request costs a phone call.
   */
  @Post('call-request')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ask to talk to us about connecting your systems' })
  async requestACall(@CurrentUser() user: CurrentUserData, @Body() body: { note?: string; subject?: string }) {
    /* An unknown subject is treated as "something else" rather than refused: the call still needs
       making, and losing it over a typo in a client would be the worst possible trade. */
    const subject = isASubject(body?.subject) ? body.subject : 'CALL';
    return this.usersService.requestACall(user.organizationId, user.id, body?.note, subject);
  }

  /** Whether this organisation has already asked, so the page can say so rather than ask again. */
  @Get('call-request')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Whether a call has already been asked for' })
  async callRequested(@CurrentUser('organizationId') organizationId: string) {
    return this.usersService.callAlreadyRequested(organizationId);
  }

  /**
   * WHO SET THIS ORGANISATION UP, and handing that on.
   *
   * The read is available to any admin, because the People page has to know whose row it must not
   * offer to change. The write is owner-only, enforced in the service rather than by a decorator:
   * `@Roles` knows about roles and this is not one.
   */
  /**
   * AN ADMIN'S NAME, FOR A PERSON REFUSED A PAGE ONLY AN ADMIN CAN OPEN (request 225, item c). The People
   * and Plan and billing doors said "An admin can change it." with nobody named, because the owner lookup
   * below is for admins only. This serves any signed-in person one admin's name and nothing else: no
   * address, no id, no role, no count. Names only, the same as a check-in already shows.
   */
  @Get('an-admin')
  @ApiOperation({ summary: 'One admin of your organisation, by name only' })
  async anAdmin(@CurrentUser('organizationId') organizationId: string) {
    return this.usersService.anAdminByName(organizationId);
  }

  @Get('organization/owner')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Who set this organisation up' })
  async whoSetThisUp(@CurrentUser('organizationId') organizationId: string) {
    return this.usersService.whoSetThisUp(organizationId);
  }

  @Patch('organization/owner')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Hand the organisation to another admin' })
  async handOver(@CurrentUser() user: CurrentUserData, @Body() body: { userId?: string }) {
    if (!body?.userId) throw new BadRequestException('Say who you are handing it to.');
    return this.usersService.handOverTheOrganisation(user.organizationId, user.id, body.userId);
  }

  @Get('rollout')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'What an admin has actually done so far, as counts' })
  async rollout(@CurrentUser('organizationId') organizationId: string, @CurrentUser('id') userId: string) {
    return this.usersService.rolloutFacts(organizationId, userId);
  }

  /** "Got it" on the new admin's welcome card (U.3). Saved on the server so it stays gone. */
  @Post('me/welcome-card/seen')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'I have read the welcome card' })
  async welcomeCardSeen(@CurrentUser('id') userId: string) {
    return this.usersService.welcomeCardSeen(userId);
  }

  /**
   * NOT ADMIN-ONLY BY DECORATOR ANY MORE (Hafsah, 21 November 2026): who may add people is the organisation's own setting,
   * "Only admins" by default. `theRoleTheyMayGive` asks it, and refuses a member or a guest while it is "Only admins".
   */
  @Post('invitations')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Invite many people at once, or preview what would happen' })
  async inviteMany(
    @CurrentUser() user: CurrentUserData,
    @Body() body: { pasted?: string; preview?: boolean; role?: string; team?: string; checkIns?: string[] },
  ) {
    const role = await this.usersService.theRoleTheyMayGive(user.organizationId, user.id, body?.role);
    const org = await this.usersService.organisationName(user.organizationId);
    return this.usersService.inviteMany(user.organizationId, org, body?.pasted ?? '', body?.preview === true, role, body?.team ?? null, user.role === 'ADMIN', {
      who: (emails) => this.grounds.theyHaveAHeldInvitation(user.organizationId, emails),
      send: (emails) => this.grounds.sendTheHeldInvitationsOf(user.organizationId, emails, user.id),
    }, {
      userId: user.id,
      /* The check-ins they join, chosen on the page: added by the one writer for somebody on a check-in, which checks who may add them. */
      checkIns: Array.isArray(body?.checkIns) ? body.checkIns.filter((x) => typeof x === 'string').slice(0, 20) : [],
      addTo: (groundId, p) => this.grounds.addParticipant(groundId, user.organizationId, user.id, { email: p.email, ...(p.name ? { displayName: p.name } : {}), ...(p.phone ? { phone: p.phone } : {}) } as any),
    });
  }

  @Get(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get a single user' })
  async findOne(@Param('id') id: string, @CurrentUser('organizationId') organizationId: string) {
    return this.usersService.findOne(id, organizationId);
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Invite a user to the organization' })
  @ApiResponse({ status: 201, description: 'User invited' })
  async create(@CurrentUser() user: CurrentUserData, @Body() dto: CreateUserDto) {
    /* The same rule as every invite route: a guest only while guests may join (Hafsah, 21 November 2026). */
    const role = await this.usersService.theRoleTheyMayGive(user.organizationId, user.id, dto.role);
    return this.usersService.create(user.organizationId, { ...dto, role: role as any }, user.id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update a user' })
  async update(@Param('id') id: string, @Body() dto: UpdateUserDto, @CurrentUser() user: CurrentUserData) {
    return this.usersService.update(id, user.organizationId, dto, user.id);
  }

  /**
   * WHERE SOMEBODY SITS: their level, team, and who they report to (U.4). Admin only. It describes
   * the organisation and grants nothing; what they can do still comes from their role and their
   * access to each check-in.
   */
  @Patch(':id/where-they-sit')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: "Set a person's level, team and who they report to" })
  async setWhereTheySit(@Param('id') id: string, @Body() dto: WhereTheySitDto, @CurrentUser('organizationId') organizationId: string) {
    return this.usersService.setWhereTheySit(organizationId, id, dto);
  }

  @Post(':id/resend-invite')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Resend a pending invite' })
  async resendInvite(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.usersService.resendInvite(id, user.organizationId, user.id);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Deactivate a user' })
  async remove(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.usersService.remove(id, user.organizationId, user.id);
  }
}
