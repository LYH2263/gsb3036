import { Controller, Get, Query, UseGuards } from '@nestjs/common';

import { CurrentUser, CurrentUserPayload } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../common/jwt-auth.guard';

import { GetStreakQueryDto } from './get-streak-query.dto';
import { StatsService } from './stats.service';

@UseGuards(JwtAuthGuard)
@Controller('stats')
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get('overview')
  getOverview(@CurrentUser() user: CurrentUserPayload, @Query() query: GetStreakQueryDto) {
    return this.statsService.getOverview(user.sub, query.timezone ?? 'UTC');
  }

  @Get('streak')
  getStreak(@CurrentUser() user: CurrentUserPayload, @Query() query: GetStreakQueryDto) {
    return this.statsService.getStreakOverview(user.sub, query.timezone ?? 'UTC');
  }
}
