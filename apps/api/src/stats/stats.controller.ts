import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';

import { CurrentUser, CurrentUserPayload } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../common/jwt-auth.guard';

import { StatsService } from './stats.service';

function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

@UseGuards(JwtAuthGuard)
@Controller('stats')
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get('overview')
  getOverview(@CurrentUser() user: CurrentUserPayload) {
    return this.statsService.getOverview(user.sub);
  }

  @Get('streak')
  getStreak(
    @CurrentUser() user: CurrentUserPayload,
    @Query('timeZone') timeZone?: string
  ) {
    const tz = timeZone ?? 'UTC';
    if (!isValidTimeZone(tz)) {
      throw new BadRequestException('无效的时区参数');
    }
    return this.statsService.getStreakOverview(user.sub, tz);
  }
}
