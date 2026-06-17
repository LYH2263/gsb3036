import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';

import { CurrentUser, CurrentUserPayload } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../common/jwt-auth.guard';

import { GetStreakQueryDto } from './get-streak-query.dto';
import { StatsService } from './stats.service';

@UseGuards(JwtAuthGuard)
@Controller('stats')
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get('overview')
  getOverview(@CurrentUser() user: CurrentUserPayload) {
    return this.statsService.getOverview(user.sub);
  }

  @Get('streak')
  async getStreak(@CurrentUser() user: CurrentUserPayload, @Query() query: GetStreakQueryDto) {
    try {
      return await this.statsService.getStreak(user.sub, query.timezone);
    } catch (error) {
      if (error instanceof Error && error.message === '无效的时区') {
        throw new BadRequestException({
          message: ['无效的时区'],
          errorCode: 'INVALID_TIMEZONE'
        });
      }
      throw error;
    }
  }
}
